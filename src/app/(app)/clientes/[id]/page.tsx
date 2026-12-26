import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Alerta, BadgeStatusOS, Cabecalho, EstadoVazio } from "@/components/ui";
import { BotaoExcluir, Expansivel } from "@/components/form";
import { FormCliente, FormVeiculo } from "@/components/forms-cliente";
import { formatMoeda, formatNumero, formatPlaca, formatTelefone } from "@/lib/formato";
import { formatData } from "@/lib/datas";
import { linkWhatsApp } from "@/lib/whatsapp";
import { excluirCliente } from "../actions";

export default async function DetalheCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const { id } = await params;
  const { novo } = await searchParams;
  const c = await prisma.cliente.findUnique({
    where: { id },
    include: {
      veiculos: { orderBy: { createdAt: "asc" } },
      ordens: { include: { veiculo: { select: { placa: true, modelo: true } } }, orderBy: { numero: "desc" }, take: 20 },
    },
  });
  if (!c) notFound();

  return (
    <div className="space-y-5">
      <Cabecalho
        titulo={c.nome}
        subtitulo={<a className="hover:text-emerald-400" href={linkWhatsApp(c.whatsapp, "")} target="_blank" rel="noreferrer">WhatsApp {formatTelefone(c.whatsapp)}</a>}
        acoes={
          <>
            <Link href={`/agenda/novo?clienteId=${c.id}`} className="btn btn-secundario">Agendar</Link>
            <Link href={`/os/nova?clienteId=${c.id}`} className="btn btn-primario">Nova OS</Link>
          </>
        }
      />
      {novo && <Alerta tipo="ok">Cliente cadastrado! Agora adicione o veículo abaixo.</Alerta>}

      <section className="card">
        <h2 className="mb-3 font-semibold">Veículos</h2>
        {c.veiculos.length === 0 ? (
          <p className="mb-3 text-sm text-neutral-500">Nenhum veículo cadastrado.</p>
        ) : (
          <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {c.veiculos.map((v) => (
              <Link key={v.id} href={`/veiculos/${v.id}`} className="rounded-lg border border-neutral-800 p-3 hover:border-orange-500/50">
                <div className="font-mono text-lg font-bold">{formatPlaca(v.placa)}</div>
                <div className="text-sm">{v.marca} {v.modelo} {v.ano ?? ""}</div>
                <div className="text-xs text-neutral-500">{v.cor ?? ""} {v.km ? `· ${formatNumero(v.km)} km` : ""}</div>
              </Link>
            ))}
          </div>
        )}
        <Expansivel rotulo="+ Adicionar veículo" classeBotao="btn btn-secundario" aberto={!!novo}>
          <h3 className="mb-3 font-medium">Novo veículo</h3>
          <FormVeiculo clienteId={c.id} />
        </Expansivel>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Ordens de serviço</h2>
        {c.ordens.length === 0 ? (
          <EstadoVazio icone="📋" titulo="Nenhuma OS para este cliente" />
        ) : (
          <ul className="divide-y divide-neutral-800">
            {c.ordens.map((o) => (
              <li key={o.id}>
                <Link href={`/os/${o.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-orange-300">
                  <span>
                    <b>OS {o.numero}</b> · {formatPlaca(o.veiculo.placa)} {o.veiculo.modelo}
                    <span className="ml-2 text-xs text-neutral-500">{formatData(o.entradaEm)} · {formatMoeda(o.total)}</span>
                  </span>
                  <BadgeStatusOS status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Dados do cliente</h2>
        <FormCliente cliente={c} />
      </section>

      <div className="flex justify-end">
        <BotaoExcluir acao={excluirCliente.bind(null, c.id)} mensagem={`O cliente “${c.nome}”, seus veículos e agendamentos serão excluídos. Clientes com OS não podem ser excluídos.`} rotulo="Excluir cliente" />
      </div>
    </div>
  );
}
