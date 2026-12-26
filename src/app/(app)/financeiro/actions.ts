"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { FormaPagamento } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, zMoeda, zObrig, zOpc, type EstadoAcao } from "@/lib/acao";
import { deBR, ymdValido } from "@/lib/datas";
import { receberPagamento } from "@/lib/servicos/operacoes";

const FORMAS: [FormaPagamento, ...FormaPagamento[]] = [
  "PIX",
  "CARTAO_CREDITO",
  "CARTAO_DEBITO",
  "DINHEIRO",
  "TRANSFERENCIA",
];

export async function darBaixaRecebimento(pagamentoId: string): Promise<EstadoAcao> {
  const u = await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    await receberPagamento({ id: u.id, perfil: u.perfil, nome: u.nome }, pagamentoId);
    revalidatePath("/financeiro");
    revalidatePath("/");
  });
}

const esquemaContaPagar = z.object({
  fornecedor: zObrig("Fornecedor", 120),
  descricao: zOpc(200),
  categoria: zOpc(60),
  valor: zMoeda("Valor", true),
  vencimento: zObrig("Vencimento", 10).refine(ymdValido, "Data de vencimento inválida."),
  formaPagamento: z.enum(FORMAS).optional(),
  jaPago: z.string().optional(),
});

export async function criarContaPagar(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    const d = esquemaContaPagar.parse(dadosForm(fd));
    const pago = d.jaPago === "sim";
    await prisma.contaPagar.create({
      data: {
        fornecedor: d.fornecedor,
        descricao: d.descricao,
        categoria: d.categoria,
        valor: d.valor,
        vencimento: deBR(d.vencimento, "12:00"),
        formaPagamento: d.formaPagamento ?? null,
        status: pago ? "PAGO" : "PENDENTE",
        pagoEm: pago ? new Date() : null,
      },
    });
    revalidatePath("/financeiro");
    return { ok: true, msg: "Conta a pagar lançada." };
  });
}

export async function pagarConta(id: string): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    await prisma.contaPagar.update({ where: { id }, data: { status: "PAGO", pagoEm: new Date() } });
    revalidatePath("/financeiro");
  });
}

export async function excluirContaPagar(id: string): Promise<EstadoAcao> {
  await exigirUsuario(["ADMIN"]);
  return executar(async () => {
    await prisma.contaPagar.delete({ where: { id } });
    revalidatePath("/financeiro");
  });
}
