import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, verificarSessao } from "@/lib/sessao-token";
import { podeAcessarRota } from "@/lib/permissoes";

const PUBLICAS = ["/login", "/acompanhar", "/api/auth/login", "/api/logo"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }

  const sessao = await verificarSessao(req.cookies.get(COOKIE_SESSAO)?.value);

  if (!sessao) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname !== "/" ? `?voltar=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }

  if (!pathname.startsWith("/api/") && !podeAcessarRota(sessao.perfil, pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "?negado=1";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|robots\\.txt|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico)$).*)"],
};
