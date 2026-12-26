import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { FLUXO_OS } from "@/lib/servicos/os";
import { Alerta, BadgeStatusOS } from "@/components/ui";
import { BotaoAcao } from "@/components/form";
import { formatMoeda, formatNumero, formatPlaca, ROTULO_STATUS_OS } from "@/lib/formato";
import { formatDataHora } from "@/lib/datas";
import { linkWhatsApp, primeiroNome } from "@/lib/whatsapp";
import { aprovarOrcamentoPublico } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Acompanhamento do veículo" };

export default async function PaginaAcompanhar({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length < 20) notFound();

  const [os, cfg] = await Promise.all([
    prisma.ordemServico.findUnique({
      where: { tokenPublico: token },
      select: {
        numero: true,
        status: true,
        entradaEm: true,
        previsaoEntrega: true,
        entregueEm: true,
        subtotal: true,
        desconto: true,
        total: true,
        orcamentoAprovadoEm: true,
        cliente: { select: { nome: true } },
        veiculo: { select: { placa: true, marca: true, modelo: true, ano: true, cor: true } },
        itens: { select: { id: true, tipo: true, descricao: true, quantidade: true, total: true }, orderBy: { createdAt: "asc" } },
      },
    }),
    obterConfig(),
  ]);

  if (!os) notFound();

  const temLogo = !!(await prisma.configuracao.findUnique({ where: { id: 1 }, select: { logoMime: true } }))?.logoMime;
  const passoAtual = FLUXO_OS.indexOf(os.status);
  const wppOficina = cfg.whatsapp
    ? linkWhatsApp(cfg.whatsapp, `Olá! Estou acompanhando a OS nº ${os.numero} (${formatPlaca(os.veiculo.placa)}).`)
    : null;

  return (
    <main className="min-h-dvh bg-[radial-gradient(ellipse_at_top,rgba(249,115,22,0.12),transparent_55%)] px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={temLogo ? "/api/logo" : "/logo-guara.jpg"}
            alt={cfg.nomeOficina}
            className="h-12 w-12 rounded-xl border border-orange-500/30 object-cover"
          />
          <div>
            <h1 className="text-lg font-bold">{cfg.nomeOficina}</h1>
            <p className="text-xs text-neutral-400">Acompanhamento do serviço</p>
          </div>
        </header>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-neutral-400">Olá, {primeiroNome(os.cliente.nome)}!</div>
              <div className="text-xl font-bold">
                OS #{os.numero} · <span className="font-mono text-orange-400">{formatPlaca(os.veiculo.placa)}</span>
              </div>
              <div className="text-sm text-neutral-300">
                {os.veiculo.marca} {os.veiculo.modelo} {os.veiculo.ano ?? ""} {os.veiculo.cor ? `· ${os.veiculo.cor}` : ""}
              </div>
            </div>
            <BadgeStatusOS status={os.status} />
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-neutral-800 pt-3 text-xs text-neutral-400">
            <div>
              <span className="block text-neutral-500">Entrada</span>
              {formatDataHora(os.entradaEm)}
            </div>
            <div>
              <span className="block text-neutral-500">{os.entregueEm ? "Entregue em" : "Previsão de entrega"}</span>
              {formatDataHora(os.entregueEm ?? os.previsaoEntrega)}
            </div>
          </div>
        </section>

        {/* Progresso */}
        {os.status !== "CANCELADO" && (
          <section className="card">
            <h2 className="mb-3 text-sm font-semibold">Andamento</h2>
            <ol className="space-y-2.5">
              {FLUXO_OS.map((st, idx) => {
                const concluido = passoAtual >= idx;
                const ativo = passoAtual === idx;
                return (
                  <li key={st} className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        ativo
                          ? "bg-orange-500 text-black"
                          : concluido
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-neutral-800 text-neutral-500"
                      }`}
                    >
                      {concluido && !ativo ? "✓" : idx + 1}
                    </span>
                    <span className={`text-sm ${ativo ? "font-semibold text-orange-400" : concluido ? "text-neutral-200" : "text-neutral-500"}`}>
                      {ROTULO_STATUS_OS[st]}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Itens e aprovação */}
        <section className="card space-y-3">
          <h2 className="font-semibold">Serviços e peças</h2>
          {os.itens.length === 0 ? (
            <p className="text-sm text-neutral-500">Orçamento em elaboração pela oficina.</p>
          ) : (
            <>
              <ul className="divide-y divide-neutral-800 text-sm">
                {os.itens.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      {it.descricao}
                      {it.quantidade !== 1 && <span className="ml-1 text-xs text-neutral-500">({formatNumero(it.quantidade)}x)</span>}
                    </span>
                    <span className="font-medium whitespace-nowrap">{formatMoeda(it.total)}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-1 border-t border-neutral-800 pt-3 text-sm">
                {os.desconto > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Desconto</span>
                    <span>-{formatMoeda(os.desconto)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold text-orange-400">
                  <span>Total</span>
                  <span>{formatMoeda(os.total)}</span>
                </div>
              </div>
            </>
          )}

          {os.status === "AGUARDANDO_APROVACAO" && (
            <div className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4">
              <p className="mb-3 text-sm text-neutral-200">
                Tudo certo com o orçamento acima? Clique abaixo para aprovar e autorizar o início do serviço.
              </p>
              <BotaoAcao
                acao={aprovarOrcamentoPublico.bind(null, token)}
                confirmar={`Confirmar a aprovação do orçamento da OS #${os.numero} no valor de ${formatMoeda(os.total)}?`}
                textoConfirmar="Sim, aprovar orçamento"
                className="btn btn-primario w-full"
              >
                ✅ Aprovar orçamento
              </BotaoAcao>
            </div>
          )}

          {os.orcamentoAprovadoEm && (
            <Alerta tipo="ok">Orçamento aprovado em {formatDataHora(os.orcamentoAprovadoEm)}.</Alerta>
          )}
        </section>

        {/* Contato da oficina */}
        <footer className="card flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
          <div>
            <div className="font-semibold text-neutral-200">{cfg.nomeOficina}</div>
            {cfg.endereco && <div>{cfg.endereco}</div>}
            {cfg.horarioFuncionamento && <div>{cfg.horarioFuncionamento}</div>}
          </div>
          {wppOficina && (
            <a href={wppOficina} target="_blank" rel="noreferrer" className="btn btn-whats btn-sm">
              Falar no WhatsApp
            </a>
          )}
        </footer>

        <p className="text-center text-[11px] text-neutral-600">
          Tecnologia <span className="font-semibold text-orange-500">Guará Six</span>
        </p>
      </div>
    </main>
  );
}
