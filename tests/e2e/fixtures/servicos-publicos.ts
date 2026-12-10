/**
 * E1368 (i) (ORDEM-DUET-2175/2180): a versão de SERVIÇOS das páginas públicas de parceiros (/parceiros, /parceiros/buscar,
 * /parceiros/fotografos e a página de cada parceiro /parceiros/<slug>) fica escondida enquanto
 * NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO não for "on" (a mesma chave de servicosPublicosLigados, src/lib/flags.ts). Com ela
 * desligada ou ausente, /parceiros vai para /parceiros/avaliadores e as outras dão 404; os testes dessas páginas pulam e
 * as listas de rotas deixam-nas de fora. O estado escondido é provado pela t2352. O laboratório do CI constrói com a flag
 * ligada (laboratorio.yml, lab-critico.yml), por isso lá estas specs correm e o código guardado mantém cobertura.
 * O mesmo desenho do E563 (fixtures/precos.ts).
 */
export const SERVICOS_ESCONDIDOS = process.env.NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO !== "on";

export const MOTIVO_SERVICOS_ESCONDIDOS =
  "E1368: versão de serviços escondida por flag (NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO≠on); o estado escondido é da t2352";

/** Para listas de rotas: `["/", ...comServicos("/parceiros"), "/buscar"]` — com os serviços escondidos, o item sai. */
export function comServicos<const T>(...itens: T[]): T[] {
  return SERVICOS_ESCONDIDOS ? [] : itens;
}

/**
 * E1368 — portas internas (ORDEM-DUET-2182/2183): com a flag desligada, as portas de dentro do produto para essas páginas
 * também somem (Serviços do painel, "Pedir limpeza/manutenção" da estadia, cartão da mudança, fotógrafo do anúncio, "Ver a
 * página" e cartão com QR do parceiro, "Chamar um parceiro", e-mails sem o link). O estado escondido das portas é provado
 * pela trava src/lib/parceiros/e1368-portas-internas.test.ts e pelo render src/components/parceiros/e1368-portas-internas.render.test.ts.
 */
export const MOTIVO_PORTAS_ESCONDIDAS =
  "E1368: portas internas para os serviços escondidas por flag (NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO≠on); o estado escondido é da trava e1368-portas-internas";
