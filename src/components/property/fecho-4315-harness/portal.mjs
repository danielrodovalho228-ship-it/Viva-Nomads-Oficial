// Fecho da Pista 3 (4315): no node --test não há DOM; o createPortal do react-dom passa a desenhar a folha no lugar
// (o conteúdo é o mesmo que iria para o document.body). Só para quem o importa a partir de visita-video.tsx.
export async function resolve(spec, ctx, next) {
  if (spec === "react-dom" && ctx.parentURL?.endsWith("/visita-video.tsx")) return { url: "fecho4315:react-dom", shortCircuit: true };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url === "fecho4315:react-dom") return { format: "module", source: `export const createPortal = (filho) => filho;`, shortCircuit: true };
  return next(url, ctx);
}
