"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormaPagamento, StatusOS, TipoFoto, TipoItem, TipoLembrete } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, ErroNegocio, zMoeda, zNumero, zObrig, zOpc, type EstadoAcao } from "@/lib/acao";
import { deBR, deInputDataHora, ymdValido } from "@/lib/datas";
import {
  adicionarItem,
  alterarStatus,
  atribuirMecanico,
  atualizarDadosOS,
  carregarOSComPermissao,
  criarOS,
  entregarOS,
  removerItem,
} from "@/lib/servicos/os";

const EQUIPE = ["ADMIN", "ATENDENTE"] as const;

const esquemaNovaOS = z.object({
  clienteId: zObrig("Cliente"),
  veiculoId: zObrig("Veículo"),
  mecanicoId: zOpc(50),
  previsaoEntrega: zOpc(30),
  relatoCliente: zOpc(1000),
  kmEntrada: zNumero("Km de entrada", { inteiro: true }),
  combustivel: zOpc(20),
  avarias: zOpc(1000),
  itensDeixados: zOpc(1000),
  observacoes: zOpc(1000),
});

export async function abrirOS(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  let osId = "";
  const r = await executar(async () => {
    const d = esquemaNovaOS.parse(dadosForm(fd));
    const previsao = d.previsaoEntrega ? deInputDataHora(d.previsaoEntrega) : null;
    const os = await criarOS(
      { id: u.id, perfil: u.perfil, nome: u.nome },
      {
        clienteId: d.clienteId,
        veiculoId: d.veiculoId,
        mecanicoId: d.mecanicoId,
        previsaoEntrega: previsao,
        relatoCliente: d.relatoCliente,
        kmEntrada: d.kmEntrada,
        combustivel: d.combustivel,
        avarias: d.avarias,
        itensDeixados: d.itensDeixados,
        observacoes: d.observacoes,
      },
    );
    osId = os.id;
    revalidatePath("/os");
    revalidatePath("/");
  });
  if (r?.ok && osId) redirect(`/os/${osId}`);
  return r;
}

const esquemaEditarOS = z.object({
  osId: zObrig("OS"),
  previsaoEntrega: zOpc(30),
  relatoCliente: zOpc(1000),
  kmEntrada: zNumero("Km de entrada", { inteiro: true }),
  combustivel: zOpc(20),
  avarias: zOpc(1000),
  itensDeixados: zOpc(1000),
  observacoes: zOpc(1000),
  desconto: zMoeda("Desconto"),
});

export async function salvarDadosOS(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const d = esquemaEditarOS.parse(dadosForm(fd));
    await atualizarDadosOS(
      { id: u.id, perfil: u.perfil, nome: u.nome },
      d.osId,
      {
        previsaoEntrega: d.previsaoEntrega ? deInputDataHora(d.previsaoEntrega) : null,
        relatoCliente: d.relatoCliente,
        kmEntrada: d.kmEntrada,
        combustivel: d.combustivel,
        avarias: d.avarias,
        itensDeixados: d.itensDeixados,
        observacoes: d.observacoes,
        desconto: d.desconto,
      },
    );
    revalidatePath(`/os/${d.osId}`);
    return { ok: true, msg: "Dados da OS atualizados." };
  });
}

export async function definirMecanico(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const osId = String(fd.get("osId") ?? "");
    const mecanicoId = String(fd.get("mecanicoId") ?? "").trim() || null;
    await atribuirMecanico({ id: u.id, perfil: u.perfil, nome: u.nome }, osId, mecanicoId);
    revalidatePath(`/os/${osId}`);
    revalidatePath("/os");
    return { ok: true, msg: "Mecânico atualizado." };
  });
}

const esquemaItem = z.object({
  osId: zObrig("OS"),
  tipo: z.enum(["SERVICO", "PECA"] as [TipoItem, ...TipoItem[]]),
  servicoId: zOpc(50),
  pecaId: zOpc(50),
  descricao: zOpc(200),
  quantidade: zNumero("Quantidade", { min: 0.01, obrigatorio: true }).transform((v) => v!),
  precoUnitario: zMoeda("Preço unitário", true),
  desconto: zMoeda("Desconto"),
});

export async function incluirItemOS(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const d = esquemaItem.parse(dadosForm(fd));
    await adicionarItem({ id: u.id, perfil: u.perfil, nome: u.nome }, d.osId, d);
    revalidatePath(`/os/${d.osId}`);
    return { ok: true, msg: "Item adicionado." };
  });
}

export async function excluirItemOS(itemId: string): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const osId = await removerItem({ id: u.id, perfil: u.perfil, nome: u.nome }, itemId);
    revalidatePath(`/os/${osId}`);
  });
}

export async function mudarStatusOS(osId: string, novo: StatusOS, observacao?: string): Promise<EstadoAcao> {
  const u = await exigirUsuario();
  return executar(async () => {
    await alterarStatus({ id: u.id, perfil: u.perfil, nome: u.nome }, osId, novo, observacao);
    revalidatePath(`/os/${osId}`);
    revalidatePath("/os");
    revalidatePath("/");
  });
}

const FORMAS: [FormaPagamento, ...FormaPagamento[]] = [
  "PIX",
  "CARTAO_CREDITO",
  "CARTAO_DEBITO",
  "DINHEIRO",
  "TRANSFERENCIA",
];

const esquemaEntrega = z.object({
  osId: zObrig("OS"),
  formaPagamento: z.enum(FORMAS, { errorMap: () => ({ message: "Selecione a forma de pagamento." }) }),
  parcelas: zNumero("Parcelas", { inteiro: true, min: 1 }).transform((v) => v ?? 1),
  recebidoAgora: z.string().optional(),
  primeiroVencimento: zOpc(10),
  lembreteTipo: z.enum(["REVISAO", "TROCA_OLEO", "OUTRO"] as [TipoLembrete, ...TipoLembrete[]]).optional(),
  lembreteData: zOpc(10),
  lembreteKm: zNumero("Km do lembrete", { inteiro: true }),
  lembreteDescricao: zOpc(300),
});

export async function finalizarEntregaOS(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const d = esquemaEntrega.parse(dadosForm(fd));
    const venc = d.primeiroVencimento && ymdValido(d.primeiroVencimento) ? d.primeiroVencimento : null;
    const lembreteData = d.lembreteData && ymdValido(d.lembreteData) ? deBR(d.lembreteData, "12:00") : null;
    await entregarOS({ id: u.id, perfil: u.perfil, nome: u.nome }, d.osId, {
      formaPagamento: d.formaPagamento,
      parcelas: d.parcelas,
      recebidoAgora: d.recebidoAgora === "sim",
      primeiroVencimento: venc,
      lembrete:
        lembreteData || d.lembreteKm
          ? {
              tipo: d.lembreteTipo ?? "REVISAO",
              dataPrevista: lembreteData,
              kmPrevisto: d.lembreteKm,
              descricao: d.lembreteDescricao,
            }
          : null,
    });
    revalidatePath(`/os/${d.osId}`);
    revalidatePath("/os");
    revalidatePath("/estoque");
    revalidatePath("/financeiro");
    revalidatePath("/lembretes");
    revalidatePath("/");
    return { ok: true, msg: "Veículo entregue! Estoque baixado e financeiro gerado." };
  });
}

export async function adicionarNotaOS(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario();
  return executar(async () => {
    const osId = String(fd.get("osId") ?? "");
    const texto = String(fd.get("texto") ?? "").trim();
    if (!texto) throw new ErroNegocio("Escreva uma observação antes de enviar.");
    if (texto.length > 1000) throw new ErroNegocio("Observação muito longa (máx. 1000 caracteres).");
    await carregarOSComPermissao({ id: u.id, perfil: u.perfil, nome: u.nome }, osId);
    await prisma.notaOS.create({ data: { osId, usuarioId: u.id, texto } });
    revalidatePath(`/os/${osId}`);
    return { ok: true, msg: "Observação registrada." };
  });
}

export async function enviarFotoOS(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario();
  return executar(async () => {
    const osId = String(fd.get("osId") ?? "");
    const tipo = (String(fd.get("tipo") ?? "ENTRADA") === "SERVICO" ? "SERVICO" : "ENTRADA") as TipoFoto;
    const legenda = String(fd.get("legenda") ?? "").trim().slice(0, 150) || null;
    const arquivo = fd.get("foto");
    if (!(arquivo instanceof File) || arquivo.size === 0) throw new ErroNegocio("Selecione uma imagem.");
    if (!arquivo.type.startsWith("image/")) throw new ErroNegocio("Envie apenas arquivos de imagem (JPG, PNG ou WebP).");
    if (arquivo.size > 3 * 1024 * 1024) throw new ErroNegocio("Imagem muito grande (máx. 3 MB).");
    await carregarOSComPermissao({ id: u.id, perfil: u.perfil, nome: u.nome }, osId);
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    await prisma.fotoOS.create({
      data: { osId, tipo, dados: bytes, mime: arquivo.type, legenda, usuarioId: u.id },
    });
    revalidatePath(`/os/${osId}`);
    return { ok: true, msg: "Foto anexada." };
  });
}

export async function excluirFotoOS(fotoId: string): Promise<EstadoAcao> {
  const u = await exigirUsuario();
  return executar(async () => {
    const f = await prisma.fotoOS.findUnique({ where: { id: fotoId }, include: { os: true } });
    if (!f) throw new ErroNegocio("Foto não encontrada.");
    if (u.perfil === "MECANICO" && (f.os.mecanicoId !== u.id || f.usuarioId !== u.id))
      throw new ErroNegocio("Você só pode excluir fotos que você mesmo enviou.");
    await prisma.fotoOS.delete({ where: { id: fotoId } });
    revalidatePath(`/os/${f.osId}`);
  });
}
