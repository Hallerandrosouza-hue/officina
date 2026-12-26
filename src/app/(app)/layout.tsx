import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Shell } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const cfg = await prisma.configuracao.findUnique({ where: { id: 1 }, select: { nomeOficina: true, logo: true } });
  let alertasEstoque = 0;
  if (u.perfil !== "MECANICO") {
    const r = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM pecas WHERE ativo = true AND quantidade <= "estoqueMinimo"`;
    alertasEstoque = Number(r[0]?.n ?? 0);
  }
  return (
    <Shell
      usuario={{ nome: u.nome, perfil: u.perfil }}
      oficina={cfg?.nomeOficina ?? "Minha Oficina"}
      temLogo={!!cfg?.logo}
      alertasEstoque={alertasEstoque}
    >
      {children}
    </Shell>
  );
}
