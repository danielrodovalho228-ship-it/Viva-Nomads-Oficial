// Fecho 4306 (F-H5): troca a guarda partilhada (guarda-anfitriao.mjs) por uma falsa SÓ quando quem a importa é a semente
// (elenco.mjs) ou o leitor (ler-caixa.mjs). A falsa mantém normalizarAnfitriao verdadeira e responde a mesmoAnfitriao
// com GUARDA_FALSA_VEREDICTO ("sim" / "nao"). Se um dos guiões tiver conta própria, o veredicto da falsa não manda nele.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const real = pathToFileURL(resolve("scripts/teste/guarda-anfitriao.mjs")).href;
const falsa = `export { normalizarAnfitriao } from ${JSON.stringify(real)}; export function mesmoAnfitriao() { globalThis.__f4306Chamadas = (globalThis.__f4306Chamadas ?? 0) + 1; return ${process.env.GUARDA_FALSA_VEREDICTO === "sim"}; }`;
const gancho = `export async function resolve(s, c, n) {
  if (s === "./guarda-anfitriao.mjs" && /\\/scripts\\/teste\\/(elenco|ler-caixa)\\.mjs$/.test(c.parentURL ?? "")) return { url: "data:text/javascript," + encodeURIComponent(${JSON.stringify(falsa)}), shortCircuit: true };
  return n(s, c);
}`;
register("data:text/javascript," + encodeURIComponent(gancho));
