import { NextResponse, type NextRequest } from "next/server";
import { encerrarSessao } from "@/lib/auth";

export async function POST(req: NextRequest) {
  await encerrarSessao();
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}
