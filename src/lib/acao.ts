import { z, ZodError } from "zod";
import { parseMoeda } from "./formato";

/** Erro de regra de negócio com mensagem amigável para o usuário. */
export class ErroNegocio extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "ErroNegocio";
  }
}

export type EstadoAcao = { ok?: boolean; erro?: string; msg?: string } | null;

export function dadosForm(fd: FormData) {
  const o: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$ACTION")) o[k] = v.trim();
  });
  return o;
}

function ehControleNext(e: unknown) {
  const dg = (e as { digest?: unknown })?.digest;
  return typeof dg === "string" && dg.startsWith("NEXT_");
}

/** Executa uma ação e transforma erros em mensagens em português (redirects passam direto). */
export async function executar(fn: () => Promise<EstadoAcao | void>): Promise<EstadoAcao> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (e) {
    if (ehControleNext(e)) throw e;
    if (e instanceof ZodError) return { erro: e.issues.map((i) => i.message).join(" • ") };
    if (e instanceof ErroNegocio) return { erro: e.message };
    const code = (e as { code?: string })?.code;
    if (code === "P2002") return { erro: "Já existe um registro com esse valor (campo único duplicado)." };
    if (code === "P2003" || code === "P2014")
      return { erro: "Não é possível excluir: existem registros ligados a este item." };
    if (code === "P2025") return { erro: "Registro não encontrado. Atualize a página." };
    console.error(e);
    return { erro: "Ocorreu um erro inesperado. Tente novamente." };
  }
}

// ---- Construtores de validação com mensagens em português ----
export const zObrig = (campo: string, max = 200) =>
  z
    .string({ required_error: `${campo} é obrigatório.`, invalid_type_error: `${campo} é obrigatório.` })
    .trim()
    .min(1, `${campo} é obrigatório.`)
    .max(max, `${campo}: máximo de ${max} caracteres.`);

export const zOpc = (max = 1000) =>
  z
    .string()
    .trim()
    .max(max, `Texto muito longo (máx. ${max}).`)
    .optional()
    .transform((v) => (v ? v : null));

export const zMoeda = (campo: string, obrigatorio = false) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (obrigatorio && !v?.trim()) {
        ctx.addIssue({ code: "custom", message: `${campo} é obrigatório.` });
        return z.NEVER;
      }
      const c = parseMoeda(v);
      if (c === null || c < 0) {
        ctx.addIssue({ code: "custom", message: `${campo}: informe um valor válido (ex.: 120,00).` });
        return z.NEVER;
      }
      return c;
    });

export const zNumero = (campo: string, { min = 0, obrigatorio = false, inteiro = false } = {}) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      const s = (v ?? "").trim().replace(/\./g, "").replace(",", ".");
      if (!s) {
        if (obrigatorio) {
          ctx.addIssue({ code: "custom", message: `${campo} é obrigatório.` });
          return z.NEVER;
        }
        return null;
      }
      const n = Number(s);
      if (!Number.isFinite(n) || n < min || (inteiro && !Number.isInteger(n))) {
        ctx.addIssue({ code: "custom", message: `${campo}: número inválido.` });
        return z.NEVER;
      }
      return n;
    });

export const zEmailOpc = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.toLowerCase() : null))
  .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "E-mail inválido.");
