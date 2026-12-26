import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Cabecalho, EstadoVazio } from "@/components/ui";
import { Expansivel } from "@/components/form";
import { FormCliente } from "@/components/forms-cliente";
import { formatPlaca, formatTelefone, mascararDocumento, normalizarPlaca, somenteDigitos } from "@/lib/formato";
import { linkWhatsApp } from "@/lib/whatsapp";

export const metadata = { title: "Clientes" };

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; voltar?: string }> }) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const { q = "", voltar } = await searchParams;
  const termo = q.trim();
  const dig = somenteDigitos(termo);
  const placa = normalizarPlaca(termo);

  const clientes = await prisma.cliente.findMany({
    where: termo
      ? {
          OR: [
            { nome: { contains: termo, mode: "insensitive" } },
            ...(dig.length >= 4 ? [{ whatsapp: { contains: dig } }] : []),
            ...(placa.length >= 3 ? [{ veiculos: { some: { placa: { contains: placa } } } }] : []),
          ],
        }
      : undefined,
    include: { veiculos: { select: { id: true, placa: true, modelo: true } }, _count: { select: { ordens: true } } },
    orderBy: { nome: "asc" },
    take: 100,
  });

  return (
    <div>
      <Cabecalho titulo="Clientes e veículos" subtitulo={`${clientes.length} cliente(s)${termo ? " encontrados" : ""}`} />
      <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto]">
        <form className="flex gap-2">
          <input name="q" defaultValue={termo} className="input" placeholder="Buscar por nome, WhatsApp ou placa" />
          <button className="btn btn-secundario">Buscar</button>
        </form>
      </div>
      <div className="mb-4">
        <Expansivel rotulo="+ Novo cliente" aberto={!!voltar}>
          <h2 className="mb-3 font-semibold">Novo cliente</h2>
          <FormCliente voltar={voltar} />
        </Expansivel>
      </div>

      {clientes.length === 0 ? (
        <EstadoVazio icone="👥" titulo={termo ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado ainda"} texto="Cadastre o primeiro cliente no botão acima." />
      ) : (
        <>
          {/* Celular: cartões */}
          <div className="grid gap-2 md:hidden">
            {clientes.map((c) => (
              <Link key={c.id} href={`/clientes/${c.id}`} className="card block p-3">
                <div className="font-medium">{c.nome}</div>
                <div className="text-sm text-neutral-400">{formatTelefone(c.whatsapp)}</div>
                <div className="mt-1 text-xs text-neutral-500">{c.veiculos.map((v) => formatPlaca(v.placa)).join(" · ") || "sem veículo"}</div>
              </Link>
            ))}
          </div>
          {/* Desktop: tabela */}
          <div className="card hidden overflow-x-auto p-0 md:block">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>WhatsApp</th>
                  <th>CPF/CNPJ</th>
                  <th>Veículos</th>
                  <th className="text-right">OS</th>
                </tr>
              </thead>
              <tbody>
                {clientes.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/clientes/${c.id}`} className="link font-medium">{c.nome}</Link>
                    </td>
                    <td>
                      <a href={linkWhatsApp(c.whatsapp, "")} target="_blank" rel="noreferrer" className="hover:text-emerald-400">
                        {formatTelefone(c.whatsapp)}
                      </a>
                    </td>
                    <td className="font-mono text-xs text-neutral-400">{mascararDocumento(c.documento)}</td>
                    <td className="text-sm">
                      {c.veiculos.map((v) => (
                        <Link key={v.id} href={`/veiculos/${v.id}`} className="mr-2 font-mono hover:text-orange-300">
                          {formatPlaca(v.placa)}
                        </Link>
                      ))}
                    </td>
                    <td className="text-right">{c._count.ordens}</td>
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
