// Fecho 4298: uma API de Storage falsa (sem rede) para a CLI do leitor. Lê o cenário de CAIXA_FALSA (JSON) e regista
// cada pedido em CAIXA_PEDIDOS (uma linha JSON por pedido). Formas: POST /storage/v1/object/list/<balde> e
// GET /storage/v1/object/<balde>/<caminho>.
import { readFileSync, appendFileSync } from "node:fs";
const cenario = JSON.parse(readFileSync(process.env.CAIXA_FALSA, "utf8"));
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url instanceof Request ? url.url : url));
  const h = Object.fromEntries(new Headers(init.headers ?? (url instanceof Request ? url.headers : {})).entries());
  const corpo = init.body ? JSON.parse(String(init.body)) : null;
  appendFileSync(process.env.CAIXA_PEDIDOS, JSON.stringify({ metodo: init.method ?? "GET", caminho: u.pathname, corpo, auth: h.authorization ?? null, apikey: h.apikey ?? null }) + "\n");
  if (cenario.falha) return new Response(JSON.stringify({ statusCode: "500", error: "x", message: "falha forçada do Storage" }), { status: 500, headers: { "content-type": "application/json" } });
  const lista = u.pathname.match(/^\/storage\/v1\/object\/list\/([^/]+)$/);
  if (lista) {
    const nomes = (cenario.baldes?.[lista[1]]?.[corpo.prefix] ?? []).map((a) => a.name).sort();
    if (corpo.sortBy?.order === "desc") nomes.reverse();
    return new Response(JSON.stringify(nomes.slice(corpo.offset ?? 0, (corpo.offset ?? 0) + (corpo.limit ?? 100)).map((name) => ({ name }))), { status: 200, headers: { "content-type": "application/json" } });
  }
  const obj = u.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/)?([^/]+)\/([^/]+)\/(.+)$/);
  if (obj) {
    const a = (cenario.baldes?.[obj[1]]?.[obj[2]] ?? []).find((x) => x.name === decodeURIComponent(obj[3]));
    if (a) return new Response(a.corpo, { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response(JSON.stringify({ statusCode: "404", error: "not_found", message: "Object not found" }), { status: 400, headers: { "content-type": "application/json" } });
};
