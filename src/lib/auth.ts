import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import type { Perfil } from "@prisma/client";
import { prisma } from "./prisma";
import { COOKIE_SESSAO, assinarSessao, horasSessao, verificarSessao } from "./sessao-token";

export type UsuarioAtual = { id: string; nome: string; email: string; perfil: Perfil };

export async function hashSenha(senha: string) {
  return bcrypt.hash(senha, 12);
}

export async function conferirSenha(senha: string, hash: string) {
  return bcrypt.compare(senha, hash);
}

export async function iniciarSessao(u: { id: string; nome: string; perfil: Perfil; sessaoVersao: number }) {
  const token = await assinarSessao({ sub: u.id, nome: u.nome, perfil: u.perfil, v: u.sessaoVersao });
  const jar = await cookies();
  jar.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: horasSessao() * 3600,
  });
}

export async function encerrarSessao() {
  const jar = await cookies();
  jar.delete(COOKIE_SESSAO);
}

/** Lê a sessão e confirma no banco que o usuário continua ativo (e não teve a sessão revogada). */
export const usuarioAtual = cache(async (): Promise<UsuarioAtual | null> => {
  const jar = await cookies();
  const s = await verificarSessao(jar.get(COOKIE_SESSAO)?.value);
  if (!s) return null;
  const u = await prisma.usuario.findUnique({
    where: { id: s.sub },
    select: { id: true, nome: true, email: true, perfil: true, ativo: true, sessaoVersao: true },
  });
  if (!u || !u.ativo || u.sessaoVersao !== s.v) return null;
  return { id: u.id, nome: u.nome, email: u.email, perfil: u.perfil };
});

/** Para páginas: redireciona se não logado ou sem perfil adequado. */
export async function exigirUsuario(perfis?: Perfil[]): Promise<UsuarioAtual> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  if (perfis && !perfis.includes(u.perfil)) redirect("/?negado=1");
  return u;
}
