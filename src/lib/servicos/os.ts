// Regras de negócio da Ordem de Serviço — sem dependência do Next (testável por script).
import { randomBytes } from "crypto";
import { Prisma, type Perfil, type StatusOS, type TipoItem, type FormaPagamento, type TipoLembrete } from "@prisma/client";
import { prisma } from "../prisma";
import { ErroNegocio } from "../acao";
import { ROTULO_STATUS_OS } from "../formato";
import { deBR, somarMeses, ymd } from "../datas";

export type Ator = { id: string; perfil: Perfil; nome: string };
type Tx = Prisma.TransactionClient;

export const FLUXO_OS: StatusOS[] = [
  "AGUARDANDO_APROVACAO",
  "APROVADO",
  "EM_SERVICO",
  "AGUARDANDO_PECA",
  "PRONTO",
  "ENTREGUE",
];
export const STATUS_ABERTOS: StatusOS[] = ["AGUARDANDO_APROVACAO", "APROVADO", "EM_SERVICO", "AGUARDANDO_PECA", "PRONTO"];
const STATUS_MECANICO: StatusOS[] = ["EM_SERVICO", "AGUARDANDO_PECA", "PRONTO"];

export function gerarToken() {
  return randomBytes(24).toString("base64url");
}

export function ehEquipe(a: Ator) {
  return a.perfil === "ADMIN" || a.perfil === "ATENDENTE";
}

function exigirEquipe(a: Ator) {
  if (!ehEquipe(a)) throw new ErroNegocio("Seu perfil não tem permissão para esta ação.");
}

/** Status para os quais o usuário pode mover a OS manualmente (ENTREGUE tem fluxo próprio). */
export function statusPermitidos(atual: StatusOS, perfil: Perfil): StatusOS[] {
  if (atual === "ENTREGUE" || atual === "CANCELADO") return [];
  if (perfil === "MECANICO") {
    if (atual === "AGUARDANDO_APROVACAO") return [];
    return STATUS_MECANICO.filter((s) => s !== atual);
  }
  return [...FLUXO_OS.filter((s) => s !== atual && s !== "ENTREGUE"), "CANCELADO"];
}

export async function carregarOSComPermissao(ator: Ator, osId: string) {
  const os = await prisma.ordemServico.findUnique({ where: { id: osId } });
  if (!os) throw new ErroNegocio("Ordem de serviço não encontrada.");
  if (ator.perfil === "MECANICO" && os.mecanicoId !== ator.id)
    throw new ErroNegocio("Esta OS não está atribuída a você.");
  return os;
}

export function calcularTotalItem(quantidade: number, precoUnitario: number, desconto: number) {
  return Math.max(0, Math.round(quantidade * precoUnitario) - desconto);
}

export async function recalcularTotais(tx: Tx, osId: string) {
  const [os, itens] = await Promise.all([
    tx.ordemServico.findUniqueOrThrow({ where: { id: osId }, select: { desconto: true } }),
    tx.itemOS.findMany({ where: { osId }, select: { total: true } }),
  ]);
  const subtotal = itens.reduce((s, i) => s + i.total, 0);
  const desconto = Math.min(os.desconto, subtotal);
  await tx.ordemServico.update({ where: { id: osId }, data: { subtotal, total: subtotal - desconto } });
}

// ---------------------------------------------------------------------------
export type DadosNovaOS = {
  clienteId: string;
  veiculoId: string;
  mecanicoId?: string | null;
  previsaoEntrega?: Date | null;
  relatoCliente?: string | null;
  kmEntrada?: number | null;
  combustivel?: string | null;
  avarias?: string | null;
  itensDeixados?: string | null;
  observacoes?: string | null;
};

export async function criarOS(ator: Ator, d: DadosNovaOS, tx?: Tx) {
  exigirEquipe(ator);
  const run = async (t: Tx) => {
    const veiculo = await t.veiculo.findUnique({ where: { id: d.veiculoId } });
    if (!veiculo || veiculo.clienteId !== d.clienteId) throw new ErroNegocio("Veículo não pertence a este cliente.");
    const os = await t.ordemServico.create({
      data: {
        ...d,
        mecanicoId: d.mecanicoId || null,
        criadoPorId: ator.id,
        tokenPublico: gerarToken(),
        status: "AGUARDANDO_APROVACAO",
      },
    });
    await t.historicoStatusOS.create({
      data: { osId: os.id, statusNovo: "AGUARDANDO_APROVACAO", usuarioId: ator.id, origem: "SISTEMA", observacao: "OS aberta" },
    });
    if (d.kmEntrada && (veiculo.km ?? 0) < d.kmEntrada) {
      await t.veiculo.update({ where: { id: veiculo.id }, data: { km: d.kmEntrada } });
    }
    return os;
  };
  return tx ? run(tx) : prisma.$transaction(run);
}

export async function atualizarDadosOS(ator: Ator, osId: string, d: Partial<DadosNovaOS> & { desconto?: number }) {
  exigirEquipe(ator);
  const os = await carregarOSComPermissao(ator, osId);
  if (os.status === "ENTREGUE" || os.status === "CANCELADO")
    throw new ErroNegocio("OS finalizada não pode ser alterada.");
  await prisma.$transaction(async (tx) => {
    await tx.ordemServico.update({
      where: { id: osId },
      data: {
        previsaoEntrega: d.previsaoEntrega,
        relatoCliente: d.relatoCliente,
        kmEntrada: d.kmEntrada,
        combustivel: d.combustivel,
        avarias: d.avarias,
        itensDeixados: d.itensDeixados,
        observacoes: d.observacoes,
        desconto: d.desconto,
      },
    });
    await recalcularTotais(tx, osId);
    if (d.kmEntrada) {
      const v = await tx.veiculo.findUniqueOrThrow({ where: { id: os.veiculoId } });
      if ((v.km ?? 0) < d.kmEntrada) await tx.veiculo.update({ where: { id: v.id }, data: { km: d.kmEntrada } });
    }
  });
}

export async function atribuirMecanico(ator: Ator, osId: string, mecanicoId: string | null) {
  exigirEquipe(ator);
  if (mecanicoId) {
    const m = await prisma.usuario.findUnique({ where: { id: mecanicoId } });
    if (!m || !m.ativo || m.perfil !== "MECANICO") throw new ErroNegocio("Mecânico inválido.");
  }
  await prisma.ordemServico.update({ where: { id: osId }, data: { mecanicoId } });
}

export type DadosItem = {
  tipo: TipoItem;
  descricao?: string | null;
  servicoId?: string | null;
  pecaId?: string | null;
  quantidade: number;
  precoUnitario?: number | null;
  desconto?: number;
};

export async function adicionarItem(ator: Ator, osId: string, d: DadosItem) {
  exigirEquipe(ator);
  const os = await carregarOSComPermissao(ator, osId);
  if (os.status === "ENTREGUE" || os.status === "CANCELADO")
    throw new ErroNegocio("Não é possível alterar itens de uma OS finalizada.");
  if (!(d.quantidade > 0)) throw new ErroNegocio("Quantidade deve ser maior que zero.");

  let descricao = d.descricao?.trim() || "";
  let preco = d.precoUnitario ?? null;
  let servicoId: string | null = null;
  let pecaId: string | null = null;

  if (d.tipo === "PECA") {
    if (!d.pecaId) throw new ErroNegocio("Selecione a peça do estoque.");
    const p = await prisma.peca.findUnique({ where: { id: d.pecaId } });
    if (!p || !p.ativo) throw new ErroNegocio("Peça não encontrada no estoque.");
    pecaId = p.id;
    descricao = descricao || p.nome;
    if (preco === null) preco = p.precoVenda;
  } else {
    if (d.servicoId) {
      const s = await prisma.servico.findUnique({ where: { id: d.servicoId } });
      if (!s) throw new ErroNegocio("Serviço não encontrado.");
      servicoId = s.id;
      descricao = descricao || s.nome;
      if (preco === null) preco = s.preco;
    }
    if (!descricao) throw new ErroNegocio("Informe a descrição do serviço.");
  }
  if (preco === null) throw new ErroNegocio("Informe o preço.");
  const desconto = d.desconto ?? 0;
  const total = calcularTotalItem(d.quantidade, preco, desconto);

  await prisma.$transaction(async (tx) => {
    await tx.itemOS.create({
      data: { osId, tipo: d.tipo, descricao, servicoId, pecaId, quantidade: d.quantidade, precoUnitario: preco!, desconto, total },
    });
    await recalcularTotais(tx, osId);
  });
}

export async function removerItem(ator: Ator, itemId: string) {
  exigirEquipe(ator);
  const item = await prisma.itemOS.findUnique({ where: { id: itemId }, include: { os: true } });
  if (!item) throw new ErroNegocio("Item não encontrado.");
  if (item.os.status === "ENTREGUE" || item.os.status === "CANCELADO")
    throw new ErroNegocio("Não é possível alterar itens de uma OS finalizada.");
  await prisma.$transaction(async (tx) => {
    await tx.itemOS.delete({ where: { id: itemId } });
    await recalcularTotais(tx, item.osId);
  });
  return item.osId;
}

export async function alterarStatus(ator: Ator, osId: string, novo: StatusOS, observacao?: string | null) {
  const os = await carregarOSComPermissao(ator, osId);
  if (novo === "ENTREGUE") throw new ErroNegocio("Use o botão “Entregar veículo” para finalizar a OS.");
  if (!statusPermitidos(os.status, ator.perfil).includes(novo))
    throw new ErroNegocio(`Não é possível mudar de “${ROTULO_STATUS_OS[os.status]}” para “${ROTULO_STATUS_OS[novo]}”.`);

  await prisma.$transaction(async (tx) => {
    const aprovando = novo === "APROVADO" && !os.orcamentoAprovadoEm;
    await tx.ordemServico.update({
      where: { id: osId },
      data: {
        status: novo,
        ...(aprovando ? { orcamentoAprovadoEm: new Date(), orcamentoAprovadoPor: `${ator.nome} (no sistema)` } : {}),
      },
    });
    await tx.historicoStatusOS.create({
      data: { osId, statusAnterior: os.status, statusNovo: novo, usuarioId: ator.id, origem: "SISTEMA", observacao: observacao || null },
    });
  });
}

export type DadosEntrega = {
  formaPagamento: FormaPagamento;
  parcelas: number;
  recebidoAgora: boolean;
  primeiroVencimento?: string | null; // YYYY-MM-DD
  lembrete?: { tipo: TipoLembrete; dataPrevista?: Date | null; kmPrevisto?: number | null; descricao?: string | null } | null;
};

/**
 * Entrega o veículo: baixa o estoque das peças, gera as contas a receber (parcelas),
 * registra o histórico e opcionalmente cria o lembrete de retorno.
 */
export async function entregarOS(ator: Ator, osId: string, d: DadosEntrega) {
  exigirEquipe(ator);
  const parcelas = Math.max(1, Math.min(24, Math.floor(d.parcelas || 1)));

  return prisma.$transaction(async (tx) => {
    const os = await tx.ordemServico.findUnique({ where: { id: osId }, include: { itens: true } });
    if (!os) throw new ErroNegocio("Ordem de serviço não encontrada.");
    if (os.status === "ENTREGUE") throw new ErroNegocio("Esta OS já foi entregue.");
    if (os.status === "CANCELADO") throw new ErroNegocio("OS cancelada não pode ser entregue.");
    if (os.status === "AGUARDANDO_APROVACAO")
      throw new ErroNegocio("O orçamento ainda não foi aprovado. Aprove antes de entregar.");

    // 1) Baixa automática de estoque
    if (!os.estoqueBaixado) {
      for (const item of os.itens) {
        if (item.tipo !== "PECA" || !item.pecaId) continue;
        const peca = await tx.peca.update({
          where: { id: item.pecaId },
          data: { quantidade: { decrement: item.quantidade } },
        });
        await tx.movimentacaoEstoque.create({
          data: {
            pecaId: item.pecaId,
            tipo: "SAIDA",
            quantidade: item.quantidade,
            saldoApos: peca.quantidade,
            motivo: `Baixa automática — OS nº ${os.numero}`,
            osId: os.id,
            usuarioId: ator.id,
          },
        });
      }
    }

    // 2) Contas a receber
    const agora = new Date();
    const base = d.primeiroVencimento || ymd(agora);
    if (os.total > 0) {
      const valorBase = Math.floor(os.total / parcelas);
      const resto = os.total - valorBase * parcelas;
      for (let i = 0; i < parcelas; i++) {
        const pago = d.recebidoAgora && i === 0;
        await tx.pagamento.create({
          data: {
            osId: os.id,
            descricao: `OS nº ${os.numero}${parcelas > 1 ? ` — parcela ${i + 1}/${parcelas}` : ""}`,
            valor: valorBase + (i === 0 ? resto : 0),
            vencimento: deBR(somarMeses(base, i), "12:00"),
            formaPagamento: d.formaPagamento,
            parcela: i + 1,
            totalParcelas: parcelas,
            status: pago ? "PAGO" : "PENDENTE",
            pagoEm: pago ? agora : null,
          },
        });
      }
    }

    // 3) Status + histórico
    await tx.ordemServico.update({
      where: { id: os.id },
      data: { status: "ENTREGUE", entregueEm: agora, estoqueBaixado: true },
    });
    await tx.historicoStatusOS.create({
      data: {
        osId: os.id,
        statusAnterior: os.status,
        statusNovo: "ENTREGUE",
        usuarioId: ator.id,
        origem: "SISTEMA",
        observacao: `Entregue. Pagamento: ${parcelas}x${d.recebidoAgora ? " (1ª recebida)" : ""}`,
      },
    });

    // 4) Lembrete de retorno
    if (d.lembrete && (d.lembrete.dataPrevista || d.lembrete.kmPrevisto)) {
      await tx.lembrete.create({
        data: {
          clienteId: os.clienteId,
          veiculoId: os.veiculoId,
          osId: os.id,
          tipo: d.lembrete.tipo,
          dataPrevista: d.lembrete.dataPrevista ?? null,
          kmPrevisto: d.lembrete.kmPrevisto ?? null,
          descricao: d.lembrete.descricao ?? null,
        },
      });
    }
    return os.numero;
  });
}

/** Aprovação do orçamento pelo cliente, via link público (sem login). */
export async function aprovarOrcamentoPorToken(token: string) {
  if (!token || token.length < 20) throw new ErroNegocio("Link inválido.");
  return prisma.$transaction(async (tx) => {
    const os = await tx.ordemServico.findUnique({ where: { tokenPublico: token } });
    if (!os) throw new ErroNegocio("Link inválido ou expirado.");
    if (os.status !== "AGUARDANDO_APROVACAO") throw new ErroNegocio("Este orçamento já foi respondido.");
    await tx.ordemServico.update({
      where: { id: os.id },
      data: { status: "APROVADO", orcamentoAprovadoEm: new Date(), orcamentoAprovadoPor: "Cliente (link público)" },
    });
    await tx.historicoStatusOS.create({
      data: { osId: os.id, statusAnterior: os.status, statusNovo: "APROVADO", origem: "CLIENTE", observacao: "Orçamento aprovado pelo cliente" },
    });
    return os.id;
  });
}
