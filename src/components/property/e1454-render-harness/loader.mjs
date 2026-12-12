// Harness de teste (E1454 fatia 1): o mesmo do cadastro (cadastro-v2/render-harness), com o next/image completo para a
// galeria e o cartão de imóvel (getImageProps). Não entra no app.
import * as base from "../../cadastro-v2/render-harness/loader.mjs";

const IMAGEM = `import { createElement as h } from "react";
export default ({ src, alt, priority, fill, sizes, ...p }) => h("img", { src: typeof src === "string" ? src : "", alt, ...p });
export const getImageProps = ({ src, alt }) => ({ props: { src: typeof src === "string" ? src : "", alt, srcSet: "" } });`;

// E1455 (fatia 5): o cartão do proprietário pede o nome completo ao servidor depois do aceite — dublê (sem sessão no node).
const NOME_ACEITE = `export const useNomeDepoisDoAceite = () => null;`;

export async function resolve(spec, ctx, next) {
  if (spec === "next/image") return { url: "harness:e1454-next-image", shortCircuit: true };
  if (spec === "@/components/property/use-nome-depois-do-aceite") return { url: "harness:e1455-nome-aceite", shortCircuit: true };
  return base.resolve(spec, ctx, next);
}

export async function load(url, ctx, next) {
  if (url === "harness:e1454-next-image") return { format: "module", source: IMAGEM, shortCircuit: true };
  if (url === "harness:e1455-nome-aceite") return { format: "module", source: NOME_ACEITE, shortCircuit: true };
  return base.load(url, ctx, next);
}
