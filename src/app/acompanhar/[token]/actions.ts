"use server";

import { revalidatePath } from "next/cache";
import { executar, type EstadoAcao } from "@/lib/acao";
import { aprovarOrcamentoPorToken } from "@/lib/servicos/os";

export async function aprovarOrcamentoPublico(token: string): Promise<EstadoAcao> {
  return executar(async () => {
    const osId = await aprovarOrcamentoPorToken(token);
    revalidatePath(`/acompanhar/${token}`);
    revalidatePath(`/os/${osId}`);
    revalidatePath("/os");
    revalidatePath("/");
    return { ok: true, msg: "Orçamento aprovado com sucesso! Nossa equipe já foi avisada." };
  });
}
