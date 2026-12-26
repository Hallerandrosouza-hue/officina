import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig, urlBase } from "@/lib/config";
import { FLUXO_OS, statusPermitidos } from "@/lib/servicos/os";
import { Alerta, Badge, BadgeStatusOS, Cabecalho, Campo } from "@/components/ui";
import { BotaoAcao, BotaoCopiar, BotaoEnviar, BotaoExcluir, Expansivel, FormAcao } from "@/components/form";
import {
  COMBUSTIVEL,
  formatMoeda,
  formatNumero,
  formatPlaca,
  formatTelefone,
  moedaParaInput,
  ROTULO_FORMA,
  ROTULO_STATUS_OS,
  ROTULO_STATUS_PAGAMENTO,
} from "@/lib/formato";
import { formatData, formatDataHora, paraInputDataHora, ymd } from "@/lib/datas";
import { linkWhatsApp, msgAcompanhamento, msgOrcamento } from "@/lib/whatsapp";
import {
  adicionarNotaOS,
  definirMecanico,
  excluirFotoOS,
  excluirItemOS,
  mudarStatusOS,
  salvarDadosOS,
} from "../actions";
import { FormAdicionarItem, FormEntregarOS, FormUploadFoto } from "./componentes-os";

export default async function DetalheOS({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario();
  const { id } = await params;

  const os = await prisma.ordemServico.findUnique({
    where: { id },
    include: {
      cliente: true,
      veiculo: true,
      mecanico: { select: { id: true, nome: true } },
      itens: { orderBy: { createdAt: "asc" } },
      historico: { include: { usuario: { select: { nome: true } } }, orderBy: { createdAt: "desc" } },
      notas: { include: { usuario: { select: { nome: true } } }, orderBy: { createdAt: "desc" } },
      fotos: { select: { id: true, tipo: true, legenda: true, usuarioId: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      pagamentos: { orderBy: { parcela: "asc" } },
    },
  });
  if (!os) notFound();
  if (u.perfil === "MECANICO" && os.mecanicoId !== u.id) notFound();

  const ehMec = u.perfil === "MECANICO";
  const finalizada = os.status === "ENTREGUE" || os.status === "CANCELADO";
  const permitidos = statusPermitidos(os.status, u.perfil);

  const [cfg, base, servicos, pecas, mecanicos] = await Promise.all([
    obterConfig(),
    urlBase(),
    ehMec ? Promise.resolve([]) : prisma.servico.findMany({ where: { ativo: true }, orderBy: { nome: "asc" } }),
    ehMec ? Promise.resolve([]) : prisma.peca.findMany({ where: { ativo: true }, orderBy: { nome: "asc" } }),
    ehMec ? Promise.resolve([]) : prisma.usuario.findMany({ where: { perfil: "MECANICO", ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
  ]);

  const linkPublico = `${base}/acompanhar/${os.tokenPublico}`;
  const linkWppOrcamento = linkWhatsApp(
    os.cliente.whatsapp,
    msgOrcamento({
      oficina: cfg.nomeOficina,
      cliente: os.cliente.nome,
      numero: os.numero,
      veiculo: `${os.veiculo.marca} ${os.veiculo.modelo}`,
      placa: os.veiculo.placa,
      itens: os.itens,
      desconto: os.desconto,
      total: os.total,
      link: linkPublico,
    }),
  );
  const linkWppStatus = linkWhatsApp(
    os.cliente.whatsapp,
    msgAcompanhamento({
      oficina: cfg.nomeOficina,
      cliente: os.cliente.nome,
      numero: os.numero,
      status: ROTULO_STATUS_OS[os.status],
      link: linkPublico,
    }),
  );

  const passoAtual = FLUXO_OS.indexOf(os.status);

  return (
    <div className="space-y-5">
      <Cabecalho
        titulo={`OS #${os.numero} · ${formatPlaca(os.veiculo.placa)}`}
        subtitulo={
          <>
            {os.veiculo.marca} {os.veiculo.modelo} {os.veiculo.ano ?? ""} ·{" "}
            {ehMec ? (
              <span>{os.cliente.nome}</span>
            ) : (
              <Link href={`/clientes/${os.cliente.id}`} className="link">
                {os.cliente.nome}
              </Link>
            )}{" "}
            · Entrada {formatDataHora(os.entradaEm)}
          </>
        }
        acoes={
          <>
            <BadgeStatusOS status={os.status} />
            <Link href={`/imprimir/${os.id}`} target="_blank" className="btn btn-secundario btn-sm">
              🖨️ Imprimir OS
            </Link>
            {os.status === "ENTREGUE" && (
              <Link href={`/imprimir/${os.id}?tipo=recibo`} target="_blank" className="btn btn-secundario btn-sm">
                🧾 Recibo PDF
              </Link>
            )}
          </>
        }
      />

      {/* Linha do tempo das etapas */}
      {os.status !== "CANCELADO" && (
        <div className="card overflow-x-auto">
          <div className="flex min-w-[540px] items-center justify-between gap-2">
            {FLUXO_OS.map((st, idx) => {
              const concluido = passoAtual >= idx;
              const ativo = passoAtual === idx;
              return (
                <div key={st} className="flex flex-1 flex-col items-center text-center">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      ativo
                        ? "bg-orange-500 text-black ring-4 ring-orange-500/20"
                        : concluido
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-neutral-800 text-neutral-500"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <span className={`mt-1 text-[11px] ${ativo ? "font-semibold text-orange-400" : concluido ? "text-neutral-300" : "text-neutral-500"}`}>
                    {ROTULO_STATUS_OS[st]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ações de etapa e WhatsApp */}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-neutral-400 uppercase">Mudar etapa:</span>
            {permitidos.length === 0 ? (
              <span className="text-xs text-neutral-500">
                {ehMec && os.status === "AGUARDANDO_APROVACAO"
                  ? "Aguardando aprovação do orçamento para iniciar."
                  : "Nenhuma alteração de etapa disponível."}
              </span>
            ) : (
              permitidos.map((st) => (
                <BotaoAcao
                  key={st}
                  acao={mudarStatusOS.bind(null, os.id, st, undefined)}
                  className={st === "CANCELADO" ? "btn btn-perigo btn-sm" : "btn btn-secundario btn-sm"}
                  confirmar={st === "CANCELADO" ? "Deseja cancelar esta ordem de serviço?" : undefined}
                  textoConfirmar="Sim, cancelar OS"
                >
                  → {ROTULO_STATUS_OS[st]}
                </BotaoAcao>
              ))
            )}
          </div>

          {!ehMec && (
            <div className="flex flex-wrap items-center gap-2">
              <a href={linkWppOrcamento} target="_blank" rel="noreferrer" className="btn btn-whats btn-sm">
                Enviar orçamento no WhatsApp
              </a>
              <a href={linkWppStatus} target="_blank" rel="noreferrer" className="btn btn-secundario btn-sm">
                Status no WhatsApp
              </a>
              <BotaoCopiar texto={linkPublico} rotulo="Copiar link do cliente" />
              <Link href={`/acompanhar/${os.tokenPublico}`} target="_blank" className="btn btn-fantasma btn-sm">
                Ver link público ↗
              </Link>
            </div>
          )}
        </div>

        {os.orcamentoAprovadoEm && (
          <Alerta tipo="ok">
            Orçamento aprovado em {formatDataHora(os.orcamentoAprovadoEm)} ({os.orcamentoAprovadoPor}).
          </Alerta>
        )}

        {!ehMec && !finalizada && os.status !== "AGUARDANDO_APROVACAO" && (
          <div className="pt-1">
            <FormEntregarOS osId={os.id} total={os.total} hoje={ymd()} kmAtual={os.kmEntrada ?? os.veiculo.km} />
          </div>
        )}
      </div>

      {/* Resumo + Mecânico */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-2 lg:col-span-2">
          <h2 className="font-semibold">Dados e checklist de entrada</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-neutral-500">Km de entrada</dt>
              <dd>{os.kmEntrada ? `${formatNumero(os.kmEntrada)} km` : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Combustível</dt>
              <dd>{os.combustivel || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Previsão de entrega</dt>
              <dd>{formatDataHora(os.previsaoEntrega)}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-neutral-500">Relato do cliente</dt>
              <dd className="whitespace-pre-wrap">{os.relatoCliente || "—"}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-neutral-500">Avarias existentes</dt>
              <dd className="whitespace-pre-wrap">{os.avarias || "Nenhuma registrada"}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-neutral-500">Itens deixados no veículo</dt>
              <dd className="whitespace-pre-wrap">{os.itensDeixados || "Nenhum registrado"}</dd>
            </div>
            {os.observacoes && (
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-xs text-neutral-500">Observações internas</dt>
                <dd className="whitespace-pre-wrap">{os.observacoes}</dd>
              </div>
            )}
          </dl>

          {!ehMec && !finalizada && (
            <div className="pt-2">
              <Expansivel rotulo="Editar checklist / desconto" classeBotao="btn btn-secundario btn-sm">
                <FormAcao action={salvarDadosOS} className="grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="osId" value={os.id} />
                  <Campo rotulo="Previsão de entrega">
                    <input
                      name="previsaoEntrega"
                      type="datetime-local"
                      defaultValue={os.previsaoEntrega ? paraInputDataHora(os.previsaoEntrega) : ""}
                      className="input"
                    />
                  </Campo>
                  <Campo rotulo="Desconto geral (R$)">
                    <input name="desconto" inputMode="decimal" defaultValue={moedaParaInput(os.desconto)} className="input" />
                  </Campo>
                  <Campo rotulo="Km de entrada">
                    <input name="kmEntrada" inputMode="numeric" defaultValue={os.kmEntrada ?? ""} className="input" />
                  </Campo>
                  <Campo rotulo="Combustível">
                    <select name="combustivel" defaultValue={os.combustivel ?? ""} className="input">
                      <option value="">Não informado</option>
                      {COMBUSTIVEL.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Relato do cliente" className="sm:col-span-2">
                    <textarea name="relatoCliente" rows={2} defaultValue={os.relatoCliente ?? ""} className="input" />
                  </Campo>
                  <Campo rotulo="Avarias existentes">
                    <textarea name="avarias" rows={2} defaultValue={os.avarias ?? ""} className="input" />
                  </Campo>
                  <Campo rotulo="Itens deixados">
                    <textarea name="itensDeixados" rows={2} defaultValue={os.itensDeixados ?? ""} className="input" />
                  </Campo>
                  <Campo rotulo="Observações internas" className="sm:col-span-2">
                    <textarea name="observacoes" rows={2} defaultValue={os.observacoes ?? ""} className="input" />
                  </Campo>
                  <div className="sm:col-span-2">
                    <BotaoEnviar className="btn btn-primario btn-sm">Salvar dados</BotaoEnviar>
                  </div>
                </FormAcao>
              </Expansivel>
            </div>
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="font-semibold">Responsável e cliente</h2>
          <div className="text-sm">
            <div className="text-xs text-neutral-500">Cliente</div>
            <div className="font-medium">{os.cliente.nome}</div>
            {!ehMec && <div className="text-xs text-neutral-400">{formatTelefone(os.cliente.whatsapp)}</div>}
          </div>
          <div className="text-sm">
            <div className="text-xs text-neutral-500">Mecânico responsável</div>
            {ehMec ? (
              <div className="font-medium">{os.mecanico?.nome ?? "—"}</div>
            ) : (
              <FormAcao action={definirMecanico} className="mt-1 flex gap-2">
                <input type="hidden" name="osId" value={os.id} />
                <select name="mecanicoId" defaultValue={os.mecanicoId ?? ""} className="input">
                  <option value="">Sem mecânico</option>
                  {mecanicos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
                </select>
                <BotaoEnviar className="btn btn-secundario btn-sm" pendente="...">
                  Salvar
                </BotaoEnviar>
              </FormAcao>
            )}
          </div>
          {!ehMec && (
            <div className="border-t border-neutral-800 pt-3">
              <div className="flex justify-between text-xs text-neutral-400">
                <span>Subtotal</span>
                <span>{formatMoeda(os.subtotal)}</span>
              </div>
              {os.desconto > 0 && (
                <div className="flex justify-between text-xs text-emerald-400">
                  <span>Desconto</span>
                  <span>-{formatMoeda(os.desconto)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between text-lg font-bold text-orange-400">
                <span>Total</span>
                <span>{formatMoeda(os.total)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Itens da OS */}
      <section className="card space-y-4">
        <h2 className="font-semibold">Serviços e peças</h2>
        {os.itens.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum serviço ou peça adicionado ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Descrição</th>
                  <th className="text-right">Qtd</th>
                  {!ehMec && <th className="text-right">Unit.</th>}
                  {!ehMec && <th className="text-right">Desc.</th>}
                  {!ehMec && <th className="text-right">Total</th>}
                  {!ehMec && !finalizada && <th />}
                </tr>
              </thead>
              <tbody>
                {os.itens.map((it) => (
                  <tr key={it.id}>
                    <td>
                      <Badge cor={it.tipo === "PECA" ? "bg-sky-500/15 text-sky-300 border-sky-500/30" : "bg-orange-500/15 text-orange-300 border-orange-500/30"}>
                        {it.tipo === "PECA" ? "Peça" : "Serviço"}
                      </Badge>
                    </td>
                    <td>{it.descricao}</td>
                    <td className="text-right">{formatNumero(it.quantidade)}</td>
                    {!ehMec && <td className="text-right">{formatMoeda(it.precoUnitario)}</td>}
                    {!ehMec && <td className="text-right text-neutral-400">{it.desconto ? formatMoeda(it.desconto) : "—"}</td>}
                    {!ehMec && <td className="text-right font-medium">{formatMoeda(it.total)}</td>}
                    {!ehMec && !finalizada && (
                      <td className="text-right">
                        <BotaoExcluir acao={excluirItemOS.bind(null, it.id)} mensagem={`Remover “${it.descricao}” desta OS?`} rotulo="Remover" />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!ehMec && !finalizada && (
          <div className="border-t border-neutral-800 pt-4">
            <FormAdicionarItem osId={os.id} servicos={servicos} pecas={pecas} />
          </div>
        )}
      </section>

      {/* Pagamentos gerados (quando entregue) */}
      {!ehMec && os.pagamentos.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Pagamentos gerados</h2>
          <ul className="divide-y divide-neutral-800 text-sm">
            {os.pagamentos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {p.descricao} · {p.formaPagamento ? ROTULO_FORMA[p.formaPagamento] : "—"} · venc. {formatData(p.vencimento)}
                </span>
                <span className="flex items-center gap-2">
                  <b>{formatMoeda(p.valor)}</b>
                  <Badge cor={p.status === "PAGO" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-yellow-500/15 text-yellow-300 border-yellow-500/30"}>
                    {ROTULO_STATUS_PAGAMENTO[p.status]}
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Fotos */}
      <section className="card space-y-4">
        <h2 className="font-semibold">Fotos ({os.fotos.length})</h2>
        {os.fotos.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {os.fotos.map((f) => (
              <div key={f.id} className="overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950">
                <a href={`/api/fotos/${f.id}`} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/fotos/${f.id}`} alt={f.legenda ?? "Foto da OS"} className="h-36 w-full object-cover" />
                </a>
                <div className="flex items-center justify-between gap-2 p-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate text-neutral-300">{f.legenda || (f.tipo === "ENTRADA" ? "Entrada" : "Serviço")}</div>
                    <div className="text-[10px] text-neutral-500">{formatDataHora(f.createdAt)}</div>
                  </div>
                  {(!ehMec || f.usuarioId === u.id) && (
                    <BotaoExcluir acao={excluirFotoOS.bind(null, f.id)} mensagem="Excluir esta foto?" rotulo="✕" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <FormUploadFoto osId={os.id} tipoPadrao={ehMec ? "SERVICO" : "ENTRADA"} />
      </section>

      {/* Observações da equipe + Histórico de status */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold">Diário / observações</h2>
          <FormAcao action={adicionarNotaOS} limparAoSalvar className="flex gap-2">
            <input type="hidden" name="osId" value={os.id} />
            <input name="texto" required maxLength={1000} className="input" placeholder="Anotar diagnóstico, peça necessária, recado..." />
            <BotaoEnviar className="btn btn-secundario btn-sm" pendente="...">
              Enviar
            </BotaoEnviar>
          </FormAcao>
          {os.notas.length === 0 ? (
            <p className="text-xs text-neutral-500">Nenhuma observação registrada.</p>
          ) : (
            <ul className="divide-y divide-neutral-800 text-sm">
              {os.notas.map((n) => (
                <li key={n.id} className="py-2">
                  <div className="text-xs text-neutral-500">
                    {n.usuario?.nome ?? "Sistema"} · {formatDataHora(n.createdAt)}
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap text-neutral-200">{n.texto}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 font-semibold">Histórico de etapas</h2>
          <ul className="divide-y divide-neutral-800 text-sm">
            {os.historico.map((h) => (
              <li key={h.id} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <BadgeStatusOS status={h.statusNovo} />
                  <span className="text-xs text-neutral-500">{formatDataHora(h.createdAt)}</span>
                </div>
                <div className="mt-1 text-xs text-neutral-400">
                  Por: {h.origem === "CLIENTE" ? "Cliente (link público)" : h.usuario?.nome ?? "Sistema"}
                  {h.observacao ? ` — ${h.observacao}` : ""}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
