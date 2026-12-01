// Fecho 4304: um fetch falso (sem rede) para as CLIs da deriva do código e da vigia da parede. Lê o cenário de
// REDE_FALSA (JSON: { status, location?, corpo?, falha? }) e regista cada pedido em REDE_PEDIDOS (uma linha JSON).
import { readFileSync, appendFileSync } from "node:fs";
const c = JSON.parse(readFileSync(process.env.REDE_FALSA, "utf8"));
globalThis.fetch = async (url, init = {}) => {
  appendFileSync(process.env.REDE_PEDIDOS, JSON.stringify({ url: String(url), metodo: init.method ?? "GET", redirect: init.redirect ?? null, cabecalhos: Object.keys(Object.fromEntries(new Headers(init.headers ?? {}).entries())) , auth: new Headers(init.headers ?? {}).get("authorization") }) + "\n");
  if (c.falha) throw new Error("rede caída (falsa)");
  const h = new Headers({ "content-type": "application/json" });
  if (c.location) h.set("location", c.location);
  return new Response(c.status >= 300 && c.status < 400 ? null : JSON.stringify(c.corpo ?? {}), { status: c.status, headers: h });
};
