import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = await prisma.configuracao.findUnique({ where: { id: 1 }, select: { logo: true, logoMime: true } });
  if (!cfg?.logo) return new Response("Sem logo", { status: 404 });
  return new Response(new Uint8Array(cfg.logo), {
    headers: { "Content-Type": cfg.logoMime ?? "image/png", "Cache-Control": "public, max-age=300" },
  });
}
