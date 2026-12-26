import Link from "next/link";
import type { ReactNode } from "react";
import { COR_STATUS_OS, ROTULO_STATUS_OS } from "@/lib/formato";

export function Cabecalho({ titulo, subtitulo, acoes }: { titulo: string; subtitulo?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-neutral-400">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function EstadoVazio({ titulo, texto, acao, icone = "🔧" }: { titulo: string; texto?: string; acao?: ReactNode; icone?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-800 px-6 py-10 text-center">
      <div className="mb-2 text-3xl">{icone}</div>
      <p className="font-medium text-neutral-200">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-neutral-500">{texto}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}

export function Campo({ rotulo, children, dica, className = "" }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-neutral-500">{dica}</span>}
    </label>
  );
}

export function BadgeStatusOS({ status }: { status: string }) {
  return <span className={`badge ${COR_STATUS_OS[status] ?? ""}`}>{ROTULO_STATUS_OS[status] ?? status}</span>;
}

export function Badge({ children, cor = "bg-neutral-500/15 text-neutral-300 border-neutral-500/30" }: { children: ReactNode; cor?: string }) {
  return <span className={`badge ${cor}`}>{children}</span>;
}

export function CardNumero({
  rotulo,
  valor,
  href,
  destaque,
  icone,
}: {
  rotulo: string;
  valor: ReactNode;
  href?: string;
  destaque?: boolean;
  icone?: ReactNode;
}) {
  const corpo = (
    <div
      className={`card h-full transition ${href ? "hover:border-orange-500/60" : ""} ${destaque ? "border-orange-500/40 bg-orange-500/5" : ""}`}
    >
      <div className="flex items-center justify-between text-xs font-medium text-neutral-400">
        <span>{rotulo}</span>
        {icone}
      </div>
      <div className={`mt-2 text-2xl font-bold ${destaque ? "text-orange-400" : ""}`}>{valor}</div>
    </div>
  );
  return href ? <Link href={href}>{corpo}</Link> : corpo;
}

export function Abas({ abas, atual }: { abas: { id: string; rotulo: string; href: string }[]; atual: string }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-neutral-800">
      {abas.map((a) => (
        <Link
          key={a.id}
          href={a.href}
          className={`-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap ${
            a.id === atual ? "border-orange-500 text-orange-400" : "border-transparent text-neutral-400 hover:text-neutral-200"
          }`}
        >
          {a.rotulo}
        </Link>
      ))}
    </div>
  );
}

export function Alerta({ tipo = "info", children }: { tipo?: "info" | "erro" | "ok" | "aviso"; children: ReactNode }) {
  const cores = {
    info: "border-sky-500/30 bg-sky-500/10 text-sky-200",
    erro: "border-red-500/30 bg-red-500/10 text-red-200",
    ok: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
    aviso: "border-yellow-500/30 bg-yellow-500/10 text-yellow-200",
  };
  return <div className={`rounded-lg border px-3 py-2 text-sm ${cores[tipo]}`}>{children}</div>;
}
