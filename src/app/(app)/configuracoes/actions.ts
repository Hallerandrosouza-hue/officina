"use server";

import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import type { Perfil, TipoServico } from "@prisma/client";
import { exigirUsuario, hashSenha } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, ErroNegocio, zEmailOpc, zMoeda, zNumero, zObrig, zOpc, type EstadoAcao } from "@/lib/acao";
import { somenteDigitos } from "@/lib/formato";

const esquemaOficina = z.object({
  nomeOficina: zObrig("Nome da oficina", 120),
  cnpj: zOpc(20).transform((v) => (v ? somenteDigitos(v) : null)),
  endereco: zOpc(300),
  telefone: zOpc(20).transform((v) => (v ? somenteDigitos(v) : null)),
  whatsapp: zOpc(20).transform((v) => (v ? somenteDigitos(v) : null)),
  email: zEmailOpc,
  horarioFuncionamento: zOpc(150),
  agendaInicio: zObrig("Início da agenda", 5).refine((s) => /^\d{2}:\d{2}$/.test(s), "Horário inicial inválido."),
  agendaFim: zObrig("Fim da agenda", 5).refine((s) => /^\d{2}:\d{2}$/.test(s), "Horário final inválido."),
  agendaIntervaloMin: zNumero("Intervalo (min)", { inteiro: true, min: 15 }).transform((v) => v ?? 60),
  agendaVagasPorHorario: zNumero("Vagas por horário", { inteiro: true, min: 1 }).transform((v) => v ?? 2),
  rodapeDocumentos: zOpc(400),
});

export async function salvarConfiguracao(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    const d = esquemaOficina.parse(dadosForm(fd));
    const dias = fd.getAll("diaSemana").map(String).filter((x) => /^[0-6]$/.test(x));
    const agendaDiasSemana = dias.length > 0 ? dias.join(",") : "1,2,3,4,5,6";

    let logoData: { logo?: Uint8Array<ArrayBuffer> | null; logoMime?: string | null } = {};
    const arq = fd.get("logo");
    if (fd.get("removerLogo") === "sim") {
      logoData = { logo: null, logoMime: null };
    } else if (arq instanceof File && arq.size > 0) {
      if (!arq.type.startsWith("image/")) throw new ErroNegocio("A logo deve ser uma imagem (PNG, JPG ou WebP).");
      if (arq.size > 1024 * 1024) throw new ErroNegocio("Logo muito grande (máx. 1 MB).");
      logoData = { logo: new Uint8Array(await arq.arrayBuffer()), logoMime: arq.type };
    }

    await prisma.configuracao.upsert({
      where: { id: 1 },
      create: { id: 1, ...d, agendaDiasSemana, ...logoData },
      update: { ...d, agendaDiasSemana, ...logoData },
    });
    revalidateTag("configuracao");
    revalidatePath("/configuracoes");
    revalidatePath("/");
    revalidatePath("/login");
    return { ok: true, msg: "Configurações salvas." };
  });
}

const TIPOS: [TipoServico, ...TipoServico[]] = [
  "BALANCEAMENTO",
  "ALINHAMENTO",
  "TROCA_PNEUS",
  "REVISAO",
  "FREIOS",
  "OUTRO",
];

const esquemaServico = z.object({
  id: z.string().optional(),
  nome: zObrig("Nome do serviço", 120),
  categoria: z.enum(TIPOS),
  preco: zMoeda("Preço", true),
  duracaoMin: zNumero("Duração (min)", { inteiro: true, min: 15 }).transform((v) => v ?? 60),
});

export async function salvarServicoPadrao(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    const { id, ...d } = esquemaServico.parse(dadosForm(fd));
    if (id) {
      await prisma.servico.update({ where: { id }, data: d });
    } else {
      await prisma.servico.create({ data: d });
    }
    revalidateTag("configuracao");
    revalidatePath("/configuracoes");
    return { ok: true, msg: id ? "Serviço atualizado." : "Serviço adicionado à tabela." };
  });
}

export async function excluirServicoPadrao(id: string): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    const usos = await prisma.itemOS.count({ where: { servicoId: id } });
    if (usos > 0) await prisma.servico.update({ where: { id }, data: { ativo: false } });
    else await prisma.servico.delete({ where: { id } });
    revalidateTag("configuracao");
    revalidatePath("/configuracoes");
  });
}

const esquemaUsuario = z.object({
  nome: zObrig("Nome", 100),
  email: zObrig("E-mail", 120)
    .transform((v) => v.toLowerCase())
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido."),
  perfil: z.enum(["ADMIN", "ATENDENTE", "MECANICO"] as [Perfil, ...Perfil[]]),
  senha: zObrig("Senha", 100).refine((v) => v.length >= 6, "A senha deve ter pelo menos 6 caracteres."),
});

export async function criarUsuario(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    const d = esquemaUsuario.parse(dadosForm(fd));
    const existe = await prisma.usuario.findUnique({ where: { email: d.email } });
    if (existe) throw new ErroNegocio("Já existe um usuário com este e-mail.");
    await prisma.usuario.create({
      data: { nome: d.nome, email: d.email, perfil: d.perfil, senhaHash: await hashSenha(d.senha) },
    });
    revalidateTag("configuracao");
    revalidatePath("/configuracoes");
    return { ok: true, msg: "Usuário criado." };
  });
}

export async function alternarAtivoUsuario(id: string): Promise<EstadoAcao> {
  const atual = await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    if (id === atual.id) throw new ErroNegocio("Você não pode desativar o seu próprio usuário.");
    const u = await prisma.usuario.findUnique({ where: { id } });
    if (!u) throw new ErroNegocio("Usuário não encontrado.");
    await prisma.usuario.update({
      where: { id },
      data: { ativo: !u.ativo, sessaoVersao: { increment: 1 } },
    });
    revalidateTag("configuracao");
    revalidatePath("/configuracoes");
  });
}

export async function redefinirSenhaUsuario(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    const id = String(fd.get("id") ?? "");
    const senha = String(fd.get("senha") ?? "");
    if (senha.length < 6) throw new ErroNegocio("A nova senha deve ter pelo menos 6 caracteres.");
    await prisma.usuario.update({
      where: { id },
      data: { senhaHash: await hashSenha(senha), sessaoVersao: { increment: 1 } },
    });
    revalidateTag("configuracao");
    revalidatePath("/configuracoes");
    return { ok: true, msg: "Senha atualizada e sessões antigas encerradas." };
  });
}
