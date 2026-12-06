// E1354: corre o PropertyMap real uma vez (com o ambiente que o processo recebeu) e imprime o que aconteceu em JSON.
import { register } from "node:module";
register("./loader.mjs", import.meta.url);
const g = (globalThis.__E1354 = { mapas: [], camadas: [], mapbox: 0, limpezas: [], avisos: [] });
globalThis.window = globalThis;
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
console.warn = (m) => g.avisos.push(String(m));
const { PropertyMap } = await import("../property-map.tsx");

/** Desce a árvore: cada componente-função é chamado (os ganchos dublês correm os efeitos já). */
function abrir(no) {
  if (no == null || typeof no !== "object") return no;
  if (Array.isArray(no)) return no.map(abrir);
  if (typeof no.type === "function") return abrir(no.type(no.props));
  const filhos = no.props?.children;
  return { tipo: no.type, props: { ...no.props, children: undefined }, filhos: filhos === undefined ? [] : [].concat(filhos).map(abrir) };
}
const arvore = abrir(PropertyMap({ markers: [{ id: "p", lat: -18.91, lng: -48.26, kind: "property" }], approximate: true, className: "h-64" }));
const todos = [];
(function andar(n) { if (n && typeof n === "object") { if (!Array.isArray(n)) todos.push(n); [].concat(n.filhos ?? n).forEach((f) => f !== n && andar(f)); } })(arvore);
const comTestid = (id) => todos.filter((n) => n.props?.["data-testid"] === id);
process.stdout.write(JSON.stringify({
  mapas: g.mapas.length,
  camadas: g.camadas,
  mapbox: g.mapbox,
  avisos: g.avisos,
  quadro: comTestid("mapa-imovel").map((n) => n.props["data-mapa-base"]),
  indisponivel: comTestid("mapa-indisponivel").length,
}));
