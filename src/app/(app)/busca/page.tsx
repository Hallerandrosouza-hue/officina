import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BadgeStatusOS, Cabecalho, EstadoVazio } from "@/components/ui";
import { formatPlaca, formatTelefone, normalizarPlaca, somenteDigitos } from "@/lib/formato";
import { formatData } from "@/lib/datas";

export const metadata = { title: "Busca" };

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await exigirUsuario();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const mec = u.perfil === "MECANICO";

  if (!q) return <EstadoVazio icone="🔎" titulo="Digite algo para buscar" texto="Placa, nome do cliente, WhatsApp ou número da OS." />;

  const placa = normalizarPlaca(q);
  const numero = /^\d{1,9}$/.test(q.replace(/^#|^os\s*/i, "")) ? Number(q.replace(/^#|^os\s*/i, "")) : null;
  const digitos = somenteDigitos(q);

  const [ordens, clientes, veiculos] = await Promise.all([
    prisma.ordemServico.findMany({
      where: {
        ...(mec ? { mecanicoId: u.id } : {}),
        OR: [
          ...(numero ? [{ numero }] : []),
          ...(placa.length >= 3 ? [{ veiculo: { placa: { contains: placa } } }] : []),
          { cliente: { nome: { contains: q, mode: "insensitive" as const } } },
        ],
      },
      include: { veiculo: true, cliente: { select: { nome: true } } },
      orderBy: { numero: "desc" },
      take: 20,
    }),
    mec
      ? Promise.resolve([])
      : prisma.cliente.findMany({
          where: {
            OR: [
              { nome: { contains: q, mode: "insensitive" } },
              ...(digitos.length >= 4 ? [{ whatsapp: { contains: digitos } }] : []),
            ],
          },
          include: { veiculos: { select: { placa: true } } },
          take: 20,
        }),
    mec || placa.length < 3
      ? Promise.resolve([])
      : prisma.veiculo.findMany({ where: { placa: { contains: placa } }, include: { cliente: { select: { nome: true } } }, take: 20 }),
  ]);

  const nada = ordens.length + clientes.length + veiculos.length === 0;

  return (
    <div className="space-y-5">
      <Cabecalho titulo={`Resultados para “${q}”`} />
      {nada && <EstadoVazio icone="🤷" titulo="Nada encontrado" texto="Confira a placa ou o nome e tente novamente." />}

      {veiculos.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Veículos</h2>
          <ul className="divide-y divide-neutral-800">
            {veiculos.map((v) => (
              <li key={v.id}>
                <Link href={`/veiculos/${v.id}`} className="flex justify-between py-2 hover:text-orange-300">
                  <span><span className="font-mono font-bold">{formatPlaca(v.placa)}</span> · {v.marca} {v.modelo}</span>
                  <span className="text-sm text-neutral-500">{v.cliente.nome}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {clientes.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Clientes</h2>
          <ul className="divide-y divide-neutral-800">
            {clientes.map((c) => (
              <li key={c.id}>
                <Link href={`/clientes/${c.id}`} className="flex justify-between gap-3 py-2 hover:text-orange-300">
                  <span>{c.nome}</span>
                  <span className="text-sm text-neutral-500">
                    {formatTelefone(c.whatsapp)} · {c.veiculos.map((v) => formatPlaca(v.placa)).join(", ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ordens.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Ordens de serviço</h2>
          <ul className="divide-y divide-neutral-800">
            {ordens.map((o) => (
              <li key={o.id}>
                <Link href={`/os/${o.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-orange-300">
                  <span>
                    <b>OS {o.numero}</b> · {formatPlaca(o.veiculo.placa)} · {o.cliente.nome}
                    <span className="ml-2 text-xs text-neutral-500">{formatData(o.entradaEm)}</span>
                  </span>
                  <BadgeStatusOS status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
