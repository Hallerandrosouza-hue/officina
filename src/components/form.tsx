"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { EstadoAcao } from "@/lib/acao";

type AcaoForm = (prev: EstadoAcao, fd: FormData) => Promise<EstadoAcao>;

/** Formulário ligado a uma Server Action, com mensagens de erro/sucesso em português. */
export function FormAcao({
  action,
  children,
  className = "",
  limparAoSalvar = false,
  aoSalvar,
}: {
  action: AcaoForm;
  children: ReactNode;
  className?: string;
  limparAoSalvar?: boolean;
  aoSalvar?: () => void;
}) {
  const [estado, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok) {
      if (limparAoSalvar) ref.current?.reset();
      aoSalvar?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
  return (
    <form ref={ref} action={formAction} className={className} noValidate={false}>
      {estado?.erro && (
        <div role="alert" className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {estado.erro}
        </div>
      )}
      {estado?.ok && estado.msg && (
        <div role="status" className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          {estado.msg}
        </div>
      )}
      {children}
    </form>
  );
}

export function BotaoEnviar({ children, className = "btn btn-primario", pendente = "Salvando..." }: { children: ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendente : children}
    </button>
  );
}

/** Botão que executa uma ação simples (já com argumentos ligados), com confirmação opcional. */
export function BotaoAcao({
  acao,
  children,
  className = "btn btn-secundario btn-sm",
  confirmar,
  textoConfirmar = "Confirmar",
}: {
  acao: () => Promise<EstadoAcao>;
  children: ReactNode;
  className?: string;
  confirmar?: string;
  textoConfirmar?: string;
}) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);

  const executar = () =>
    iniciar(async () => {
      setErro(null);
      const r = await acao();
      if (r?.erro) setErro(r.erro);
      setAberto(false);
    });

  return (
    <>
      <button type="button" className={className} disabled={pendente} onClick={() => (confirmar ? setAberto(true) : executar())}>
        {pendente ? "Aguarde..." : children}
      </button>
      {erro && (
        <div className="fixed inset-x-0 bottom-4 z-50 mx-auto w-[min(92vw,28rem)] rounded-lg border border-red-500/40 bg-neutral-900 px-4 py-3 text-sm text-red-200 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <span>{erro}</span>
            <button type="button" className="text-neutral-400 hover:text-white" onClick={() => setErro(null)} aria-label="Fechar">
              ✕
            </button>
          </div>
        </div>
      )}
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center" onClick={() => setAberto(false)}>
          <div className="w-full max-w-sm rounded-xl border border-neutral-700 bg-neutral-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-semibold">Tem certeza?</p>
            <p className="mt-2 text-sm text-neutral-400">{confirmar}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-secundario" onClick={() => setAberto(false)} disabled={pendente}>
                Cancelar
              </button>
              <button type="button" className="btn btn-perigo" onClick={executar} disabled={pendente}>
                {pendente ? "Aguarde..." : textoConfirmar}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function BotaoExcluir({ acao, mensagem, rotulo = "Excluir" }: { acao: () => Promise<EstadoAcao>; mensagem: string; rotulo?: string }) {
  return (
    <BotaoAcao acao={acao} confirmar={mensagem} textoConfirmar="Sim, excluir" className="btn btn-perigo btn-sm">
      {rotulo}
    </BotaoAcao>
  );
}

/** Painel expansível (ex.: "Novo item") sem precisar de outra página. */
export function Expansivel({ rotulo, children, classeBotao = "btn btn-primario", aberto: inicial = false }: { rotulo: ReactNode; children: ReactNode; classeBotao?: string; aberto?: boolean }) {
  const [aberto, setAberto] = useState(inicial);
  return (
    <div>
      {!aberto ? (
        <button type="button" className={classeBotao} onClick={() => setAberto(true)}>
          {rotulo}
        </button>
      ) : (
        <div className="card relative">
          <button type="button" className="absolute top-3 right-3 text-neutral-500 hover:text-white" onClick={() => setAberto(false)} aria-label="Fechar">
            ✕
          </button>
          {children}
        </div>
      )}
    </div>
  );
}

export function BotaoImprimir({ rotulo = "Imprimir / Salvar PDF" }: { rotulo?: string }) {
  return (
    <button type="button" className="btn btn-primario no-print" onClick={() => window.print()}>
      {rotulo}
    </button>
  );
}

export function BotaoCopiar({ texto, rotulo = "Copiar" }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secundario btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        } catch {
          window.prompt("Copie o texto:", texto);
        }
      }}
    >
      {ok ? "Copiado!" : rotulo}
    </button>
  );
}
