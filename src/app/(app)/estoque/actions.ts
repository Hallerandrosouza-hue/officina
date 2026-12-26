"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { TipoMovimentacao } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dadosForm, executar, ErroNegocio, zMoeda, zNumero, zObrig, zOpc, type EstadoAcao } from "@/lib/acao";
import { movimentarEstoque } from "@/lib/servicos/operacoes";

const EQUIPE = ["ADMIN", "ATENDENTE"] as const;

const esquemaPeca = z.object({
  id: z.string().optional(),
  nome: zObrig("Nome", 150),
  codigo: zOpc(40).transform((v) => (v ? v.toUpperCase() : null)),
  categoria: zObrig("Categoria", 60),
  marca: zOpc(60),
  unidade: zObrig("Unidade", 10),
  quantidade: zNumero("Quantidade", { min: 0 }).transform((v) => v ?? 0),
  estoqueMinimo: zNumero("Estoque mínimo", { min: 0 }).transform((v) => v ?? 0),
  custo: zMoeda("Custo"),
  precoVenda: zMoeda("Preço de venda", true),
});

export async function salvarPeca(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const { id, quantidade, ...d } = esquemaPeca.parse(dadosForm(fd));
    if (d.codigo) {
      const dup = await prisma.peca.findUnique({ where: { codigo: d.codigo } });
      if (dup && dup.id !== id) throw new ErroNegocio("Já existe uma peça com este código.");
    }
    if (id) {
      await prisma.peca.update({ where: { id }, data: d });
      revalidatePath("/estoque");
      return { ok: true, msg: "Peça atualizada." };
    }
    await prisma.$transaction(async (tx) => {
      const p = await tx.peca.create({ data: { ...d, quantidade } });
      if (quantidade > 0) {
        await tx.movimentacaoEstoque.create({
          data: {
            pecaId: p.id,
            tipo: "ENTRADA",
            quantidade,
            saldoApos: quantidade,
            motivo: "Saldo inicial",
            usuarioId: u.id,
          },
        });
      }
    });
    revalidatePath("/estoque");
    return { ok: true, msg: "Peça cadastrada no estoque." };
  });
}

const esquemaMov = z.object({
  pecaId: zObrig("Peça"),
  tipo: z.enum(["ENTRADA", "SAIDA", "AJUSTE"] as [TipoMovimentacao, ...TipoMovimentacao[]]),
  quantidade: zNumero("Quantidade", { min: 0, obrigatorio: true }).transform((v) => v!),
  motivo: zOpc(200),
});

export async function lancarMovimentacao(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const d = esquemaMov.parse(dadosForm(fd));
    await movimentarEstoque({ id: u.id, perfil: u.perfil, nome: u.nome }, d.pecaId, d.tipo, d.quantidade, d.motivo);
    revalidatePath("/estoque");
    return { ok: true, msg: "Movimentação registrada." };
  });
}

export async function excluirPeca(id: string): Promise<EstadoAcao> {
  await exigirUsuario([...EQUIPE]);
  return executar(async () => {
    const usos = await prisma.itemOS.count({ where: { pecaId: id } });
    if (usos > 0) {
      await prisma.peca.update({ where: { id }, data: { ativo: false } });
    } else {
      await prisma.peca.delete({ where: { id } });
    }
    revalidatePath("/estoque");
  });
}
