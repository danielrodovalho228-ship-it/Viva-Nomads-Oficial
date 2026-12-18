import { NextResponse } from "next/server";
import { sairDaListaDeInteressados } from "@/lib/data/interessados-actions";

/*
  E1418 F3 — sair da lista de interessados com UM clique (RFC 8058): o provedor de e-mail faz POST nesta URL
  (List-Unsubscribe-Post). Sem login: vale a assinatura. O GET (alguém abriu o endereço) leva à página de confirmação.
*/
function params(request: Request): { i: string; t: string } {
  const url = new URL(request.url);
  return {
    i: url.searchParams.get("i") ?? "",
    t: url.searchParams.get("t") ?? "",
  };
}

export async function POST(request: Request) {
  const { i, t } = params(request);
  const ok = await sairDaListaDeInteressados(i, t);
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}

export async function GET(request: Request) {
  const { i, t } = params(request);
  const destino = new URL("/interessados/sair", request.url);
  destino.searchParams.set("i", i);
  destino.searchParams.set("t", t);
  return NextResponse.redirect(destino, 303);
}
