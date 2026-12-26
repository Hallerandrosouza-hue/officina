"use client";

import { useState, useTransition } from "react";
import { BotaoEnviar, FormAcao } from "@/components/form";
import { Campo } from "@/components/ui";
import { formatMoeda, formatNumero, moedaParaInput, ROTULO_FORMA, ROTULO_LEMBRETE } from "@/lib/formato";
import { enviarFotoOS, finalizarEntregaOS, incluirItemOS } from "../actions";

type ServicoOpt = { id: string; nome: string; preco: number };
type PecaOpt = { id: string; nome: string; codigo: string | null; precoVenda: number; quantidade: number; unidade: string };

export function FormAdicionarItem({ osId, servicos, pecas }: { osId: string; servicos: ServicoOpt[]; pecas: PecaOpt[] }) {
  const [tipo, setTipo] = useState<"SERVICO" | "PECA">("SERVICO");
  const [servicoId, setServicoId] = useState("");
  const [pecaId, setPecaId] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");

  function aoLimpar() {
    setServicoId("");
    setPecaId("");
    setDescricao("");
    setPreco("");
  }

  return (
    <FormAcao action={incluirItemOS} limparAoSalvar aoSalvar={aoLimpar} className="space-y-3">
      <input type="hidden" name="osId" value={osId} />
      <input type="hidden" name="tipo" value={tipo} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setTipo("SERVICO");
            aoLimpar();
          }}
          className={`btn btn-sm ${tipo === "SERVICO" ? "btn-primario" : "btn-secundario"}`}
        >
          + Serviço
        </button>
        <button
          type="button"
          onClick={() => {
            setTipo("PECA");
            aoLimpar();
          }}
          className={`btn btn-sm ${tipo === "PECA" ? "btn-primario" : "btn-secundario"}`}
        >
          + Peça / Pneu (estoque)
        </button>
      </div>

      {tipo === "SERVICO" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Tabela de serviços (opcional)">
            <select
              name="servicoId"
              className="input"
              value={servicoId}
              onChange={(e) => {
                const id = e.target.value;
                setServicoId(id);
                const s = servicos.find((x) => x.id === id);
                if (s) {
                  setDescricao(s.nome);
                  setPreco(moedaParaInput(s.preco));
                }
              }}
            >
              <option value="">Serviço avulso...</option>
              {servicos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} ({formatMoeda(s.preco)})
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Descrição *">
            <input
              name="descricao"
              required
              className="input"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Alinhamento 3D"
            />
          </Campo>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Peça do estoque *">
            <select
              name="pecaId"
              required
              className="input"
              value={pecaId}
              onChange={(e) => {
                const id = e.target.value;
                setPecaId(id);
                const p = pecas.find((x) => x.id === id);
                if (p) {
                  setDescricao(p.nome);
                  setPreco(moedaParaInput(p.precoVenda));
                }
              }}
            >
              <option value="">Selecione a peça...</option>
              {pecas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} {p.codigo ? `[${p.codigo}]` : ""} · {formatNumero(p.quantidade)} {p.unidade} · {formatMoeda(p.precoVenda)}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Descrição na OS">
            <input
              name="descricao"
              className="input"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Automático da peça"
            />
          </Campo>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Campo rotulo="Qtd *">
          <input name="quantidade" required inputMode="decimal" defaultValue="1" className="input" />
        </Campo>
        <Campo rotulo="Preço unit. (R$) *">
          <input name="precoUnitario" required inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} className="input" placeholder="0,00" />
        </Campo>
        <Campo rotulo="Desconto (R$)">
          <input name="desconto" inputMode="decimal" defaultValue="0,00" className="input" />
        </Campo>
      </div>

      <BotaoEnviar className="btn btn-primario btn-sm" pendente="Adicionando...">
        Adicionar item
      </BotaoEnviar>
    </FormAcao>
  );
}

/** Comprime a imagem no navegador (máx 1280px JPEG) antes de enviar ao banco. */
async function comprimirImagem(file: File): Promise<File> {
  if (file.size <= 350_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const max = 1280;
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.8));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function FormUploadFoto({ osId, tipoPadrao = "ENTRADA" }: { osId: string; tipoPadrao?: "ENTRADA" | "SERVICO" }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function aoEnviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    setMsg(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const arq = fd.get("foto");
    if (!(arq instanceof File) || arq.size === 0) {
      setErro("Selecione uma imagem.");
      return;
    }
    iniciar(async () => {
      const comprimido = await comprimirImagem(arq);
      fd.set("foto", comprimido);
      const r = await enviarFotoOS(null, fd);
      if (r?.erro) setErro(r.erro);
      else {
        setMsg(r?.msg ?? "Foto enviada.");
        form.reset();
      }
    });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-3">
      <input type="hidden" name="osId" value={osId} />
      {erro && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{erro}</div>}
      {msg && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{msg}</div>}
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo rotulo="Foto (câmera ou galeria) *">
          <input name="foto" type="file" accept="image/*" capture="environment" required className="input text-xs" />
        </Campo>
        <Campo rotulo="Tipo">
          <select name="tipo" defaultValue={tipoPadrao} className="input">
            <option value="ENTRADA">Entrada / Checklist</option>
            <option value="SERVICO">Durante o serviço</option>
          </select>
        </Campo>
        <Campo rotulo="Legenda">
          <input name="legenda" maxLength={150} className="input" placeholder="Ex.: Para-choque dianteiro" />
        </Campo>
      </div>
      <button type="submit" disabled={pendente} className="btn btn-secundario btn-sm">
        {pendente ? "Enviando foto..." : "Anexar foto"}
      </button>
    </form>
  );
}

export function FormEntregarOS({
  osId,
  total,
  hoje,
  kmAtual,
}: {
  osId: string;
  total: number;
  hoje: string;
  kmAtual: number | null;
}) {
  const [aberto, setAberto] = useState(false);

  if (!aberto) {
    return (
      <button type="button" className="btn btn-primario" onClick={() => setAberto(true)}>
        ✅ Entregar veículo ({formatMoeda(total)})
      </button>
    );
  }

  return (
    <div className="card border-orange-500/50 bg-orange-500/5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold text-orange-400">Finalizar e entregar veículo</h3>
        <button type="button" className="text-neutral-400 hover:text-white" onClick={() => setAberto(false)}>
          ✕
        </button>
      </div>
      <p className="mb-3 text-xs text-neutral-400">
        Ao confirmar: o estoque das peças será baixado automaticamente e as contas a receber serão lançadas no Financeiro.
      </p>
      <FormAcao action={finalizarEntregaOS} className="space-y-3" aoSalvar={() => setAberto(false)}>
        <input type="hidden" name="osId" value={osId} />

        <div className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Forma de pagamento *">
            <select name="formaPagamento" required defaultValue="PIX" className="input">
              {Object.entries(ROTULO_FORMA).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Parcelas">
            <input name="parcelas" type="number" min={1} max={24} defaultValue={1} className="input" />
          </Campo>
          <Campo rotulo="1º vencimento">
            <input name="primeiroVencimento" type="date" defaultValue={hoje} className="input" />
          </Campo>
        </div>

        <label className="flex items-center gap-2 text-sm text-neutral-200">
          <input type="checkbox" name="recebidoAgora" value="sim" defaultChecked className="h-4 w-4 accent-orange-500" />
          <span>Primeira parcela (ou à vista) já recebida agora</span>
        </label>

        <div className="border-t border-neutral-800 pt-3">
          <div className="mb-2 text-xs font-medium text-neutral-400">Lembrete de retorno (opcional)</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Tipo">
              <select name="lembreteTipo" defaultValue="REVISAO" className="input">
                {Object.entries(ROTULO_LEMBRETE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Próxima data">
              <input name="lembreteData" type="date" className="input" />
            </Campo>
            <Campo rotulo="Ou próximo km">
              <input
                name="lembreteKm"
                inputMode="numeric"
                className="input"
                placeholder={kmAtual ? `Ex.: ${kmAtual + 10000}` : "Ex.: 60000"}
              />
            </Campo>
          </div>
          <Campo rotulo="Observação do lembrete" className="mt-2">
            <input name="lembreteDescricao" className="input" placeholder="Ex.: Próxima troca de óleo e filtro" />
          </Campo>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secundario" onClick={() => setAberto(false)}>
            Cancelar
          </button>
          <BotaoEnviar pendente="Finalizando...">Confirmar entrega</BotaoEnviar>
        </div>
      </FormAcao>
    </div>
  );
}
