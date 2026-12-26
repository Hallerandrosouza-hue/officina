"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { StatusLembrete, TipoLembrete } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, ErroNegocio, zNumero, zObrig, zOpc, type EstadoAcao } from "@/lib/acao";
import { deBR, ymdValido } from "@/lib/datas";

const EQUIPE = ["ADMIN", "ATENDENTE"] as const;

const esquema = z.object({
  clienteId: zObrig("Cliente"),
  veiculoId: zOpc(50),
  tipo: z.enum(["REVISAO", "TROCA_OLEO", "OUTRO"] as [TipoLembrete, ...TipoLembrete[]]),
  dataPrevista: zOpc(10),
  kmPrevisto: zNumero("Km previsto", { inteiro: true }),
  descricao: zOpc(300),
});

export async function criarLembrete(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const d = esquema.parse(dadosForm(fd));
    const dt = d.dataPrevista && ymdValido(d.dataPrevista) ? deBR(d.dataPrevista, "12:00") : null;
    if (!dt && !d.kmPrevisto) throw new ErroNegocio("Informe uma data prevista ou um km previsto.");
    await prisma.lembrete.create({
      data: {
        clienteId: d.clienteId,
        veiculoId: d.veiculoId,
        tipo: d.tipo,
        dataPrevista: dt,
        kmPrevisto: d.kmPrevisto,
        descricao: d.descricao,
      },
    });
    revalidatePath("/lembretes");
    return { ok: true, msg: "Lembrete cadastrado." };
  });
}

export async function atualizarLembrete(id: string, status: StatusLembrete): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    await prisma.lembrete.update({
      where: { id },
      data: { status, ...(status === "CONTATADO" ? { contatadoEm: new Date() } : {}) },
    });
    revalidatePath("/lembretes");
  });
}

export async function excluirLembrete(id: string): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    await prisma.lembrete.delete({ where: { id } });
    revalidatePath("/lembretes");
  });
}
