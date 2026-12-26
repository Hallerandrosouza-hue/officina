import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { horariosDoDia } from "@/lib/servicos/operacoes";
import { Badge, Cabecalho, EstadoVazio } from "@/components/ui";
import { BotaoAcao, BotaoExcluir } from "@/components/form";
import {
  deBR,
  diaSemanaCurto,
  fimDia,
  formatData,
  formatDataCurta,
  hm,
  inicioDia,
  inicioSemana,
  somarDias,
  ymd,
  ymdValido,
} from "@/lib/datas";
import { COR_STATUS_AGENDAMENTO, formatPlaca, ROTULO_SERVICO, ROTULO_STATUS_AGENDAMENTO } from "@/lib/formato";
import { linkWhatsApp, msgConfirmacaoAgendamento } from "@/lib/whatsapp";
import { atualizarStatusAgendamento, excluirAgendamento, gerarOSDoAgendamento } from "./actions";

export const metadata = { title: "Agenda" };

export default async function Agenda({
  searchParams,
}: {
  searchParams: Promise<{ data?: string; visao?: string }>;
}) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const sp = await searchParams;
  const hoje = ymd();
  const data = ymdValido(sp.data) ? sp.data : hoje;
  const visao = sp.visao === "semana" ? "semana" : "dia";
  const cfg = await obterConfig();

  const iniDia = visao === "semana" ? inicioSemana(data) : data;
  const dias = visao === "semana" ? Array.from({ length: 7 }, (_, i) => somarDias(iniDia, i)) : [data];
  const ultimoDia = dias[dias.length - 1];

  const agendamentos = await prisma.agendamento.findMany({
    where: { dataHora: { gte: inicioDia(iniDia), lt: fimDia(ultimoDia) } },
    include: {
      cliente: { select: { id: true, nome: true, whatsapp: true } },
      veiculo: { select: { id: true, placa: true, marca: true, modelo: true } },
    },
    orderBy: { dataHora: "asc" },
  });

  const passo = visao === "semana" ? 7 : 1;
  const anterior = somarDias(data, -passo);
  const proximo = somarDias(data, passo);

  return (
    <div>
      <Cabecalho
        titulo="Agendamentos"
        subtitulo={
          visao === "semana"
            ? `Semana de ${formatDataCurta(deBR(dias[0], "12:00"))} a ${formatData(deBR(ultimoDia, "12:00"))}`
            : `${diaSemanaCurto(deBR(data, "12:00")).toUpperCase()} · ${formatData(deBR(data, "12:00"))}`
        }
        acoes={
          <Link href={`/agenda/novo?data=${data}`} className="btn btn-primario">
            + Novo agendamento
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Link href={`/agenda?visao=${visao}&data=${anterior}`} className="btn btn-secundario btn-sm">
            ← Anterior
          </Link>
          <Link href={`/agenda?visao=${visao}&data=${hoje}`} className="btn btn-secundario btn-sm">
            Hoje
          </Link>
          <Link href={`/agenda?visao=${visao}&data=${proximo}`} className="btn btn-secundario btn-sm">
            Próximo →
          </Link>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href={`/agenda?visao=dia&data=${data}`}
            className={`btn btn-sm ${visao === "dia" ? "btn-primario" : "btn-secundario"}`}
          >
            Dia
          </Link>
          <Link
            href={`/agenda?visao=semana&data=${data}`}
            className={`btn btn-sm ${visao === "semana" ? "btn-primario" : "btn-secundario"}`}
          >
            Semana
          </Link>
        </div>
      </div>

      {visao === "dia" ? (
        <VisaoDia data={data} cfg={cfg} agendamentos={agendamentos} />
      ) : (
        <div className="grid gap-3 md:grid-cols-7">
          {dias.map((d) => {
            const lista = agendamentos.filter((a) => ymd(a.dataHora) === d);
            const dt = deBR(d, "12:00");
            const ehHoje = d === hoje;
            return (
              <div key={d} className={`card p-3 ${ehHoje ? "border-orange-500/50" : ""}`}>
                <div className="mb-2 flex items-center justify-between border-b border-neutral-800 pb-2">
                  <Link href={`/agenda?visao=dia&data=${d}`} className="font-medium hover:text-orange-400">
                    <span className="text-xs text-neutral-500 uppercase">{diaSemanaCurto(dt)} </span>
                    {formatDataCurta(dt)}
                  </Link>
                  <Link href={`/agenda/novo?data=${d}`} className="text-xs text-orange-400 hover:underline">
                    +
                  </Link>
                </div>
                {lista.length === 0 ? (
                  <p className="text-xs text-neutral-600">Livre</p>
                ) : (
                  <ul className="space-y-2">
                    {lista.map((a) => (
                      <li key={a.id} className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-2 text-xs">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-orange-400">{hm(a.dataHora)}</span>
                          <Badge cor={COR_STATUS_AGENDAMENTO[a.status]}>{ROTULO_STATUS_AGENDAMENTO[a.status]}</Badge>
                        </div>
                        <div className="mt-1 truncate font-medium">{a.cliente.nome}</div>
                        <div className="truncate text-neutral-400">
                          {ROTULO_SERVICO[a.servico]}
                          {a.veiculo ? ` · ${formatPlaca(a.veiculo.placa)}` : ""}
                        </div>
                        {a.ordemServicoId ? (
                          <Link href={`/os/${a.ordemServicoId}`} className="link mt-1 block">
                            Abrir OS →
                          </Link>
                        ) : (
                          <Link href={`/agenda?visao=dia&data=${d}`} className="mt-1 block text-neutral-400 hover:text-white">
                            Gerenciar →
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

type AgendamentoItem = {
  id: string;
  dataHora: Date;
  servico: string;
  observacoes: string | null;
  status: string;
  ordemServicoId: string | null;
  cliente: { id: string; nome: string; whatsapp: string };
  veiculo: { id: string; placa: string; marca: string; modelo: string } | null;
};

function VisaoDia({
  data,
  cfg,
  agendamentos,
}: {
  data: string;
  cfg: {
    nomeOficina: string;
    endereco: string | null;
    agendaInicio: string;
    agendaFim: string;
    agendaIntervaloMin: number;
    agendaDiasSemana: string;
    agendaVagasPorHorario: number;
  };
  agendamentos: AgendamentoItem[];
}) {
  const horarios = horariosDoDia(cfg, data);
  const foraDaGrade = agendamentos.filter((a) => !horarios.includes(hm(a.dataHora)));

  if (horarios.length === 0 && agendamentos.length === 0) {
    return (
      <EstadoVazio
        icone="🛑"
        titulo="Oficina fechada neste dia"
        texto="Você pode ajustar os dias e horários de atendimento em Configurações."
        acao={
          <Link href={`/agenda/novo?data=${data}`} className="btn btn-secundario btn-sm">
            Agendar mesmo assim
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-2">
      {horarios.map((hora) => {
        const doHorario = agendamentos.filter((a) => hm(a.dataHora) === hora);
        const ativos = doHorario.filter((a) => a.status === "AGENDADO" || a.status === "CONFIRMADO").length;
        const vagasLivres = Math.max(0, cfg.agendaVagasPorHorario - ativos);
        return (
          <div key={hora} className="card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="font-mono text-base font-bold text-orange-400">{hora}</span>
                <span className="text-xs text-neutral-500">
                  {vagasLivres > 0 ? `${vagasLivres} vaga(s) livre(s)` : "Horário lotado"}
                </span>
              </div>
              {vagasLivres > 0 && (
                <Link href={`/agenda/novo?data=${data}&hora=${hora}`} className="btn btn-secundario btn-sm">
                  + Agendar às {hora}
                </Link>
              )}
            </div>
            {doHorario.length > 0 && (
              <div className="mt-3 space-y-2">
                {doHorario.map((a) => (
                  <CartaoAgendamento key={a.id} a={a} cfg={cfg} />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {foraDaGrade.length > 0 && (
        <div className="card p-3">
          <div className="mb-2 text-xs font-medium text-neutral-400 uppercase">Outros horários</div>
          <div className="space-y-2">
            {foraDaGrade.map((a) => (
              <CartaoAgendamento key={a.id} a={a} cfg={cfg} mostrarHora />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CartaoAgendamento({
  a,
  cfg,
  mostrarHora,
}: {
  a: AgendamentoItem;
  cfg: { nomeOficina: string; endereco: string | null };
  mostrarHora?: boolean;
}) {
  const veiculoTxt = a.veiculo ? `${a.veiculo.marca} ${a.veiculo.modelo} (${formatPlaca(a.veiculo.placa)})` : null;
  const linkWpp = linkWhatsApp(
    a.cliente.whatsapp,
    msgConfirmacaoAgendamento({
      oficina: cfg.nomeOficina,
      cliente: a.cliente.nome,
      dataHora: a.dataHora,
      servico: a.servico,
      veiculo: veiculoTxt,
      endereco: cfg.endereco,
    }),
  );

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {mostrarHora && <span className="font-mono text-sm font-bold text-orange-400">{hm(a.dataHora)}</span>}
            <Link href={`/clientes/${a.cliente.id}`} className="font-medium hover:text-orange-300">
              {a.cliente.nome}
            </Link>
            <Badge cor={COR_STATUS_AGENDAMENTO[a.status]}>{ROTULO_STATUS_AGENDAMENTO[a.status]}</Badge>
          </div>
          <div className="mt-0.5 text-sm text-neutral-300">
            {ROTULO_SERVICO[a.servico]}
            {veiculoTxt ? ` · ${veiculoTxt}` : " · (sem veículo vinculado)"}
          </div>
          {a.observacoes && <p className="mt-1 text-xs text-neutral-500">{a.observacoes}</p>}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <a href={linkWpp} target="_blank" rel="noreferrer" className="btn btn-whats btn-sm">
            WhatsApp
          </a>
          {a.ordemServicoId ? (
            <Link href={`/os/${a.ordemServicoId}`} className="btn btn-primario btn-sm">
              Abrir OS
            </Link>
          ) : (
            <>
              {a.status === "AGENDADO" && (
                <BotaoAcao acao={atualizarStatusAgendamento.bind(null, a.id, "CONFIRMADO")}>Confirmar</BotaoAcao>
              )}
              {(a.status === "AGENDADO" || a.status === "CONFIRMADO") && (
                <>
                  <BotaoAcao
                    acao={gerarOSDoAgendamento.bind(null, a.id)}
                    className="btn btn-primario btn-sm"
                  >
                    Gerar OS
                  </BotaoAcao>
                  <BotaoAcao
                    acao={atualizarStatusAgendamento.bind(null, a.id, "CANCELADO")}
                    confirmar="Deseja cancelar este agendamento?"
                    textoConfirmar="Cancelar agendamento"
                    className="btn btn-secundario btn-sm"
                  >
                    Cancelar
                  </BotaoAcao>
                </>
              )}
              <BotaoExcluir
                acao={excluirAgendamento.bind(null, a.id)}
                mensagem="Excluir este agendamento permanentemente?"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
