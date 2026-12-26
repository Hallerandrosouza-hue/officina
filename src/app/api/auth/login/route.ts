import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { conferirSenha, iniciarSessao } from "@/lib/auth";

// Proteção simples contra força bruta (por instância): 8 tentativas / 10 min por IP+e-mail.
const tentativas = new Map<string, { n: number; ate: number }>();

export async function POST(req: NextRequest) {
  let email = "";
  let senha = "";
  try {
    const body = await req.json();
    email = String(body.email ?? "").trim().toLowerCase();
    senha = String(body.senha ?? "");
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  if (!email || !senha) return NextResponse.json({ erro: "Informe e-mail e senha." }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const chave = `${ip}|${email}`;
  const agora = Date.now();
  const t = tentativas.get(chave);
  if (t && t.ate > agora && t.n >= 8) {
    return NextResponse.json({ erro: "Muitas tentativas. Aguarde alguns minutos e tente de novo." }, { status: 429 });
  }

  const u = await prisma.usuario.findUnique({ where: { email } });
  const ok = u && u.ativo && (await conferirSenha(senha, u.senhaHash));
  if (!ok || !u) {
    tentativas.set(chave, { n: (t && t.ate > agora ? t.n : 0) + 1, ate: agora + 10 * 60_000 });
    return NextResponse.json({ erro: "E-mail ou senha incorretos." }, { status: 401 });
  }
  tentativas.delete(chave);
  await iniciarSessao(u);
  return NextResponse.json({ ok: true, perfil: u.perfil });
}
