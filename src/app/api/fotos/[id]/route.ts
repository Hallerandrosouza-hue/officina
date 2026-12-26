import { prisma } from "@/lib/prisma";
import { usuarioAtual } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Fotos de OS: apenas usuários logados; mecânico só vê fotos das OS atribuídas a ele.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioAtual();
  if (!u) return new Response("Não autenticado", { status: 401 });
  const { id } = await params;
  const foto = await prisma.fotoOS.findUnique({ where: { id }, include: { os: { select: { mecanicoId: true } } } });
  if (!foto) return new Response("Não encontrada", { status: 404 });
  if (u.perfil === "MECANICO" && foto.os.mecanicoId !== u.id) return new Response("Sem permissão", { status: 403 });
  return new Response(new Uint8Array(foto.dados), {
    headers: { "Content-Type": foto.mime, "Cache-Control": "private, max-age=3600" },
  });
}
