import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Abas, Badge, Cabecalho, Campo, CardNumero, EstadoVazio } from "@/components/ui";
import { BotaoAcao, BotaoEnviar, BotaoExcluir, Expansivel, FormAcao } from "@/components/form";
import { formatMoeda, ROTULO_FORMA, ROTULO_STATUS_PAGAMENTO } from "@/lib/formato";
import { deBR, fimDia, formatData, inicioDia, inicioMes, mesAno, somarMeses, ymd, ymdValido } from "@/lib/datas";
import { criarContaPagar, darBaixaRecebimento, excluirContaPagar, pagarConta } from "./actions";

export const metadata = { title: "Financeiro" };

export default async function Financeiro({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; mes?: string; de?: string; ate?: string }>;
}) {
  await exigirUsuario(["ADMIN"]);
  const sp = await searchParams;
  const aba = sp.aba === "pagar" || sp.aba === "fluxo" || sp.aba === "relatorio" ? sp.aba : "receber";
  const hoje = ymd();
  const mesStr = sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? `${sp.mes}-01` : inicioMes(hoje);
  const mesIni = inicioDia(mesStr);
  const mesFim = deBR(somarMeses(mesStr, 1));

  const de = ymdValido(sp.de) ? sp.de : inicioMes(hoje);
  const ate = ymdValido(sp.ate) ? sp.ate : hoje;

  const [aReceber, aPagar, entradasMes, saidasMes, itensPeriodo] = await Promise.all([
    prisma.pagamento.findMany({
      include: { os: { select: { id: true, numero: true, cliente: { select: { nome: true } } } } },
      orderBy: [{ status: "asc" }, { vencimento: "asc" }],
      take: 120,
    }),
    prisma.contaPagar.findMany({
      orderBy: [{ status: "asc" }, { vencimento: "asc" }],
      take: 120,
    }),
    prisma.pagamento.findMany({
      where: { status: "PAGO", pagoEm: { gte: mesIni, lt: mesFim } },
      include: { os: { select: { numero: true } } },
      orderBy: { pagoEm: "desc" },
    }),
    prisma.contaPagar.findMany({
      where: { status: "PAGO", pagoEm: { gte: mesIni, lt: mesFim } },
      orderBy: { pagoEm: "desc" },
    }),
    aba === "relatorio"
      ? prisma.itemOS.findMany({
          where: { os: { status: "ENTREGUE", entregueEm: { gte: inicioDia(de), lt: fimDia(ate) } } },
          select: { tipo: true, descricao: true, total: true, quantidade: true },
        })
      : Promise.resolve([]),
  ]);

  const totalEntradas = entradasMes.reduce((s, x) => s + x.valor, 0);
  const totalSaidas = saidasMes.reduce((s, x) => s + x.valor, 0);
  const saldoMes = totalEntradas - totalSaidas;
  const pendenteReceber = aReceber.filter((p) => p.status === "PENDENTE").reduce((s, x) => s + x.valor, 0);
  const pendentePagar = aPagar.filter((p) => p.status === "PENDENTE").reduce((s, x) => s + x.valor, 0);

  // Agrupamento do relatório por serviço/peça
  const porDescricao = new Map<string, { tipo: string; qtd: number; total: number }>();
  for (const it of itensPeriodo) {
    const k = `${it.tipo}|${it.descricao}`;
    const cur = porDescricao.get(k) ?? { tipo: it.tipo, qtd: 0, total: 0 };
    cur.qtd += it.quantidade;
    cur.total += it.total;
    porDescricao.set(k, cur);
  }
  const ranking = [...porDescricao.entries()]
    .map(([k, v]) => ({ nome: k.split("|")[1], ...v }))
    .sort((a, b) => b.total - a.total);
  const totalPeriodo = ranking.reduce((s, x) => s + x.total, 0);

  const mesAnt = somarMeses(mesStr, -1).slice(0, 7);
  const mesProx = somarMeses(mesStr, 1).slice(0, 7);

  return (
    <div className="space-y-4">
      <Cabecalho
        titulo="Financeiro"
        subtitulo={`Fluxo de ${mesAno(deBR(mesStr, "12:00"))} (acesso exclusivo Admin)`}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <CardNumero rotulo="Recebido no mês" valor={formatMoeda(totalEntradas)} />
        <CardNumero rotulo="Pago no mês" valor={formatMoeda(totalSaidas)} />
        <CardNumero rotulo="Saldo do mês" valor={formatMoeda(saldoMes)} destaque />
        <CardNumero rotulo="A receber (pendente)" valor={formatMoeda(pendenteReceber)} />
      </div>

      <Abas
        atual={aba}
        abas={[
          { id: "receber", rotulo: `Contas a receber`, href: "/financeiro" },
          { id: "pagar", rotulo: `Contas a pagar (${formatMoeda(pendentePagar)})`, href: "/financeiro?aba=pagar" },
          { id: "fluxo", rotulo: "Fluxo de caixa", href: `/financeiro?aba=fluxo&mes=${mesStr.slice(0, 7)}` },
          { id: "relatorio", rotulo: "Relatório por serviço", href: `/financeiro?aba=relatorio&de=${de}&ate=${ate}` },
        ]}
      />

      {aba === "receber" && (
        <div className="card overflow-x-auto p-0">
          {aReceber.length === 0 ? (
            <div className="p-6">
              <EstadoVazio icone="💰" titulo="Nenhuma conta a receber" texto="As contas a receber são geradas automaticamente ao entregar uma OS." />
            </div>
          ) : (
            <table className="tabela">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Cliente</th>
                  <th>Forma</th>
                  <th>Vencimento</th>
                  <th>Status</th>
                  <th className="text-right">Valor</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {aReceber.map((p) => {
                  const vencido = p.status === "PENDENTE" && ymd(p.vencimento) < hoje;
                  return (
                    <tr key={p.id}>
                      <td>
                        {p.os ? (
                          <Link href={`/os/${p.os.id}`} className="link font-medium">
                            {p.descricao}
                          </Link>
                        ) : (
                          p.descricao
                        )}
                      </td>
                      <td className="text-neutral-300">{p.os?.cliente.nome ?? "—"}</td>
                      <td className="text-xs text-neutral-400">{p.formaPagamento ? ROTULO_FORMA[p.formaPagamento] : "—"}</td>
                      <td className={`text-xs ${vencido ? "font-semibold text-red-400" : "text-neutral-400"}`}>
                        {formatData(p.vencimento)} {vencido ? "(vencida)" : ""}
                      </td>
                      <td>
                        <Badge
                          cor={
                            p.status === "PAGO"
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-yellow-500/15 text-yellow-300 border-yellow-500/30"
                          }
                        >
                          {ROTULO_STATUS_PAGAMENTO[p.status]}
                        </Badge>
                      </td>
                      <td className="text-right font-medium">{formatMoeda(p.valor)}</td>
                      <td className="text-right">
                        {p.status === "PENDENTE" && (
                          <BotaoAcao acao={darBaixaRecebimento.bind(null, p.id)} className="btn btn-primario btn-sm">
                            Marcar pago
                          </BotaoAcao>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {aba === "pagar" && (
        <div className="space-y-4">
          <Expansivel rotulo="+ Nova conta a pagar">
            <h2 className="mb-3 font-semibold">Lançar conta a pagar</h2>
            <FormAcao action={criarContaPagar} limparAoSalvar className="grid gap-3 sm:grid-cols-3">
              <Campo rotulo="Fornecedor *">
                <input name="fornecedor" required className="input" placeholder="Ex.: Distribuidora Pneus Sul" />
              </Campo>
              <Campo rotulo="Descrição">
                <input name="descricao" className="input" placeholder="Aluguel, energia, compra de peças..." />
              </Campo>
              <Campo rotulo="Categoria">
                <input name="categoria" className="input" placeholder="Peças, Fixo, Impostos..." />
              </Campo>
              <Campo rotulo="Valor (R$) *">
                <input name="valor" required inputMode="decimal" className="input" placeholder="0,00" />
              </Campo>
              <Campo rotulo="Vencimento *">
                <input name="vencimento" type="date" required defaultValue={hoje} className="input" />
              </Campo>
              <Campo rotulo="Forma">
                <select name="formaPagamento" defaultValue="PIX" className="input">
                  {Object.entries(ROTULO_FORMA).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Campo>
              <label className="flex items-center gap-2 text-sm sm:col-span-3">
                <input type="checkbox" name="jaPago" value="sim" className="h-4 w-4 accent-orange-500" />
                <span>Já foi paga</span>
              </label>
              <div className="sm:col-span-3">
                <BotaoEnviar>Lançar conta</BotaoEnviar>
              </div>
            </FormAcao>
          </Expansivel>

          <div className="card overflow-x-auto p-0">
            {aPagar.length === 0 ? (
              <div className="p-6">
                <EstadoVazio icone="📄" titulo="Nenhuma conta a pagar lançada" />
              </div>
            ) : (
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Fornecedor</th>
                    <th>Descrição</th>
                    <th>Vencimento</th>
                    <th>Status</th>
                    <th className="text-right">Valor</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {aPagar.map((c) => {
                    const vencido = c.status === "PENDENTE" && ymd(c.vencimento) < hoje;
                    return (
                      <tr key={c.id}>
                        <td className="font-medium">{c.fornecedor}</td>
                        <td className="text-xs text-neutral-400">{[c.categoria, c.descricao].filter(Boolean).join(" · ") || "—"}</td>
                        <td className={`text-xs ${vencido ? "font-semibold text-red-400" : "text-neutral-400"}`}>
                          {formatData(c.vencimento)}
                        </td>
                        <td>
                          <Badge
                            cor={
                              c.status === "PAGO"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : "bg-yellow-500/15 text-yellow-300 border-yellow-500/30"
                            }
                          >
                            {ROTULO_STATUS_PAGAMENTO[c.status]}
                          </Badge>
                        </td>
                        <td className="text-right font-medium">{formatMoeda(c.valor)}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            {c.status === "PENDENTE" && (
                              <BotaoAcao acao={pagarConta.bind(null, c.id)} className="btn btn-primario btn-sm">
                                Pagar
                              </BotaoAcao>
                            )}
                            <BotaoExcluir acao={excluirContaPagar.bind(null, c.id)} mensagem={`Excluir a conta de “${c.fornecedor}”?`} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {aba === "fluxo" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Link href={`/financeiro?aba=fluxo&mes=${mesAnt}`} className="btn btn-secundario btn-sm">
              ← Mês anterior
            </Link>
            <span className="text-sm font-medium capitalize">{mesAno(deBR(mesStr, "12:00"))}</span>
            <Link href={`/financeiro?aba=fluxo&mes=${mesProx}`} className="btn btn-secundario btn-sm">
              Próximo mês →
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card">
              <h2 className="mb-3 font-semibold text-emerald-400">Entradas ({formatMoeda(totalEntradas)})</h2>
              {entradasMes.length === 0 ? (
                <p className="text-sm text-neutral-500">Sem recebimentos neste mês.</p>
              ) : (
                <ul className="divide-y divide-neutral-800 text-sm">
                  {entradasMes.map((e) => (
                    <li key={e.id} className="flex justify-between gap-2 py-2">
                      <span>
                        {e.descricao} <span className="text-xs text-neutral-500">· {formatData(e.pagoEm)}</span>
                      </span>
                      <span className="font-medium text-emerald-400">+{formatMoeda(e.valor)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card">
              <h2 className="mb-3 font-semibold text-red-400">Saídas ({formatMoeda(totalSaidas)})</h2>
              {saidasMes.length === 0 ? (
                <p className="text-sm text-neutral-500">Sem pagamentos neste mês.</p>
              ) : (
                <ul className="divide-y divide-neutral-800 text-sm">
                  {saidasMes.map((s) => (
                    <li key={s.id} className="flex justify-between gap-2 py-2">
                      <span>
                        {s.fornecedor} <span className="text-xs text-neutral-500">· {formatData(s.pagoEm)}</span>
                      </span>
                      <span className="font-medium text-red-400">-{formatMoeda(s.valor)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {aba === "relatorio" && (
        <div className="space-y-4">
          <form className="card flex flex-wrap items-end gap-3">
            <input type="hidden" name="aba" value="relatorio" />
            <Campo rotulo="De">
              <input name="de" type="date" defaultValue={de} className="input" />
            </Campo>
            <Campo rotulo="Até">
              <input name="ate" type="date" defaultValue={ate} className="input" />
            </Campo>
            <button className="btn btn-primario">Filtrar período</button>
            <div className="ml-auto text-right">
              <div className="text-xs text-neutral-400">Faturamento no período</div>
              <div className="text-xl font-bold text-orange-400">{formatMoeda(totalPeriodo)}</div>
            </div>
          </form>

          <div className="card overflow-x-auto p-0">
            {ranking.length === 0 ? (
              <div className="p-6">
                <EstadoVazio icone="📊" titulo="Nenhuma OS entregue neste período" />
              </div>
            ) : (
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Serviço / Peça</th>
                    <th className="text-right">Qtd</th>
                    <th className="text-right">Faturado</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((r) => (
                    <tr key={`${r.tipo}-${r.nome}`}>
                      <td>
                        <Badge cor={r.tipo === "PECA" ? "bg-sky-500/15 text-sky-300 border-sky-500/30" : "bg-orange-500/15 text-orange-300 border-orange-500/30"}>
                          {r.tipo === "PECA" ? "Peça" : "Serviço"}
                        </Badge>
                      </td>
                      <td className="font-medium">{r.nome}</td>
                      <td className="text-right">{r.qtd}</td>
                      <td className="text-right font-medium">{formatMoeda(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
