"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

export function FormLogin({ destino }: { destino: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    const fd = new FormData(e.currentTarget);
    setCarregando(true);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fd.get("email"), senha: fd.get("senha") }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErro(j.erro ?? "Não foi possível entrar.");
        setCarregando(false);
        return;
      }
      window.location.href = destino;
    } catch {
      setErro("Sem conexão com o servidor. Tente novamente.");
      setCarregando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      {erro && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {erro}
        </div>
      )}

      <label className="block rounded-xl border border-neutral-800 bg-neutral-900/70 px-4 py-2.5 transition focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/25">
        <span className="block text-[10px] font-bold tracking-wider text-orange-400 uppercase">E-mail</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          className="mt-0.5 w-full bg-transparent text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
          placeholder="voce@oficina.com.br"
        />
      </label>

      <label className="block rounded-xl border border-neutral-800 bg-neutral-900/70 px-4 py-2.5 transition focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/25">
        <span className="block text-[10px] font-bold tracking-wider text-orange-400 uppercase">Senha</span>
        <input
          name="senha"
          type="password"
          required
          autoComplete="current-password"
          className="mt-0.5 w-full bg-transparent text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
          placeholder="••••••••"
        />
      </label>

      <button
        type="submit"
        className="btn btn-primario w-full rounded-xl py-3.5 text-sm font-semibold shadow-lg shadow-orange-500/20"
        disabled={carregando}
      >
        {carregando ? (
          "Acessando..."
        ) : (
          <>
            Acessar Sistema <ArrowRight size={16} />
          </>
        )}
      </button>
    </form>
  );
}
