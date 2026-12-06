import "server-only";
import { cookies, headers } from "next/headers";
import { APP_COOKIE, ehPedidoDoApp } from "@/lib/app-mode";

/**
 * ORDEM-DUET-1966: "este pedido vem do app?" no servidor (rotas e ações) — a mesma regra do proxy (lib/app-mode).
 */
export async function ehAppNoServidor(): Promise<boolean> {
  return ehPedidoDoApp((await cookies()).get(APP_COOKIE)?.value, (await headers()).get("user-agent"));
}
