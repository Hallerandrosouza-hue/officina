"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StatusAgendamento, TipoServico } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, ErroNegocio, zNumero, zObrig, zOpc, type EstadoAcao } from "@/lib/acao";
import { deBR, ymdValido } from "@/lib/datas";
import { converterAgendamentoEmOS, mudarStatusAgendamento, salvarAgendamento } from "@/lib/servicos/operacoes";

const EQUIPE = ["ADMIN", "ATENDENTE"] as const;

const TIPOS: [TipoServico, ...TipoServico[]] = [
  "BALANCEAMENTO",
  "ALINHAMENTO",
  "TROCA_PNEUS",
  "REVISAO",
  "FREIOS",
  "OUTRO",
];

const esquemaAg = z.object({
  id: z.string().optional(),
  clienteId: zObrig("Cliente"),
  veiculoId: zOpc(50),
  data: zObrig("Data", 10).refine(ymdValido, "Data inválida."),
  hora: zObrig("Horário", 5).refine((s) => /^\d{2}:\d{2}$/.test(s), "Horário inválido."),
  duracaoMin: zNumero("Duração", { inteiro: true, min: 15 }).transform((v) => v ?? 60),
  servico: z.enum(TIPOS, { errorMap: () => ({ message: "Selecione o serviço." }) }),
  observacoes: zOpc(1000),
});

export async function criarOuEditarAgendamento(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  let dataDestino = "";
  const r = await executar(async () => {
    const d = esquemaAg.parse(dadosForm(fd));
    dataDestino = d.data;
    await salvarAgendamento(
      { id: u.id, perfil: u.perfil, nome: u.nome },
      {
        clienteId: d.clienteId,
        veiculoId: d.veiculoId,
        dataHora: deBR(d.data, d.hora),
        duracaoMin: d.duracaoMin,
        servico: d.servico,
        observacoes: d.observacoes,
      },
      d.id,
    );
    revalidatePath("/agenda");
    revalidatePath("/");
  });
  if (r?.ok) redirect(`/agenda?data=${dataDestino}`);
  return r;
}

export async function atualizarStatusAgendamento(id: string, status: StatusAgendamento): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    await mudarStatusAgendamento({ id: u.id, perfil: u.perfil, nome: u.nome }, id, status);
    revalidatePath("/agenda");
    revalidatePath("/");
  });
}

export async function gerarOSDoAgendamento(id: string): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  let osId = "";
  const r = await executar(async () => {
    const os = await converterAgendamentoEmOS({ id: u.id, perfil: u.perfil, nome: u.nome }, id);
    osId = os.id;
    revalidatePath("/agenda");
    revalidatePath("/os");
    revalidatePath("/");
  });
  if (r?.ok && osId) redirect(`/os/${osId}`);
  return r;
}

export async function excluirAgendamento(id: string): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const ag = await prisma.agendamento.findUnique({ where: { id } });
    if (!ag) throw new ErroNegocio("Agendamento não encontrado.");
    if (ag.ordemServicoId) throw new ErroNegocio("Este agendamento já virou OS e não pode ser excluído.");
    await prisma.agendamento.delete({ where: { id } });
    revalidatePath("/agenda");
    revalidatePath("/");
  });
}
