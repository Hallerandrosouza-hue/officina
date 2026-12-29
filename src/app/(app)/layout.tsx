import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { Shell } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const [cfg, alertasEstoque] = await Promise.all([
    obterConfig(),
    u.perfil === "MECANICO"
      ? Promise.resolve(0)
      : prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM pecas WHERE ativo = true AND quantidade <= "estoqueMinimo"`.then(
          (r) => Number(r[0]?.n ?? 0),
        ),
  ]);
  return (
    <Shell
      usuario={{ nome: u.nome, perfil: u.perfil }}
      oficina={cfg.nomeOficina}
      temLogo={!!cfg.logoMime}
      alertasEstoque={alertasEstoque}
    >
      {children}
    </Shell>
  );
}
