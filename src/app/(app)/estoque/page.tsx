import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Abas, Alerta, Badge, Cabecalho, Campo, EstadoVazio } from "@/components/ui";
import { BotaoEnviar, BotaoExcluir, Expansivel, FormAcao } from "@/components/form";
import { CATEGORIAS_PECA, formatMoeda, formatNumero, moedaParaInput, ROTULO_MOVIMENTACAO } from "@/lib/formato";
import { formatDataHora } from "@/lib/datas";
import { excluirPeca, lancarMovimentacao, salvarPeca } from "./actions";

export const metadata = { title: "Estoque" };

export default async function Estoque({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; q?: string }>;
}) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const sp = await searchParams;
  const aba = sp.aba === "movimentacoes" ? "movimentacoes" : sp.aba === "baixo" ? "baixo" : "pecas";
  const termo = (sp.q ?? "").trim();

  const [todasPecas, movimentacoes] = await Promise.all([
    prisma.peca.findMany({
      where: {
        ativo: true,
        ...(termo
          ? {
              OR: [
                { nome: { contains: termo, mode: "insensitive" } },
                { codigo: { contains: termo, mode: "insensitive" } },
                { categoria: { contains: termo, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { nome: "asc" },
    }),
    aba === "movimentacoes"
      ? prisma.movimentacaoEstoque.findMany({
          include: {
            peca: { select: { nome: true, unidade: true } },
            usuario: { select: { nome: true } },
            os: { select: { id: true, numero: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 80,
        })
      : Promise.resolve([]),
  ]);

  const abaixoMinimo = todasPecas.filter((p) => p.quantidade <= p.estoqueMinimo);
  const lista = aba === "baixo" ? abaixoMinimo : todasPecas;

  return (
    <div className="space-y-4">
      <Cabecalho
        titulo="Estoque de peças e pneus"
        subtitulo={`${todasPecas.length} item(ns) ativos · ${abaixoMinimo.length} abaixo do mínimo`}
      />

      {abaixoMinimo.length > 0 && aba !== "baixo" && (
        <Alerta tipo="aviso">
          <b>{abaixoMinimo.length}</b> item(ns) com estoque no mínimo ou zerado.{" "}
          <Link href="/estoque?aba=baixo" className="underline">
            Ver itens em alerta
          </Link>
        </Alerta>
      )}

      <Abas
        atual={aba}
        abas={[
          { id: "pecas", rotulo: `Todas (${todasPecas.length})`, href: "/estoque" },
          { id: "baixo", rotulo: `Abaixo do mínimo (${abaixoMinimo.length})`, href: "/estoque?aba=baixo" },
          { id: "movimentacoes", rotulo: "Movimentações", href: "/estoque?aba=movimentacoes" },
        ]}
      />

      {aba !== "movimentacoes" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <form className="flex flex-1 gap-2">
              {aba === "baixo" && <input type="hidden" name="aba" value="baixo" />}
              <input name="q" defaultValue={termo} className="input" placeholder="Buscar por nome, código ou categoria..." />
              <button className="btn btn-secundario">Buscar</button>
            </form>
          </div>

          <div className="flex flex-wrap gap-3">
            <Expansivel rotulo="+ Cadastrar peça / pneu">
              <h2 className="mb-3 font-semibold">Nova peça ou pneu</h2>
              <FormAcao action={salvarPeca} limparAoSalvar className="grid gap-3 sm:grid-cols-3">
                <Campo rotulo="Nome *" className="sm:col-span-2">
                  <input name="nome" required className="input" placeholder="Ex.: Pneu 195/55 R15 Pirelli" />
                </Campo>
                <Campo rotulo="Código / SKU">
                  <input name="codigo" className="input font-mono uppercase" placeholder="PN-1955515" />
                </Campo>
                <Campo rotulo="Categoria *">
                  <select name="categoria" required defaultValue="Pneu" className="input">
                    {CATEGORIAS_PECA.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo rotulo="Marca">
                  <input name="marca" className="input" placeholder="Pirelli, Bosch, Cobreq..." />
                </Campo>
                <Campo rotulo="Unidade *">
                  <input name="unidade" required defaultValue="un" className="input" placeholder="un, L, jogo, par" />
                </Campo>
                <Campo rotulo="Qtd inicial">
                  <input name="quantidade" inputMode="decimal" defaultValue="0" className="input" />
                </Campo>
                <Campo rotulo="Estoque mínimo">
                  <input name="estoqueMinimo" inputMode="decimal" defaultValue="2" className="input" />
                </Campo>
                <Campo rotulo="Custo (R$)">
                  <input name="custo" inputMode="decimal" defaultValue="0,00" className="input" />
                </Campo>
                <Campo rotulo="Preço de venda (R$) *">
                  <input name="precoVenda" required inputMode="decimal" className="input" placeholder="0,00" />
                </Campo>
                <div className="sm:col-span-3">
                  <BotaoEnviar>Cadastrar no estoque</BotaoEnviar>
                </div>
              </FormAcao>
            </Expansivel>

            {todasPecas.length > 0 && (
              <Expansivel rotulo="⇄ Lançar entrada / saída / ajuste" classeBotao="btn btn-secundario">
                <h2 className="mb-3 font-semibold">Movimentar estoque</h2>
                <FormAcao action={lancarMovimentacao} limparAoSalvar className="grid gap-3 sm:grid-cols-4">
                  <Campo rotulo="Peça *" className="sm:col-span-2">
                    <select name="pecaId" required className="input">
                      <option value="">Selecione...</option>
                      {todasPecas.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome} (atual: {formatNumero(p.quantidade)} {p.unidade})
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Tipo *">
                    <select name="tipo" required defaultValue="ENTRADA" className="input">
                      <option value="ENTRADA">Entrada (compra)</option>
                      <option value="SAIDA">Saída manual</option>
                      <option value="AJUSTE">Ajuste (novo saldo exato)</option>
                    </select>
                  </Campo>
                  <Campo rotulo="Quantidade *">
                    <input name="quantidade" required inputMode="decimal" className="input" placeholder="1" />
                  </Campo>
                  <Campo rotulo="Motivo / NF" className="sm:col-span-4">
                    <input name="motivo" className="input" placeholder="Ex.: NF 4521 Distribuidora" />
                  </Campo>
                  <div className="sm:col-span-4">
                    <BotaoEnviar>Registrar movimentação</BotaoEnviar>
                  </div>
                </FormAcao>
              </Expansivel>
            )}
          </div>

          {lista.length === 0 ? (
            <EstadoVazio
              icone="📦"
              titulo={aba === "baixo" ? "Nenhum item abaixo do mínimo" : "Nenhuma peça cadastrada"}
              texto={aba === "baixo" ? "Seu estoque está em dia!" : "Cadastre peças e pneus para controlar a baixa automática nas OS."}
            />
          ) : (
            <div className="card overflow-x-auto p-0">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Peça / Pneu</th>
                    <th>Categoria</th>
                    <th className="text-right">Saldo</th>
                    <th className="text-right">Mín.</th>
                    <th className="text-right">Custo</th>
                    <th className="text-right">Venda</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => {
                    const baixo = p.quantidade <= p.estoqueMinimo;
                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="font-medium">{p.nome}</div>
                          <div className="text-xs text-neutral-500">
                            {[p.codigo, p.marca].filter(Boolean).join(" · ") || "—"}
                          </div>
                        </td>
                        <td className="text-xs text-neutral-400">{p.categoria}</td>
                        <td className="text-right">
                          <Badge cor={baixo ? "bg-red-500/15 text-red-300 border-red-500/40" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"}>
                            {formatNumero(p.quantidade)} {p.unidade}
                          </Badge>
                        </td>
                        <td className="text-right text-xs text-neutral-400">{formatNumero(p.estoqueMinimo)}</td>
                        <td className="text-right text-xs text-neutral-400">{formatMoeda(p.custo)}</td>
                        <td className="text-right font-medium">{formatMoeda(p.precoVenda)}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <Expansivel rotulo="Editar" classeBotao="btn btn-secundario btn-sm">
                              <FormAcao action={salvarPeca} className="grid gap-2 text-left sm:grid-cols-2">
                                <input type="hidden" name="id" value={p.id} />
                                <input type="hidden" name="quantidade" value={String(p.quantidade)} />
                                <Campo rotulo="Nome" className="sm:col-span-2">
                                  <input name="nome" required defaultValue={p.nome} className="input" />
                                </Campo>
                                <Campo rotulo="Código">
                                  <input name="codigo" defaultValue={p.codigo ?? ""} className="input font-mono uppercase" />
                                </Campo>
                                <Campo rotulo="Categoria">
                                  <select name="categoria" defaultValue={p.categoria} className="input">
                                    {CATEGORIAS_PECA.map((c) => (
                                      <option key={c} value={c}>
                                        {c}
                                      </option>
                                    ))}
                                  </select>
                                </Campo>
                                <Campo rotulo="Marca">
                                  <input name="marca" defaultValue={p.marca ?? ""} className="input" />
                                </Campo>
                                <Campo rotulo="Unidade">
                                  <input name="unidade" defaultValue={p.unidade} className="input" />
                                </Campo>
                                <Campo rotulo="Estoque mínimo">
                                  <input name="estoqueMinimo" defaultValue={String(p.estoqueMinimo)} className="input" />
                                </Campo>
                                <Campo rotulo="Custo (R$)">
                                  <input name="custo" defaultValue={moedaParaInput(p.custo)} className="input" />
                                </Campo>
                                <Campo rotulo="Venda (R$)">
                                  <input name="precoVenda" defaultValue={moedaParaInput(p.precoVenda)} className="input" />
                                </Campo>
                                <div className="sm:col-span-2">
                                  <BotaoEnviar className="btn btn-primario btn-sm">Salvar</BotaoEnviar>
                                </div>
                              </FormAcao>
                            </Expansivel>
                            <BotaoExcluir
                              acao={excluirPeca.bind(null, p.id)}
                              mensagem={`Excluir “${p.nome}” do estoque? Se já foi usada em alguma OS, será apenas desativada.`}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {aba === "movimentacoes" && (
        <div className="card overflow-x-auto p-0">
          {movimentacoes.length === 0 ? (
            <div className="p-6">
              <EstadoVazio icone="📋" titulo="Nenhuma movimentação registrada ainda" />
            </div>
          ) : (
            <table className="tabela">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Peça</th>
                  <th>Tipo</th>
                  <th className="text-right">Qtd</th>
                  <th className="text-right">Saldo após</th>
                  <th>Motivo / OS</th>
                  <th>Usuário</th>
                </tr>
              </thead>
              <tbody>
                {movimentacoes.map((m) => (
                  <tr key={m.id}>
                    <td className="text-xs text-neutral-400">{formatDataHora(m.createdAt)}</td>
                    <td className="font-medium">{m.peca.nome}</td>
                    <td>
                      <Badge
                        cor={
                          m.tipo === "ENTRADA"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                            : m.tipo === "SAIDA"
                              ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                              : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                        }
                      >
                        {ROTULO_MOVIMENTACAO[m.tipo]}
                      </Badge>
                    </td>
                    <td className="text-right font-mono">
                      {m.tipo === "ENTRADA" ? "+" : m.tipo === "SAIDA" ? "-" : ""}
                      {formatNumero(m.quantidade)} {m.peca.unidade}
                    </td>
                    <td className="text-right font-mono text-neutral-300">{formatNumero(m.saldoApos)}</td>
                    <td className="text-xs text-neutral-400">
                      {m.os ? (
                        <Link href={`/os/${m.os.id}`} className="link">
                          OS #{m.os.numero}
                        </Link>
                      ) : (
                        m.motivo || "—"
                      )}
                    </td>
                    <td className="text-xs text-neutral-500">{m.usuario?.nome ?? "Sistema"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
