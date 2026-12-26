"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, ErroNegocio, zObrig, zOpc, zEmailOpc, zNumero, type EstadoAcao } from "@/lib/acao";
import { cnpjValido, cpfValido, normalizarPlaca, placaValida, somenteDigitos } from "@/lib/formato";

const EQUIPE = ["ADMIN", "ATENDENTE"] as const;

const esquemaCliente = z.object({
  id: z.string().optional(),
  nome: zObrig("Nome", 120),
  whatsapp: zObrig("WhatsApp", 20)
    .transform((v) => somenteDigitos(v))
    .refine((v) => v.length >= 10 && v.length <= 13, "WhatsApp inválido: informe DDD + número."),
  email: zEmailOpc,
  documento: zOpc(20)
    .transform((v) => (v ? somenteDigitos(v) : null))
    .refine((v) => v === null || (v.length === 11 ? cpfValido(v) : v.length === 14 ? cnpjValido(v) : false), "CPF/CNPJ inválido."),
  endereco: zOpc(300),
  observacoes: zOpc(1000),
});

export async function salvarCliente(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  let novoId: string | null = null;
  const r = await executar(async () => {
    const { id, ...d } = esquemaCliente.parse(dadosForm(fd));
    if (id) {
      await prisma.cliente.update({ where: { id }, data: d });
      revalidatePath(`/clientes/${id}`);
      return { ok: true, msg: "Cliente atualizado." };
    }
    const c = await prisma.cliente.create({ data: d });
    novoId = c.id;
  });
  void u;
  if (novoId) {
    const voltar = String(fd.get("voltar") ?? "");
    redirect(voltar.startsWith("/") ? `${voltar}${voltar.includes("?") ? "&" : "?"}clienteId=${novoId}` : `/clientes/${novoId}?novo=1`);
  }
  return r;
}

export async function excluirCliente(id: string): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  const r = await executar(async () => {
    const os = await prisma.ordemServico.count({ where: { clienteId: id } });
    if (os > 0) throw new ErroNegocio("Este cliente possui ordens de serviço e não pode ser excluído.");
    await prisma.$transaction([
      prisma.agendamento.deleteMany({ where: { clienteId: id } }),
      prisma.lembrete.deleteMany({ where: { clienteId: id } }),
      prisma.veiculo.deleteMany({ where: { clienteId: id } }),
      prisma.cliente.delete({ where: { id } }),
    ]);
  });
  if (r?.ok) redirect("/clientes");
  return r;
}

const esquemaVeiculo = z.object({
  id: z.string().optional(),
  clienteId: zObrig("Cliente"),
  placa: zObrig("Placa", 10)
    .transform(normalizarPlaca)
    .refine(placaValida, "Placa inválida. Use o formato ABC1234 ou ABC1D23."),
  marca: zObrig("Marca", 60),
  modelo: zObrig("Modelo", 80),
  ano: zNumero("Ano", { inteiro: true, min: 1950 }).refine((v) => v === null || v <= new Date().getFullYear() + 1, "Ano inválido."),
  cor: zOpc(30),
  km: zNumero("Km", { inteiro: true }),
});

export async function salvarVeiculo(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  let destino: string | null = null;
  const r = await executar(async () => {
    const { id, ...d } = esquemaVeiculo.parse(dadosForm(fd));
    const existe = await prisma.veiculo.findUnique({ where: { placa: d.placa } });
    if (existe && existe.id !== id) throw new ErroNegocio("Já existe um veículo cadastrado com esta placa.");
    if (id) {
      await prisma.veiculo.update({ where: { id }, data: d });
      revalidatePath(`/veiculos/${id}`);
      return { ok: true, msg: "Veículo atualizado." };
    }
    await prisma.veiculo.create({ data: d });
    revalidatePath(`/clientes/${d.clienteId}`);
    const voltar = String(fd.get("voltar") ?? "");
    if (voltar.startsWith("/")) destino = voltar;
    return { ok: true, msg: "Veículo cadastrado." };
  });
  if (destino) redirect(destino);
  return r;
}

export async function excluirVeiculo(id: string): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  let clienteId = "";
  const r = await executar(async () => {
    const v = await prisma.veiculo.findUnique({ where: { id }, include: { _count: { select: { ordens: true } } } });
    if (!v) throw new ErroNegocio("Veículo não encontrado.");
    if (v._count.ordens > 0) throw new ErroNegocio("Este veículo possui histórico de OS e não pode ser excluído.");
    clienteId = v.clienteId;
    await prisma.veiculo.delete({ where: { id } });
  });
  if (r?.ok) redirect(`/clientes/${clienteId}`);
  return r;
}
