import Link from "next/link";
import type { StatusOS } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { STATUS_ABERTOS } from "@/lib/servicos/os";
import { Abas, BadgeStatusOS, Cabecalho, EstadoVazio } from "@/components/ui";
import { formatMoeda, formatPlaca, ROTULO_STATUS_OS } from "@/lib/formato";
import { formatData, formatDataHora } from "@/lib/datas";

export const metadata = { title: "Ordens de serviço" };

const TODOS_STATUS: StatusOS[] = [
  "AGUARDANDO_APROVACAO",
  "APROVADO",
  "EM_SERVICO",
  "AGUARDANDO_PECA",
  "PRONTO",
  "ENTREGUE",
  "CANCELADO",
];

export default async function ListaOS({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const u = await exigirUsuario();
  const sp = await searchParams;
  const filtro = sp.status ?? "ABERTAS";
  const mec = u.perfil === "MECANICO";

  const whereStatus =
    filtro === "ABERTAS"
      ? { status: { in: STATUS_ABERTOS } }
      : filtro === "TODAS"
        ? {}
        : TODOS_STATUS.includes(filtro as StatusOS)
          ? { status: filtro as StatusOS }
          : { status: { in: STATUS_ABERTOS } };

  const ordens = await prisma.ordemServico.findMany({
    where: { ...(mec ? { mecanicoId: u.id } : {}), ...whereStatus },
    include: {
      cliente: { select: { nome: true } },
      veiculo: { select: { placa: true, marca: true, modelo: true } },
      mecanico: { select: { nome: true } },
    },
    orderBy: [{ status: "asc" }, { numero: "desc" }],
    take: 100,
  });

  const abas = [
    { id: "ABERTAS", rotulo: "Na oficina", href: "/os" },
    { id: "AGUARDANDO_APROVACAO", rotulo: "Aguard. aprovação", href: "/os?status=AGUARDANDO_APROVACAO" },
    { id: "EM_SERVICO", rotulo: "Em serviço", href: "/os?status=EM_SERVICO" },
    { id: "AGUARDANDO_PECA", rotulo: "Aguard. peça", href: "/os?status=AGUARDANDO_PECA" },
    { id: "PRONTO", rotulo: "Prontas", href: "/os?status=PRONTO" },
    { id: "ENTREGUE", rotulo: "Entregues", href: "/os?status=ENTREGUE" },
    { id: "TODAS", rotulo: "Todas", href: "/os?status=TODAS" },
  ];

  return (
    <div>
      <Cabecalho
        titulo={mec ? "Minhas ordens de serviço" : "Ordens de serviço"}
        subtitulo={`${ordens.length} ordem(ns) ${filtro === "ABERTAS" ? "em aberto" : filtro === "TODAS" ? "no total" : `· ${ROTULO_STATUS_OS[filtro] ?? ""}`}`}
        acoes={
          !mec && (
            <Link href="/os/nova" className="btn btn-primario">
              + Nova OS
            </Link>
          )
        }
      />

      <Abas abas={abas} atual={filtro} />

      {ordens.length === 0 ? (
        <EstadoVazio
          icone="🔧"
          titulo={filtro === "ABERTAS" ? "Nenhum carro na oficina agora" : "Nenhuma OS nesta lista"}
          texto={mec ? "Quando uma OS for atribuída a você, ela aparecerá aqui." : "Abra uma nova ordem de serviço para começar."}
          acao={
            !mec && (
              <Link href="/os/nova" className="btn btn-primario btn-sm">
                Abrir nova OS
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-2 md:hidden">
            {ordens.map((o) => (
              <Link key={o.id} href={`/os/${o.id}`} className="card block p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    OS {o.numero} · <span className="font-mono">{formatPlaca(o.veiculo.placa)}</span>
                  </span>
                  <BadgeStatusOS status={o.status} />
                </div>
                <div className="mt-1 text-sm text-neutral-300">
                  {o.veiculo.marca} {o.veiculo.modelo} · {o.cliente.nome}
                </div>
                <div className="mt-1 flex justify-between text-xs text-neutral-500">
                  <span>{o.mecanico?.nome ?? "Sem mecânico"}</span>
                  {!mec && <span className="font-medium text-neutral-300">{formatMoeda(o.total)}</span>}
                </div>
              </Link>
            ))}
          </div>

          <div className="card hidden overflow-x-auto p-0 md:block">
            <table className="tabela">
              <thead>
                <tr>
                  <th>OS</th>
                  <th>Veículo</th>
                  <th>Cliente</th>
                  <th>Mecânico</th>
                  <th>Entrada / Previsão</th>
                  <th>Status</th>
                  {!mec && <th className="text-right">Total</th>}
                </tr>
              </thead>
              <tbody>
                {ordens.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/os/${o.id}`} className="link font-bold">
                        #{o.numero}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/os/${o.id}`} className="hover:text-orange-300">
                        <span className="font-mono font-bold">{formatPlaca(o.veiculo.placa)}</span>
                        <span className="ml-2 text-xs text-neutral-400">
                          {o.veiculo.marca} {o.veiculo.modelo}
                        </span>
                      </Link>
                    </td>
                    <td>{o.cliente.nome}</td>
                    <td className="text-neutral-400">{o.mecanico?.nome ?? "—"}</td>
                    <td className="text-xs text-neutral-400">
                      <div>{formatData(o.entradaEm)}</div>
                      {o.previsaoEntrega && <div className="text-neutral-500">Prev.: {formatDataHora(o.previsaoEntrega)}</div>}
                    </td>
                    <td>
                      <BadgeStatusOS status={o.status} />
                    </td>
                    {!mec && <td className="text-right font-medium">{formatMoeda(o.total)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
