// Funções de token de sessão — compatíveis com Edge (middleware) e Node.
import { SignJWT, jwtVerify } from "jose";

export const COOKIE_SESSAO = "gs_sessao";

export type PerfilStr = "ADMIN" | "ATENDENTE" | "MECANICO";

export type DadosSessao = {
  sub: string;
  nome: string;
  perfil: PerfilStr;
  v: number;
};

function chave() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error("AUTH_SECRET ausente ou muito curto (mínimo 32 caracteres). Configure o arquivo .env.");
  }
  return new TextEncoder().encode(s);
}

export function horasSessao() {
  const h = Number(process.env.SESSION_HOURS || 12);
  return Number.isFinite(h) && h > 0 ? h : 12;
}

export async function assinarSessao(d: DadosSessao) {
  return new SignJWT({ nome: d.nome, perfil: d.perfil, v: d.v })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(d.sub)
    .setIssuedAt()
    .setExpirationTime(`${horasSessao()}h`)
    .sign(chave());
}

export async function verificarSessao(token: string | undefined | null): Promise<DadosSessao | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      nome: String(payload.nome ?? ""),
      perfil: payload.perfil as PerfilStr,
      v: Number(payload.v ?? 0),
    };
  } catch {
    return null;
  }
}
