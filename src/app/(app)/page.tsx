import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resumoDashboard } from "@/lib/servicos/operacoes";
import { STATUS_ABERTOS } from "@/lib/servicos/os";
import { BadgeStatusOS, Cabecalho, CardNumero, EstadoVazio, Alerta, Badge } from "@/components/ui";
import { formatMoeda, formatPlaca, ROTULO_SERVICO, COR_STATUS_AGENDAMENTO, ROTULO_STATUS_AGENDAMENTO } from "@/lib/formato";
import { formatDataHora, fimDia, hm, somarDias, ymd, formatDataCurta, diaSemanaCurto, inicioDia } from "@/lib/datas";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ negado?: string }> }) {
  const u = await exigirUsuario();
  const { negado } = await searchParams;
  const ator = { id: u.id, perfil: u.perfil, nome: u.nome };
  const r = await resumoDashboard(ator);
  const agora = new Date();
  const hoje = ymd(agora);
  const filtroMec = u.perfil === "MECANICO" ? { mecanicoId: u.id } : {};

  const [atrasadas, naOficina, proximos] = await Promise.all([
    prisma.ordemServico.findMany({
      where: { ...filtroMec, status: { in: ["AGUARDANDO_APROVACAO", "APROVADO", "EM_SERVICO", "AGUARDANDO_PECA"] }, previsaoEntrega: { lt: agora } },
      include: { veiculo: true, cliente: { select: { nome: true } } },
      orderBy: { previsaoEntrega: "asc" },
      take: 10,
    }),
    prisma.ordemServico.findMany({
      where: { ...filtroMec, status: { in: STATUS_ABERTOS } },
      include: { veiculo: true, cliente: { select: { nome: true } }, mecanico: { select: { nome: true } } },
      orderBy: { entradaEm: "asc" },
      take: 30,
    }),
    u.perfil === "MECANICO"
      ? Promise.resolve([])
      : prisma.agendamento.findMany({
          where: { dataHora: { gte: inicioDia(hoje), lt: fimDia(somarDias(hoje, 7)) }, status: { in: ["AGENDADO", "CONFIRMADO"] } },
          include: { cliente: { select: { nome: true } }, veiculo: true },
          orderBy: { dataHora: "asc" },
          take: 10,
        }),
  ]);

  return (
    <div>
      <Cabecalho
        titulo={`Olá, ${u.nome.split(" ")[0]}!`}
        subtitulo={u.perfil === "MECANICO" ? "Seus carros de hoje" : "Resumo da oficina agora"}
        acoes={
          u.perfil !== "MECANICO" && (
            <>
              <Link href="/agenda/novo" className="btn btn-secundario">+ Agendamento</Link>
              <Link href="/os/nova" className="btn btn-primario">+ Nova OS</Link>
            </>
          )
        }
      />
      {negado && (
        <div className="mb-4">
          <Alerta tipo="aviso">Você não tem permissão para acessar aquela página.</Alerta>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <CardNumero rotulo="Carros na oficina" valor={r.naOficina} href="/os" destaque />
        <CardNumero rotulo="Aguardando aprovação" valor={r.aguardandoAprovacao} href="/os?status=AGUARDANDO_APROVACAO" />
        <CardNumero rotulo="Em serviço" valor={r.emServico + r.aprovados} href="/os?status=EM_SERVICO" />
        <CardNumero rotulo="Aguardando peça" valor={r.aguardandoPeca} href="/os?status=AGUARDANDO_PECA" />
        <CardNumero rotulo="Prontos p/ entrega" valor={r.prontos} href="/os?status=PRONTO" />
        {u.perfil !== "MECANICO" && <CardNumero rotulo="Agendamentos hoje" valor={r.agendamentosHoje} href="/agenda" />}
      </div>

      {r.financeiro && (
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <CardNumero rotulo="Faturamento hoje" valor={formatMoeda(r.financeiro.faturamentoDia)} href="/financeiro" />
          <CardNumero rotulo="Faturamento do mês" valor={formatMoeda(r.financeiro.faturamentoMes)} href="/financeiro?aba=relatorio" />
          <CardNumero rotulo="Recebido no mês" valor={formatMoeda(r.financeiro.recebidoMes)} href="/financeiro?aba=fluxo" />
          <CardNumero rotulo="A receber vencido" valor={formatMoeda(r.financeiro.aReceberVencido)} href="/financeiro" />
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">⚠️ OS atrasadas</h2>
          {atrasadas.length === 0 ? (
            <EstadoVazio icone="✅" titulo="Nenhuma OS atrasada" texto="Todas as entregas estão dentro do prazo." />
          ) : (
            <ul className="divide-y divide-neutral-800">
              {atrasadas.map((o) => (
                <li key={o.id}>
                  <Link href={`/os/${o.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-orange-300">
                    <div className="min-w-0">
                      <div className="font-medium">
                        OS {o.numero} · {formatPlaca(o.veiculo.placa)}
                      </div>
                      <div className="truncate text-xs text-neutral-500">
                        {o.veiculo.modelo} · {o.cliente.nome} · previsto {formatDataHora(o.previsaoEntrega)}
                      </div>
                    </div>
                    <BadgeStatusOS status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {u.perfil !== "MECANICO" && (
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">📅 Próximos agendamentos</h2>
              <Link href="/agenda" className="link text-sm">Ver agenda</Link>
            </div>
            {proximos.length === 0 ? (
              <EstadoVazio icone="📅" titulo="Nenhum agendamento nos próximos 7 dias" acao={<Link href="/agenda/novo" className="btn btn-secundario btn-sm">Agendar</Link>} />
            ) : (
              <ul className="divide-y divide-neutral-800">
                {proximos.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-14 shrink-0 text-center">
                        <div className="text-[10px] text-neutral-500 uppercase">{ymd(a.dataHora) === hoje ? "hoje" : `${diaSemanaCurto(a.dataHora)} ${formatDataCurta(a.dataHora)}`}</div>
                        <div className="font-bold text-orange-400">{hm(a.dataHora)}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{a.cliente.nome}</div>
                        <div className="truncate text-xs text-neutral-500">
                          {ROTULO_SERVICO[a.servico]} {a.veiculo ? `· ${a.veiculo.modelo} ${formatPlaca(a.veiculo.placa)}` : ""}
                        </div>
                      </div>
                    </div>
                    <Badge cor={COR_STATUS_AGENDAMENTO[a.status]}>{ROTULO_STATUS_AGENDAMENTO[a.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">🚗 {u.perfil === "MECANICO" ? "Minhas OS em aberto" : "Carros na oficina"}</h2>
          {naOficina.length === 0 ? (
            <EstadoVazio icone="🅿️" titulo="Nenhum carro na oficina agora" texto="Quando uma OS for aberta, ela aparece aqui." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {naOficina.map((o) => (
                <Link key={o.id} href={`/os/${o.id}`} className="rounded-lg border border-neutral-800 p-3 transition hover:border-orange-500/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold">{formatPlaca(o.veiculo.placa)}</span>
                    <BadgeStatusOS status={o.status} />
                  </div>
                  <div className="mt-1 truncate text-sm">{o.veiculo.marca} {o.veiculo.modelo}</div>
                  <div className="mt-1 flex justify-between text-xs text-neutral-500">
                    <span>OS {o.numero} · {o.mecanico?.nome ?? "sem mecânico"}</span>
                    {o.previsaoEntrega && <span>até {hm(o.previsaoEntrega)} {formatDataCurta(o.previsaoEntrega)}</span>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
