import type { StatusAgendamento, TipoServico, TipoMovimentacao, FormaPagamento } from "@prisma/client";
import { prisma } from "../prisma";
import { ErroNegocio } from "../acao";
import { criarOS, ehEquipe, recalcularTotais, STATUS_ABERTOS, type Ator } from "./os";
import { fimDia, inicioDia, inicioMes, somarMeses, ymd, deBR, hmParaMinutos, minutosParaHm, diaDaSemana } from "../datas";

// ============================ AGENDA ============================
export type DadosAgendamento = {
  clienteId: string;
  veiculoId?: string | null;
  dataHora: Date;
  duracaoMin: number;
  servico: TipoServico;
  observacoes?: string | null;
};

export async function salvarAgendamento(ator: Ator, d: DadosAgendamento, id?: string | null) {
  if (!ehEquipe(ator)) throw new ErroNegocio("Sem permissão.");
  if (d.veiculoId) {
    const v = await prisma.veiculo.findUnique({ where: { id: d.veiculoId } });
    if (!v || v.clienteId !== d.clienteId) throw new ErroNegocio("O veículo selecionado não pertence ao cliente.");
  }
  // Capacidade por horário
  const cfg = await prisma.configuracao.findUnique({ where: { id: 1 } });
  const vagas = cfg?.agendaVagasPorHorario ?? 2;
  const ocupados = await prisma.agendamento.count({
    where: {
      dataHora: d.dataHora,
      status: { in: ["AGENDADO", "CONFIRMADO"] },
      ...(id ? { NOT: { id } } : {}),
    },
  });
  if (ocupados >= vagas) throw new ErroNegocio("Este horário já está lotado. Escolha outro horário.");

  if (id) return prisma.agendamento.update({ where: { id }, data: d });
  return prisma.agendamento.create({ data: { ...d, criadoPorId: ator.id } });
}

export async function mudarStatusAgendamento(ator: Ator, id: string, status: StatusAgendamento) {
  if (!ehEquipe(ator)) throw new ErroNegocio("Sem permissão.");
  if (status === "CONCLUIDO") throw new ErroNegocio("Use “Gerar OS” para concluir o agendamento.");
  const a = await prisma.agendamento.findUnique({ where: { id } });
  if (!a) throw new ErroNegocio("Agendamento não encontrado.");
  if (a.status === "CONCLUIDO") throw new ErroNegocio("Este agendamento já virou OS.");
  await prisma.agendamento.update({ where: { id }, data: { status } });
}

/** Transforma o agendamento em OS, já com o serviço padrão da tabela de preços (se houver). */
export async function converterAgendamentoEmOS(ator: Ator, agendamentoId: string) {
  if (!ehEquipe(ator)) throw new ErroNegocio("Sem permissão.");
  return prisma.$transaction(async (tx) => {
    const ag = await tx.agendamento.findUnique({ where: { id: agendamentoId } });
    if (!ag) throw new ErroNegocio("Agendamento não encontrado.");
    if (ag.ordemServicoId) throw new ErroNegocio("Este agendamento já possui OS.");
    if (ag.status === "CANCELADO") throw new ErroNegocio("Agendamento cancelado não pode virar OS.");
    if (!ag.veiculoId) throw new ErroNegocio("Vincule um veículo ao agendamento antes de gerar a OS.");
    const veiculo = await tx.veiculo.findUniqueOrThrow({ where: { id: ag.veiculoId } });
    const os = await criarOS(
      ator,
      {
        clienteId: ag.clienteId,
        veiculoId: ag.veiculoId,
        relatoCliente: ag.observacoes,
        kmEntrada: veiculo.km,
      },
      tx,
    );
    const servicoPadrao = await tx.servico.findFirst({ where: { categoria: ag.servico, ativo: true }, orderBy: { nome: "asc" } });
    if (servicoPadrao) {
      await tx.itemOS.create({
        data: {
          osId: os.id,
          tipo: "SERVICO",
          descricao: servicoPadrao.nome,
          servicoId: servicoPadrao.id,
          quantidade: 1,
          precoUnitario: servicoPadrao.preco,
          total: servicoPadrao.preco,
        },
      });
      await recalcularTotais(tx, os.id);
    }
    await tx.agendamento.update({ where: { id: ag.id }, data: { status: "CONCLUIDO", ordemServicoId: os.id } });
    return os;
  });
}

/** Horários configurados para um dia ('HH:mm'[]), vazio se a oficina não abre. */
export function horariosDoDia(
  cfg: { agendaInicio: string; agendaFim: string; agendaIntervaloMin: number; agendaDiasSemana: string },
  ymdStr: string,
) {
  const dias = cfg.agendaDiasSemana.split(",").map((s) => Number(s.trim()));
  if (!dias.includes(diaDaSemana(ymdStr))) return [];
  const ini = hmParaMinutos(cfg.agendaInicio);
  const fim = hmParaMinutos(cfg.agendaFim);
  const passo = Math.max(15, cfg.agendaIntervaloMin);
  const r: string[] = [];
  for (let m = ini; m < fim; m += passo) r.push(minutosParaHm(m));
  return r;
}

// ============================ ESTOQUE ============================
export async function movimentarEstoque(
  ator: Ator,
  pecaId: string,
  tipo: TipoMovimentacao,
  quantidade: number,
  motivo?: string | null,
) {
  if (!ehEquipe(ator)) throw new ErroNegocio("Sem permissão.");
  if (!(quantidade >= 0) || (tipo !== "AJUSTE" && quantidade === 0))
    throw new ErroNegocio("Quantidade inválida.");
  return prisma.$transaction(async (tx) => {
    const p = await tx.peca.findUnique({ where: { id: pecaId } });
    if (!p) throw new ErroNegocio("Peça não encontrada.");
    let delta = quantidade;
    if (tipo === "SAIDA") delta = -quantidade;
    if (tipo === "AJUSTE") delta = quantidade - p.quantidade; // ajuste = contagem de inventário
    const atual = await tx.peca.update({ where: { id: pecaId }, data: { quantidade: { increment: delta } } });
    await tx.movimentacaoEstoque.create({
      data: {
        pecaId,
        tipo,
        quantidade: tipo === "AJUSTE" ? delta : quantidade,
        saldoApos: atual.quantidade,
        motivo: motivo || null,
        usuarioId: ator.id,
      },
    });
    return atual;
  });
}

// ============================ FINANCEIRO ============================
export async function receberPagamento(ator: Ator, pagamentoId: string, forma?: FormaPagamento | null) {
  if (!ehEquipe(ator)) throw new ErroNegocio("Sem permissão.");
  const p = await prisma.pagamento.findUnique({ where: { id: pagamentoId } });
  if (!p) throw new ErroNegocio("Lançamento não encontrado.");
  if (p.status !== "PENDENTE") throw new ErroNegocio("Este lançamento não está pendente.");
  await prisma.pagamento.update({
    where: { id: pagamentoId },
    data: { status: "PAGO", pagoEm: new Date(), formaPagamento: forma ?? p.formaPagamento },
  });
}

// ============================ DASHBOARD ============================
export async function resumoDashboard(ator: Ator, agora = new Date()) {
  const hoje = ymd(agora);
  const filtroMec = ator.perfil === "MECANICO" ? { mecanicoId: ator.id } : {};
  const porStatus = await prisma.ordemServico.groupBy({
    by: ["status"],
    where: { status: { in: STATUS_ABERTOS }, ...filtroMec },
    _count: { _all: true },
  });
  const c = (s: string) => porStatus.find((x) => x.status === s)?._count._all ?? 0;

  const agendamentosHoje =
    ator.perfil === "MECANICO"
      ? 0
      : await prisma.agendamento.count({
          where: {
            dataHora: { gte: inicioDia(hoje), lt: fimDia(hoje) },
            status: { in: ["AGENDADO", "CONFIRMADO", "CONCLUIDO"] },
          },
        });

  let financeiro: null | { faturamentoDia: number; faturamentoMes: number; recebidoDia: number; recebidoMes: number; aReceberVencido: number } = null;
  if (ator.perfil === "ADMIN") {
    const mesIni = inicioDia(inicioMes(hoje));
    const mesFim = deBR(somarMeses(inicioMes(hoje), 1));
    const [fd, fm, rd, rm, venc] = await Promise.all([
      prisma.ordemServico.aggregate({ _sum: { total: true }, where: { status: "ENTREGUE", entregueEm: { gte: inicioDia(hoje), lt: fimDia(hoje) } } }),
      prisma.ordemServico.aggregate({ _sum: { total: true }, where: { status: "ENTREGUE", entregueEm: { gte: mesIni, lt: mesFim } } }),
      prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: "PAGO", pagoEm: { gte: inicioDia(hoje), lt: fimDia(hoje) } } }),
      prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: "PAGO", pagoEm: { gte: mesIni, lt: mesFim } } }),
      prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: "PENDENTE", vencimento: { lt: inicioDia(hoje) } } }),
    ]);
    financeiro = {
      faturamentoDia: fd._sum.total ?? 0,
      faturamentoMes: fm._sum.total ?? 0,
      recebidoDia: rd._sum.valor ?? 0,
      recebidoMes: rm._sum.valor ?? 0,
      aReceberVencido: venc._sum.valor ?? 0,
    };
  }

  return {
    naOficina: STATUS_ABERTOS.reduce((s, st) => s + c(st), 0),
    aguardandoAprovacao: c("AGUARDANDO_APROVACAO"),
    aprovados: c("APROVADO"),
    emServico: c("EM_SERVICO"),
    aguardandoPeca: c("AGUARDANDO_PECA"),
    prontos: c("PRONTO"),
    agendamentosHoje,
    financeiro,
  };
}
