import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FormLogin } from "./form-login";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ voltar?: string }> }) {
  if (await usuarioAtual()) redirect("/");
  const { voltar } = await searchParams;
  const cfg = await prisma.configuracao.findUnique({ where: { id: 1 }, select: { nomeOficina: true, logo: true } }).catch(() => null);
  const destino = voltar && voltar.startsWith("/") && !voltar.startsWith("//") ? voltar : "/";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(249,115,22,0.15),transparent_60%)] p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cfg?.logo ? "/api/logo" : "/logo-guara.jpg"}
            alt={cfg?.nomeOficina ?? "Guará Six Oficina"}
            className="mx-auto mb-3 h-20 w-20 rounded-2xl border border-orange-500/30 object-cover shadow-lg shadow-orange-500/10"
          />
          <h1 className="text-xl font-bold">{cfg?.nomeOficina ?? "Guará Six Oficina"}</h1>
          <p className="text-sm text-neutral-400">Acesse o sistema de gestão</p>
        </div>
        <div className="card p-6">
          <FormLogin destino={destino} />
        </div>
        <p className="mt-6 text-center text-xs text-neutral-600">
          Um produto <span className="font-semibold text-orange-500">Guará Six</span>
        </p>
      </div>
    </main>
  );
}
