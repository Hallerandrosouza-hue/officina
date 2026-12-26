"use client";

import { useState } from "react";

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
      {erro && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{erro}</div>}
      <label className="block">
        <span className="rotulo">E-mail</span>
        <input name="email" type="email" required autoComplete="username" className="input" placeholder="voce@oficina.com.br" />
      </label>
      <label className="block">
        <span className="rotulo">Senha</span>
        <input name="senha" type="password" required autoComplete="current-password" className="input" placeholder="••••••••" />
      </label>
      <button type="submit" className="btn btn-primario w-full" disabled={carregando}>
        {carregando ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
