// Harness de teste (E1354): carrega o property-map.tsx REAL no node --test. Dublês: o Leaflet (espião que regista
// cada L.map), o Mapbox, o CSS e os ganchos do React (useEffect corre já; o JSX vira objetos para inspecionar).
// Não entra no app.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";
import ts from "typescript";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../..");
const STUBS = {
  leaflet: `
    const g = globalThis.__E1354;
    const camada = () => { const c = { addTo: () => c, on: () => c, once: () => c }; return c; };
    const L = {
      map: (el, o) => { g.mapas.push(o ?? {}); const m = { setView: () => m, on: () => m, remove: () => {}, invalidateSize: () => {}, getZoom: () => 13 }; return m; },
      control: { zoom: () => camada() },
      // A camada conta quando entra no mapa (addTo), não quando é criada.
      tileLayer: (url) => { const c = camada(); c.addTo = () => { g.camadas.push(url); return c; }; return c; },
      circle: () => camada(),
      marker: () => camada(),
      divIcon: () => ({}),
    };
    export default L;`,
  "mapbox-gl": `export default { Map: class { constructor() { globalThis.__E1354.mapbox += 1; } } };`,
  "mapbox-gl/dist/mapbox-gl.css": "export default {};",
  "leaflet/dist/leaflet.css": "export default {};",
  react: `
    export const useEffect = (f) => { const d = f(); if (typeof d === "function") globalThis.__E1354.limpezas.push(d); };
    export const useRef = (v) => ({ current: v ?? {} });
    export const useMemo = (f) => f();
    export const useState = (v) => [typeof v === "function" ? v() : v, () => {}];`,
  "react/jsx-runtime": `
    export const jsx = (type, props) => ({ type, props });
    export const jsxs = jsx;
    export const Fragment = "Fragment";`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "harness:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2)));
    if (url) return { url, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("harness:")) return { format: "module", source: STUBS[url.slice(8)], shortCircuit: true };
  if (url.endsWith(".tsx")) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
