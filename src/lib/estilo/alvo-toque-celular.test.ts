/* Passada de celular (31/10): alvos de toque de 44 px no celular — links do rodapé, ícone do Instagram, Compartilhar do
   imóvel e o + / − do mapa. No computador o rodapé fica como era. Roda: node --test src/lib/estilo/alvo-toque-celular.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("rodapé: link de 44 px no celular, como era no computador", () => {
  const r = ler("components/layout/footer.tsx");
  // ASSERÇÃO ALTERADA (pedido pendurado na página inicial, diagnóstico da Pista 3, 12/12): o link ganhou
  // prefetch={prefetchDoLink(href)} (o destino que o proxy redireciona com sessão, /pedidos/novo da E1391 D4, não pré-carrega).
  // Os 44 px no celular seguem cobrados como antes.
  assert.match(r, /<Link href=\{href\} prefetch=\{prefetchDoLink\(href\)\} className="inline-flex min-h-11 items-center [^"]*md:inline md:min-h-0">/);
  assert.match(r, /<ul className="text-sm md:space-y-3">/);
});

test("Instagram, Compartilhar e o zoom do mapa com 44 px", () => {
  assert.match(ler("components/layout/redes-oficiais.tsx"), /inline-flex min-h-11 min-w-11 items-center/);
  assert.match(ler("components/share-button.tsx"), /"grid h-11 w-11 place-items-center rounded-full/);
  assert.match(ler("app/globals.css"), /\.leaflet-container\.leaflet-touch \.leaflet-bar a\.leaflet-control-zoom-in[\s\S]*?width: 44px;\s*height: 44px;/);
});

test("links de texto soltos: área de toque de 44 px (só em tela de toque), sem mudar o visual", () => {
  const css = ler("app/globals.css");
  assert.match(css, /@media \(pointer: coarse\) \{\s*\.alvo-toque \{\s*position: relative;[\s\S]*?\.alvo-toque::after \{[\s\S]*?height: 44px;/);
  for (const [arq, marca] of [
    // ASSERÇÃO ALTERADA (E1345, 05/12): a nota do topo da página do imóvel passou ao componente NotaDoImovelTopo.
    ["components/property/nota-do-imovel.tsx", 'data-testid="estrelas-titulo" className="alvo-toque'],
    ["components/avaliacoes/como-funcionam-avaliacoes.tsx", 'className="alvo-toque text-sm text-forest'],
    ["components/property/owner-card.tsx", 'className="alvo-toque mt-2 inline-flex'],
    ["components/property/avaliacoes-exemplo.tsx", 'className="alvo-toque mt-1 text-sm'],
    ["app/(public)/ajuda/[tema]/page.tsx", 'className="alvo-toque inline-flex'],
    // E555: o "Ver preços" solto da home virou o cartão "Planos e taxas" (min-h-11 = 44 px por si).
  ])
    assert.ok(ler(arq).includes(marca), arq);
  assert.match(ler("app/(public)/page.tsx"), /href="\/planos"\s+data-testid="home-planos-taxas"\s+className="group flex min-h-11/);
});
