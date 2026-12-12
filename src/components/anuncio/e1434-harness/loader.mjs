// Harness de teste do E1434: o mesmo do E145 (e145-harness/loader.mjs) — o ProximidadesAutomaticas REAL, vizinhos por
// dublês —, com uma diferença: o CartaoEscolha mostra o rótulo e a dica (nome e distância do lugar) e o estado do
// interruptor, para a trava ler cada lugar. Não entra no app; só o teste o registra.
import { resolve as resolveE145, load as loadE145 } from "../e145-harness/loader.mjs";

const CARTAO = `import { createElement as h } from "react";
export const CartaoEscolha = (p) => h("div", { "data-testid": p.testid, "data-on": String(!!p.on) }, p.rotulo, " ", p.dica);
export const Pilula = () => null;
export const EscolhaUnica = () => null;
`;

// O ManualProximities real (trava da marca "indicado por você") usa também buttonClasses.
const BOTAO = `import { createElement as h } from "react";
export const Button = ({ children, ...p }) => h("button", { "data-testid": p["data-testid"] }, children);
export const buttonClasses = () => "";
`;

export async function resolve(spec, ctx, next) {
  if (spec === "@/components/anuncio/escolha-assistente") return { url: "e1434:cartao", shortCircuit: true };
  if (spec === "@/components/ui/button") return { url: "e1434:botao", shortCircuit: true };
  if (ctx.parentURL?.startsWith("e1434:")) return next(spec, { ...ctx, parentURL: import.meta.url });
  return resolveE145(spec, ctx, next);
}

export async function load(url, ctx, next) {
  if (url === "e1434:cartao") return { format: "module", source: CARTAO, shortCircuit: true };
  if (url === "e1434:botao") return { format: "module", source: BOTAO, shortCircuit: true };
  return loadE145(url, ctx, next);
}
