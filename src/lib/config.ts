import { headers } from "next/headers";
import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";

const lerConfigCache = unstable_cache(
  async () => {
    const cfg = await prisma.configuracao.findUnique({ where: { id: 1 }, omit: { logo: true } });
    return (
      cfg ?? {
        id: 1,
        nomeOficina: "Minha Oficina",
        cnpj: null,
        endereco: null,
        telefone: null,
        whatsapp: null,
        email: null,
        horarioFuncionamento: null,
        logoMime: null,
        agendaInicio: "08:00",
        agendaFim: "18:00",
        agendaIntervaloMin: 60,
        agendaDiasSemana: "1,2,3,4,5,6",
        agendaVagasPorHorario: 2,
        rodapeDocumentos: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    );
  },
  ["configuracao-oficina"],
  { revalidate: 60, tags: ["configuracao"] },
);

export async function obterConfig() {
  return lerConfigCache();
}

/** URL base pública para links enviados ao cliente. */
export async function urlBase() {
  const env = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (env) return env;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
