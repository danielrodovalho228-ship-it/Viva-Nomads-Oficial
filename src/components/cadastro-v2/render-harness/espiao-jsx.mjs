// Harness de teste (E1328, Passo 9, mordida da pilha): sem DOM no node, o clique mede-se pelo handler. Este loader
// embrulha o react/jsx-runtime dos ficheiros de src/ e guarda, em globalThis.__espiaoJsx (um Map, se o teste o puser),
// as props do primeiro elemento com cada data-testid/testid e do primeiro componente com cada nome ("<Nome>"). O que se desenha é o
// mesmo: as props passam intactas ao jsx real. Registar DEPOIS do loader.mjs (corre primeiro).
import { fileURLToPath } from "node:url";
import { dirname, resolve as pr } from "node:path";

const SRC = pr(dirname(fileURLToPath(import.meta.url)), "../../..") + "/";
const RUNTIMES = new Set(["react/jsx-runtime", "react/jsx-dev-runtime"]);

export async function resolve(spec, ctx, next) {
  if (ctx.parentURL?.startsWith("espiao:")) return next(spec, { ...ctx, parentURL: import.meta.url });
  if (RUNTIMES.has(spec) && ctx.parentURL?.startsWith("file:") && fileURLToPath(ctx.parentURL).startsWith(SRC)) return { url: "espiao:" + spec, shortCircuit: true };
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (!url.startsWith("espiao:")) return next(url, ctx);
  const spec = url.slice(7);
  const source = `import * as real from "${spec}";
export const Fragment = real.Fragment;
const guardar = (t, p) => {
  const e = globalThis.__espiaoJsx;
  if (!e || !p) return;
  const id = p["data-testid"] ?? p.testid;
  // O primeiro com o testid é o componente como o ecrã o chama (CartaoEscolha, CalendarioBR…); o elemento de dentro
  // que repete o testid não o apaga.
  if (typeof id === "string" && !e.has(id)) e.set(id, p);
  if (typeof t === "function" && t.name && !e.has("<" + t.name + ">")) e.set("<" + t.name + ">", p);
};
export function jsx(t, p, k) { guardar(t, p); return real.jsx(t, p, k); }
export function jsxs(t, p, k) { guardar(t, p); return real.jsxs(t, p, k); }
export function jsxDEV(t, p, k, s, f, x) { guardar(t, p); return real.jsxDEV(t, p, k, s, f, x); }
`;
  return { format: "module", source, shortCircuit: true };
}
