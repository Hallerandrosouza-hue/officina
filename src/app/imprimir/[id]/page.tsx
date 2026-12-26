import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { BotaoImprimir } from "@/components/form";
import { formatDocumento, formatMoeda, formatNumero, formatPlaca, formatTelefone, ROTULO_FORMA, ROTULO_STATUS_OS } from "@/lib/formato";
import { formatData, formatDataHora } from "@/lib/datas";

export const dynamic = "force-dynamic";

export default async function ImprimirOS({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tipo?: string }>;
}) {
  const u = await exigirUsuario();
  const { id } = await params;
  const { tipo } = await searchParams;
  const ehRecibo = tipo === "recibo";

  const [os, cfg] = await Promise.all([
    prisma.ordemServico.findUnique({
      where: { id },
      include: {
        cliente: true,
        veiculo: true,
        mecanico: { select: { nome: true } },
        itens: { orderBy: { createdAt: "asc" } },
        pagamentos: { orderBy: { parcela: "asc" } },
      },
    }),
    obterConfig(),
  ]);
  if (!os) notFound();
  if (u.perfil === "MECANICO" && os.mecanicoId !== u.id) notFound();
  const temLogo = !!(await prisma.configuracao.findUnique({ where: { id: 1 }, select: { logoMime: true } }))?.logoMime;

  return (
    <div className="min-h-dvh bg-white p-4 text-neutral-900 sm:p-8">
      <div className="no-print mx-auto mb-6 flex max-w-3xl items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 p-3">
        <span className="text-sm text-neutral-600">
          Visualização de impressão ({ehRecibo ? "Recibo" : "Ordem de Serviço"}). Use &ldquo;Salvar como PDF&rdquo; no diálogo.
        </span>
        <BotaoImprimir />
      </div>

      <article className="mx-auto max-w-3xl space-y-5 text-sm">
        {/* Cabeçalho da oficina */}
        <header className="flex items-start justify-between gap-4 border-b-2 border-neutral-900 pb-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={temLogo ? "/api/logo" : "/logo-guara.jpg"}
              alt={cfg.nomeOficina}
              className="h-14 w-14 rounded-lg object-cover"
            />
            <div>
              <h1 className="text-xl font-bold">{cfg.nomeOficina}</h1>
              {cfg.cnpj && <div className="text-xs text-neutral-600">CNPJ: {formatDocumento(cfg.cnpj)}</div>}
              {cfg.endereco && <div className="text-xs text-neutral-600">{cfg.endereco}</div>}
              <div className="text-xs text-neutral-600">
                {[cfg.telefone ? formatTelefone(cfg.telefone) : null, cfg.whatsapp ? `WhatsApp: ${formatTelefone(cfg.whatsapp)}` : null, cfg.email]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold tracking-wider text-orange-600 uppercase">
              {ehRecibo ? "Recibo de Serviço" : "Ordem de Serviço"}
            </div>
            <div className="text-2xl font-black">Nº {os.numero}</div>
            <div className="text-xs text-neutral-600">Status: {ROTULO_STATUS_OS[os.status]}</div>
          </div>
        </header>

        {/* Cliente e Veículo */}
        <section className="grid grid-cols-2 gap-4 rounded-lg border border-neutral-300 p-3 text-xs">
          <div>
            <div className="font-bold text-neutral-500 uppercase">Cliente</div>
            <div className="mt-0.5 text-sm font-semibold">{os.cliente.nome}</div>
            <div>WhatsApp: {formatTelefone(os.cliente.whatsapp)}</div>
            {os.cliente.documento && <div>CPF/CNPJ: {formatDocumento(os.cliente.documento)}</div>}
            {os.cliente.endereco && <div>{os.cliente.endereco}</div>}
          </div>
          <div>
            <div className="font-bold text-neutral-500 uppercase">Veículo</div>
            <div className="mt-0.5 font-mono text-sm font-bold">{formatPlaca(os.veiculo.placa)}</div>
            <div>
              {os.veiculo.marca} {os.veiculo.modelo} {os.veiculo.ano ?? ""} {os.veiculo.cor ? `· ${os.veiculo.cor}` : ""}
            </div>
            <div>Km entrada: {os.kmEntrada ? `${formatNumero(os.kmEntrada)} km` : "—"} · Combustível: {os.combustivel || "—"}</div>
            <div>
              Entrada: {formatDataHora(os.entradaEm)}
              {os.entregueEm ? ` · Entrega: ${formatDataHora(os.entregueEm)}` : os.previsaoEntrega ? ` · Prev.: ${formatDataHora(os.previsaoEntrega)}` : ""}
            </div>
          </div>
        </section>

        {/* Checklist (na OS) */}
        {!ehRecibo && (os.relatoCliente || os.avarias || os.itensDeixados) && (
          <section className="rounded-lg border border-neutral-300 p-3 text-xs space-y-1">
            <div className="font-bold text-neutral-500 uppercase">Checklist e relato</div>
            {os.relatoCliente && <div><b>Relato:</b> {os.relatoCliente}</div>}
            {os.avarias && <div><b>Avarias na entrada:</b> {os.avarias}</div>}
            {os.itensDeixados && <div><b>Itens deixados:</b> {os.itensDeixados}</div>}
          </section>
        )}

        {/* Itens */}
        <section>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-neutral-800 text-left">
                <th className="py-1.5">Tipo</th>
                <th className="py-1.5">Descrição</th>
                <th className="py-1.5 text-right">Qtd</th>
                <th className="py-1.5 text-right">Unitário</th>
                <th className="py-1.5 text-right">Desconto</th>
                <th className="py-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {os.itens.map((it) => (
                <tr key={it.id} className="border-b border-neutral-200">
                  <td className="py-1.5">{it.tipo === "PECA" ? "Peça" : "Serviço"}</td>
                  <td className="py-1.5">{it.descricao}</td>
                  <td className="py-1.5 text-right">{formatNumero(it.quantidade)}</td>
                  <td className="py-1.5 text-right">{formatMoeda(it.precoUnitario)}</td>
                  <td className="py-1.5 text-right">{it.desconto ? formatMoeda(it.desconto) : "—"}</td>
                  <td className="py-1.5 text-right font-medium">{formatMoeda(it.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 ml-auto max-w-xs space-y-1 text-right text-sm">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span>{formatMoeda(os.subtotal)}</span>
            </div>
            {os.desconto > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>Desconto</span>
                <span>-{formatMoeda(os.desconto)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-900 pt-1 text-base font-bold">
              <span>Total</span>
              <span>{formatMoeda(os.total)}</span>
            </div>
          </div>
        </section>

        {/* Pagamentos no recibo */}
        {ehRecibo && os.pagamentos.length > 0 && (
          <section className="rounded-lg border border-neutral-300 p-3 text-xs">
            <div className="mb-1 font-bold text-neutral-500 uppercase">Pagamento</div>
            <p className="mb-2">
              Recebemos de <b>{os.cliente.nome}</b> a importância referente à OS nº <b>{os.numero}</b> no valor total de{" "}
              <b>{formatMoeda(os.total)}</b>:
            </p>
            <ul className="space-y-0.5">
              {os.pagamentos.map((p) => (
                <li key={p.id}>
                  • {p.descricao} — {formatMoeda(p.valor)} ({p.formaPagamento ? ROTULO_FORMA[p.formaPagamento] : "—"}) · Venc. {formatData(p.vencimento)} ·{" "}
                  <b>{p.status === "PAGO" ? `Pago em ${formatData(p.pagoEm)}` : "Pendente"}</b>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Assinaturas */}
        <section className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
          <div>
            <div className="border-t border-neutral-500 pt-1">{cfg.nomeOficina}</div>
            {os.mecanico && <div className="text-neutral-500">Responsável técnico: {os.mecanico.nome}</div>}
          </div>
          <div>
            <div className="border-t border-neutral-500 pt-1">{os.cliente.nome}</div>
            <div className="text-neutral-500">Assinatura do cliente</div>
          </div>
        </section>

        {cfg.rodapeDocumentos && (
          <footer className="border-t border-neutral-200 pt-3 text-center text-[11px] text-neutral-500">
            {cfg.rodapeDocumentos}
          </footer>
        )}
      </article>
    </div>
  );
}
