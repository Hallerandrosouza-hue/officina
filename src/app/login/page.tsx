import { redirect } from "next/navigation";
import { CalendarDays, ClipboardList, Package, Wallet, Users, Smartphone } from "lucide-react";
import { usuarioAtual } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatTelefone } from "@/lib/formato";
import { FormLogin } from "./form-login";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

const MODULOS = [
  { nome: "Ordens de Serviço", icone: ClipboardList },
  { nome: "Agendamento", icone: CalendarDays },
  { nome: "Estoque & Pneus", icone: Package },
  { nome: "Financeiro", icone: Wallet },
  { nome: "Clientes & Frota", icone: Users },
  { nome: "Link do Cliente", icone: Smartphone },
];

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ voltar?: string }> }) {
  if (await usuarioAtual()) redirect("/");
  const { voltar } = await searchParams;
  const cfg = await prisma.configuracao
    .findUnique({
      where: { id: 1 },
      select: { nomeOficina: true, email: true, telefone: true, whatsapp: true, logoMime: true },
    })
    .catch(() => null);

  const destino = voltar && voltar.startsWith("/") && !voltar.startsWith("//") ? voltar : "/";
  const nome = cfg?.nomeOficina ?? "Auto Center Guará Six";
  const logoIcone = cfg?.logoMime ? "/api/logo" : "/logo-guara.jpg";
  const contato = [cfg?.email, cfg?.whatsapp ? formatTelefone(cfg.whatsapp) : cfg?.telefone ? formatTelefone(cfg.telefone) : null]
    .filter(Boolean)
    .join("  |  ");

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.35fr_1fr]">
      {/* Painel esquerdo — vitrine visual estilo split-screen */}
      <section className="relative hidden overflow-hidden bg-black p-12 text-white lg:flex lg:flex-col lg:justify-between">
        {/* Fundo com brilho laranja e grade tecnológica */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 30% 25%, rgba(249,115,22,0.22), transparent 55%), radial-gradient(circle at 80% 80%, rgba(234,88,12,0.18), transparent 50%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: "radial-gradient(#f97316 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* Topo discreto */}
        <div className="relative z-10 flex items-center gap-2 text-xs font-semibold tracking-widest text-orange-400/90 uppercase">
          <span className="h-2 w-2 rounded-full bg-orange-500 shadow-[0_0_10px_#f97316]" />
          Plataforma Guará Six · Gestão Automotiva
        </div>

        {/* Centro: Logo completa + cards flutuantes dos módulos */}
        <div className="relative z-10 my-auto flex flex-col items-center gap-8 py-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-guara-full.jpg"
            alt="Auto Center Guará Six"
            className="w-72 max-w-[75%] rounded-2xl object-contain drop-shadow-[0_12px_40px_rgba(249,115,22,0.28)]"
          />

          <div className="grid w-full max-w-xl grid-cols-3 gap-3">
            {MODULOS.map((m) => {
              const Icone = m.icone;
              return (
                <div
                  key={m.nome}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-orange-500/20 bg-neutral-900/65 px-3 py-4 text-center backdrop-blur-md transition hover:border-orange-500/50 hover:bg-neutral-900/90"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
                    <Icone size={20} />
                  </div>
                  <span className="text-[11px] font-semibold tracking-wide text-neutral-200 uppercase">
                    {m.nome}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Frase de impacto no rodapé esquerdo */}
        <div className="relative z-10 max-w-lg">
          <h2 className="text-3xl leading-tight font-bold tracking-tight text-white">
            Toda a gestão da sua oficina em um só lugar.
          </h2>
          <p className="mt-2 text-sm text-neutral-400">
            Ordens de serviço, agenda, estoque de peças, financeiro e aprovação online pelo WhatsApp.
          </p>
        </div>
      </section>

      {/* Painel direito — formulário de acesso limpo */}
      <section className="flex flex-col justify-between bg-neutral-950 px-6 py-10 sm:px-12 lg:border-l lg:border-neutral-800/80 lg:px-14">
        <div className="mx-auto my-auto w-full max-w-md space-y-8">
          {/* Cabeçalho com logo + nome */}
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoIcone}
              alt={nome}
              className="h-14 w-14 shrink-0 rounded-2xl border border-orange-500/30 object-cover shadow-lg shadow-orange-500/15"
            />
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-extrabold tracking-tight text-orange-500">{nome}</h1>
              <p className="text-sm text-neutral-400">Portal de Gestão de Oficina</p>
            </div>
          </div>

          <div className="space-y-5">
            <p className="text-sm font-medium text-neutral-300">Entre com seus dados de acesso</p>
            <FormLogin destino={destino} />
          </div>
        </div>

        {/* Rodapé institucional */}
        <footer className="mx-auto mt-10 flex w-full max-w-md items-center gap-3 border-t border-neutral-800 pt-5 text-xs text-neutral-500">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-guara.jpg" alt="Guará Six" className="h-8 w-8 rounded-lg object-cover opacity-90" />
          <div className="min-w-0">
            <div className="font-semibold text-neutral-300">
              Guará Six — <span className="text-orange-400">Tecnologia Automotiva</span>
            </div>
            {contato && <div className="truncate text-[11px] text-neutral-500">{contato}</div>}
          </div>
        </footer>
      </section>
    </main>
  );
}
