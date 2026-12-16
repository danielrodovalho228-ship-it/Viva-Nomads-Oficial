/*
  E1373 — a pílula flutuante "Mapa | N imóveis" da /buscar no celular, a única peça da especificação aprovada do E1358
  que ficou por construir. Trava nascida vermelha. Prova:
   • o texto: "Mapa" | "N imóveis" (singular "1 imóvel"), com o MESMO número da lista (results.length);
   • a pílula REAL renderizada: botão flutuante verde, fixa no lugar do "Lista" (vn-lista-mapa), só abaixo do lg,
     ícone do mapa, divisória e nome acessível com a contagem;
   • na busca: aparece só com a lista à vista e pelo menos 1 imóvel, e o toque abre a vista do mapa (setMapaNoCelular(true));
     com o mapa aberto, sai e volta o "Lista".
  Roda: node --test src/components/busca/e1373-pilula-mapa-flutuante.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("../e1358-harness/loader.mjs", import.meta.url);

const { PilulaMapaFlutuante } = await import("./pilula-mapa-flutuante.tsx");
const { textoPilulaMapa, mostraPilulaMapa } = await import("../../lib/busca/pilula-mapa.ts");

const busca = fonteSemComentarios(readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8"));
const classes = (html: string) => (html.match(/class="([^"]+)"/)?.[1] ?? "").split(/\s+/);

test("E1373-1: texto da contagem — plural, singular e o número tal como vem", () => {
  assert.equal(textoPilulaMapa(15), "15 imóveis");
  assert.equal(textoPilulaMapa(2), "2 imóveis");
  assert.equal(textoPilulaMapa(1), "1 imóvel");
});

test("E1373-2: só com a lista à vista e pelo menos 1 imóvel", () => {
  assert.equal(mostraPilulaMapa({ n: 3, mapaNoCelular: false }), true);
  assert.equal(mostraPilulaMapa({ n: 1, mapaNoCelular: false }), true);
  assert.equal(mostraPilulaMapa({ n: 0, mapaNoCelular: false }), false, "busca vazia: não há mapa a ver");
  assert.equal(mostraPilulaMapa({ n: 3, mapaNoCelular: true }), false, "com o mapa aberto fica o 'Lista'");
});

test("E1373-3: a pílula renderizada — 'Mapa', divisória e 'N imóveis', com nome acessível", () => {
  const html = renderToStaticMarkup(h(PilulaMapaFlutuante, { n: 15, onAbrir: () => {} }));
  assert.match(html, /^<button/);
  assert.match(html, /type="button"/);
  assert.match(html, /data-testid="pilula-mapa-flutuante"/);
  assert.match(html, /aria-label="Ver os 15 imóveis no mapa"/);
  assert.match(html, /data-icone="Map"/, "ícone do mapa (o mesmo da pílula Mapa da fila)");
  const texto = html.replace(/<[^>]+>/g, "|").split("|").map((s) => s.trim()).filter(Boolean);
  assert.deepEqual(texto, ["Mapa", "15 imóveis"]);
  assert.match(html, /data-testid="pilula-mapa-contagem"[^>]*>15 imóveis</);
  assert.match(html, /aria-hidden="true"[^>]*data-testid="pilula-mapa-divisoria"|data-testid="pilula-mapa-divisoria"[^>]*aria-hidden="true"/);
  const um = renderToStaticMarkup(h(PilulaMapaFlutuante, { n: 1, onAbrir: () => {} }));
  assert.match(um, /aria-label="Ver o imóvel no mapa"/);
  assert.match(um, />1 imóvel</);
});

test("E1373-4: branca com contorno (mockup busca-card, decisão do Gerente 09/12), fixa no lugar do 'Lista', só abaixo do lg", () => {
  const html = renderToStaticMarkup(h(PilulaMapaFlutuante, { n: 4, onAbrir: () => {} }));
  const c = classes(html);
  for (const k of ["vn-lista-mapa", "fixed", "left-1/2", "-translate-x-1/2", "z-30", "bg-white", "border", "border-line", "text-ink", "hover:border-ink", "rounded-full", "shadow-flutuante", "lg:hidden", "h-12", "whitespace-nowrap"]) {
    assert.ok(c.includes(k), `falta a classe ${k}: ${c.join(" ")}`);
  }
  for (const k of ["bg-ink", "bg-forest", "text-white"]) assert.ok(!c.includes(k), `a pílula é branca, sem ${k}`);
  assert.match(html, /data-testid="pilula-mapa-divisoria"[^>]*class="[^"]*\bbg-line\b/, "divisória no cinza do contorno");
});

test("E1373-7: abaixo do lg só a pílula flutuante leva ao mapa — o botão Mapa da fila de filtros fica no computador", () => {
  const barra = fonteSemComentarios(readFileSync(new URL("./barra-pilulas.tsx", import.meta.url), "utf8"));
  const i = barra.indexOf('data-testid="pilula-mapa"');
  const chip = barra.slice(barra.lastIndexOf("<Chip", i), barra.indexOf(">", i));
  const cls = chip.match(/className="([^"]+)"/)![1].split(/\s+/);
  assert.ok(cls.includes("hidden") && cls.includes("lg:inline-flex"), cls.join(" "));
});

test("E1373-5: na busca, aparece pela regra e o toque abre a vista do mapa", () => {
  assert.match(busca, /import \{ PilulaMapaFlutuante \} from "@\/components\/busca\/pilula-mapa-flutuante";/);
  // Asserção alterada (E1405, 11/12): do mesmo módulo vem também faixaEstaPresa (a borda da faixa presa).
  assert.match(busca, /import \{ faixaEstaPresa, mostraPilulaMapa \} from "@\/lib\/busca\/pilula-mapa";/);
  // Asserção alterada (A16, 16/12): a pílula só aparece com o contador pronto (contagemOk), nunca com um número que depois muda.
  assert.match(
    busca,
    /\{contagemOk && mostraPilulaMapa\(\{ n: results\.length, mapaNoCelular \}\) && \(\s*<PilulaMapaFlutuante n=\{results\.length\} onAbrir=\{\(\) => setMapaNoCelular\(true\)\} \/>\s*\)\}/
  );
  assert.equal(busca.match(/<PilulaMapaFlutuante/g)?.length, 1);
  assert.match(busca, /\{mapaNoCelular && \(\s*<Button[^]*?data-testid="botao-lista-mapa"/, "o 'Lista' continua na vista do mapa");
});

test("E1373-6: no fim da página o rodapé fica acima da pílula (folga no celular, no tablet e no app)", () => {
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  const sel = 'html:not([data-app]) body:has(nav[aria-label="Navegação principal"]):has([data-testid="pilula-mapa-flutuante"]) .vn-rodape';
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(css, new RegExp(`@media \\(max-width: 1023px\\) \\{\\s*${esc} \\{\\s*padding-bottom: calc\\(1\\.5rem \\+ 3rem \\+ 1rem \\+ env\\(safe-area-inset-bottom, 0px\\)\\);`));
  assert.match(css, new RegExp(`@media \\(max-width: 767px\\) \\{\\s*${esc} \\{\\s*padding-bottom: calc\\(var\\(--altura-abas\\) \\+ 1rem \\+ 3rem \\+ 1rem \\+ env\\(safe-area-inset-bottom, 0px\\)\\);`));
  assert.match(css, /html\[data-app\] body:has\(\[data-testid="pilula-mapa-flutuante"\]\) \.vn-rodape \{\s*padding-bottom: calc\(var\(--altura-abas\) \+ 1rem \+ 3rem \+ 1rem/);
  // Vem DEPOIS da folga só das abas (mesma especificidade: a última ganha).
  assert.ok(css.lastIndexOf(sel) > css.indexOf(':not(:has([data-testid="fale-com-a-viva-raiz"])) .vn-rodape {'));
});
