import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BadgeStatusOS, Cabecalho, EstadoVazio } from "@/components/ui";
import { BotaoExcluir, Expansivel } from "@/components/form";
import { FormVeiculo } from "@/components/forms-cliente";
import { formatMoeda, formatNumero, formatPlaca, ROTULO_LEMBRETE } from "@/lib/formato";
import { formatData } from "@/lib/datas";
import { excluirVeiculo } from "../../clientes/actions";

export default async function DetalheVeiculo({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const { id } = await params;
  const v = await prisma.veiculo.findUnique({
    where: { id },
    include: {
      cliente: true,
      ordens: {
        include: { itens: { select: { descricao: true, tipo: true } }, mecanico: { select: { nome: true } } },
        orderBy: { numero: "desc" },
      },
      lembretes: { where: { status: { not: "CONCLUIDO" } }, orderBy: { dataPrevista: "asc" } },
    },
  });
  if (!v) notFound();
  const gasto = v.ordens.filter((o) => o.status === "ENTREGUE").reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-5">
      <Cabecalho
        titulo={`${formatPlaca(v.placa)} · ${v.marca} ${v.modelo}`}
        subtitulo={
          <>
            Dono: <Link className="link" href={`/clientes/${v.cliente.id}`}>{v.cliente.nome}</Link>
            {v.km ? ` · ${formatNumero(v.km)} km` : ""} {v.ano ? `· ${v.ano}` : ""} {v.cor ? `· ${v.cor}` : ""}
          </>
        }
        acoes={<Link href={`/os/nova?clienteId=${v.clienteId}&veiculoId=${v.id}`} className="btn btn-primario">Nova OS</Link>}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="card"><div className="text-xs text-neutral-400">Visitas</div><div className="text-xl font-bold">{v.ordens.length}</div></div>
        <div className="card"><div className="text-xs text-neutral-400">Total gasto</div><div className="text-xl font-bold">{formatMoeda(gasto)}</div></div>
        <div className="card col-span-2 sm:col-span-1"><div className="text-xs text-neutral-400">Último serviço</div><div className="text-xl font-bold">{formatData(v.ordens[0]?.entradaEm)}</div></div>
      </div>

      {v.lembretes.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Lembretes</h2>
          <ul className="text-sm text-neutral-300">
            {v.lembretes.map((l) => (
              <li key={l.id}>
                {ROTULO_LEMBRETE[l.tipo]} — {l.dataPrevista ? formatData(l.dataPrevista) : ""} {l.kmPrevisto ? `· ${formatNumero(l.kmPrevisto)} km` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="mb-3 font-semibold">Histórico completo</h2>
        {v.ordens.length === 0 ? (
          <EstadoVazio icone="📋" titulo="Nenhuma OS para este veículo ainda" />
        ) : (
          <ol className="relative ml-2 border-l border-neutral-800">
            {v.ordens.map((o) => (
              <li key={o.id} className="mb-4 ml-4">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-orange-500" />
                <Link href={`/os/${o.id}`} className="block rounded-lg border border-neutral-800 p-3 hover:border-orange-500/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">OS {o.numero} · {formatData(o.entradaEm)} {o.kmEntrada ? `· ${formatNumero(o.kmEntrada)} km` : ""}</span>
                    <BadgeStatusOS status={o.status} />
                  </div>
                  <div className="mt-1 text-sm text-neutral-400">{o.itens.map((i) => i.descricao).join(", ") || "Sem itens"}</div>
                  <div className="mt-1 text-xs text-neutral-500">{o.mecanico?.nome ?? "—"} · {formatMoeda(o.total)}</div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Expansivel rotulo="Editar veículo" classeBotao="btn btn-secundario">
        <h2 className="mb-3 font-semibold">Editar veículo</h2>
        <FormVeiculo clienteId={v.clienteId} veiculo={v} />
      </Expansivel>
      <div className="flex justify-end">
        <BotaoExcluir acao={excluirVeiculo.bind(null, v.id)} mensagem="O veículo será excluído. Veículos com histórico de OS não podem ser excluídos." rotulo="Excluir veículo" />
      </div>
    </div>
  );
}
