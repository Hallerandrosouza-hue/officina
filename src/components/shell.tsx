"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Users,
  Package,
  Wallet,
  BellRing,
  Settings,
  Menu,
  X,
  Search,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";
import { NOMES_PERFIL } from "@/lib/permissoes";
import type { PerfilStr } from "@/lib/sessao-token";

const ITENS: { href: string; rotulo: string; icone: React.ElementType; perfis: PerfilStr[] }[] = [
  { href: "/", rotulo: "Dashboard", icone: LayoutDashboard, perfis: ["ADMIN", "ATENDENTE", "MECANICO"] },
  { href: "/agenda", rotulo: "Agenda", icone: CalendarDays, perfis: ["ADMIN", "ATENDENTE"] },
  { href: "/os", rotulo: "Ordens de serviço", icone: ClipboardList, perfis: ["ADMIN", "ATENDENTE"] },
  { href: "/os", rotulo: "Minhas OS", icone: ClipboardList, perfis: ["MECANICO"] },
  { href: "/clientes", rotulo: "Clientes e veículos", icone: Users, perfis: ["ADMIN", "ATENDENTE"] },
  { href: "/estoque", rotulo: "Estoque", icone: Package, perfis: ["ADMIN", "ATENDENTE"] },
  { href: "/financeiro", rotulo: "Financeiro", icone: Wallet, perfis: ["ADMIN"] },
  { href: "/lembretes", rotulo: "Lembretes", icone: BellRing, perfis: ["ADMIN", "ATENDENTE"] },
  { href: "/configuracoes", rotulo: "Configurações", icone: Settings, perfis: ["ADMIN"] },
];

export function Shell({
  usuario,
  oficina,
  temLogo,
  alertasEstoque,
  children,
}: {
  usuario: { nome: string; perfil: PerfilStr };
  oficina: string;
  temLogo: boolean;
  alertasEstoque: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [claro, setClaro] = useState(false);

  useEffect(() => setAberto(false), [pathname]);
  useEffect(() => {
    setClaro(document.documentElement.classList.contains("light"));
  }, []);

  function alternarTema() {
    const proximo = !claro;
    setClaro(proximo);
    document.documentElement.classList.toggle("light", proximo);
    try {
      localStorage.setItem("gs_tema", proximo ? "light" : "dark");
    } catch {
      /* ignore */
    }
  }

  const itens = ITENS.filter((i) => i.perfis.includes(usuario.perfil));
  const ativo = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {itens.map((i) => {
        const Icone = i.icone;
        return (
          <Link
            key={i.rotulo}
            href={i.href}
            prefetch={false}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              ativo(i.href) ? "bg-orange-500/15 font-medium text-orange-400" : "text-neutral-300 hover:bg-neutral-800 hover:text-white"
            }`}
          >
            <Icone size={18} />
            <span className="flex-1">{i.rotulo}</span>
            {i.href === "/estoque" && alertasEstoque > 0 && (
              <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white" title="Itens abaixo do mínimo">
                {alertasEstoque}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const marca = (
    <Link href="/" className="flex items-center gap-2.5 px-4 py-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={temLogo ? "/api/logo" : "/logo-guara.jpg"}
        alt={oficina}
        className="h-10 w-10 rounded-lg border border-orange-500/30 object-cover"
      />
      <div className="min-w-0">
        <div className="truncate text-sm font-bold">{oficina}</div>
        <div className="text-[10px] tracking-wider text-orange-500 uppercase">Guará Six</div>
      </div>
    </Link>
  );

  const rodape = (
    <div className="border-t border-neutral-800 p-3">
      <div className="px-2 pb-2">
        <div className="truncate text-sm font-medium">{usuario.nome}</div>
        <div className="text-xs text-neutral-500">{NOMES_PERFIL[usuario.perfil]}</div>
      </div>
      <div className="flex items-center gap-1">
        <form action="/api/auth/logout" method="post" className="flex-1">
          <button className="btn btn-fantasma w-full justify-start" type="submit">
            <LogOut size={16} /> Sair
          </button>
        </form>
        <button
          type="button"
          onClick={alternarTema}
          className="btn btn-fantasma px-2.5"
          title={claro ? "Tema escuro" : "Tema claro"}
          aria-label={claro ? "Ativar tema escuro" : "Ativar tema claro"}
        >
          {claro ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Barra lateral (desktop) */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-neutral-800 bg-neutral-950 lg:flex">
        {marca}
        {nav}
        {rodape}
      </aside>

      {/* Gaveta (celular) */}
      {aberto && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setAberto(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-neutral-800 bg-neutral-950">
            <div className="flex items-center justify-between pr-3">
              {marca}
              <button onClick={() => setAberto(false)} className="btn btn-fantasma" aria-label="Fechar menu">
                <X size={20} />
              </button>
            </div>
            {nav}
            {rodape}
          </aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-20 flex items-center gap-2 border-b border-neutral-800 bg-neutral-950/90 px-3 py-2.5 backdrop-blur sm:px-6">
        <button className="btn btn-fantasma px-2 lg:hidden" onClick={() => setAberto(true)} aria-label="Abrir menu">
          <Menu size={22} />
        </button>
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (busca.trim()) router.push(`/busca?q=${encodeURIComponent(busca.trim())}`);
          }}
        >
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-500" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="input pl-9"
            placeholder="Buscar placa, cliente ou nº da OS..."
            aria-label="Busca rápida"
          />
        </form>
      </header>

      <main className="mx-auto max-w-7xl p-3 sm:p-6">{children}</main>
    </div>
  );
}
