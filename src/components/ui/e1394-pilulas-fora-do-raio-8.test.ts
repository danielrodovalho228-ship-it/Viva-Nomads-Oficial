/*
  E1394 (ORDEM-DUET-2298) — a t244, item 8, exigia raio de 8 px de TODOS os [data-cta] da home, da busca, de cidades e
  de favoritos. As variantes em pílula (busca, chip, flutuante — button.tsx: "as ÚNICAS variantes em pill") também levam
  data-cta, e a pílula "Mapa | N imóveis" (PilulaMapaFlutuante, variante busca) só aparece quando os resultados
  carregam: o item 8 falhava 2 em 20 com o raio da pílula (redonda por desenho), não por defeito do produto.
  Cura: as variantes em pílula levam a marca data-pilula (vinda da variante, não de quem chama); o item 8 tira-as da
  varredura do raio 8 e confere-as à parte como pílulas (raio ≥ metade da altura). Os outros botões continuam com a
  mesma força: raio 8, peso 600, cor do padrão, sem sombra.
  Roda: node --test src/components/ui/e1394-pilulas-fora-do-raio-8.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);
const { createElement: h } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { Button, ButtonLink } = await import("./button.tsx");

const PILULAS = ["busca", "chip", "flutuante"] as const;
const COMUNS = ["primary", "secondary", "tertiary", "destructive", "inverse", "inverseSecondary", "night", "accent", "gold", "outline", "fim"] as const; // "fim": MU-7 (E1427), raio 12 mas não é pílula

test("P1 — as variantes em pílula levam data-pilula (Button e ButtonLink); a marca de CTA continua", () => {
  for (const variant of PILULAS) {
    for (const html of [renderToStaticMarkup(h(Button, { variant }, "x")), renderToStaticMarkup(h(ButtonLink, { variant, href: "/" }, "x"))]) {
      assert.match(html, /data-pilula=""/, `${variant}: ${html}`);
      assert.match(html, /data-cta=""/, `${variant}: continua marcada como botão`);
    }
  }
});

test("P2 — nenhum botão comum leva data-pilula (a exclusão não engole botões de raio 8)", () => {
  for (const variant of [...COMUNS, "ghost"] as const) {
    for (const html of [renderToStaticMarkup(h(Button, { variant }, "x")), renderToStaticMarkup(h(ButtonLink, { variant, href: "/" }, "x"))]) {
      assert.doesNotMatch(html, /data-pilula/, `${variant}: ${html}`);
    }
  }
  // Quem chama não liga nem desliga a marca por className: ela vem só da variante.
  assert.doesNotMatch(renderToStaticMarkup(h(Button, { variant: "primary", className: "rounded-full" }, "x")), /data-pilula/);
});

test("P3 — a pílula Mapa é da família (variante busca) e por isso sai do raio 8", () => {
  const p = readFileSync(join(process.cwd(), "src/components/busca/pilula-mapa-flutuante.tsx"), "utf8");
  assert.match(p, /<Button\s[^>]*variant="busca"/);
});

test("P4 — a t244 item 8: tira só [data-pilula] da varredura, mantém raio 8 / peso / cor / sem sombra, e confere as pílulas como pílulas", () => {
  const s = readFileSync(join(process.cwd(), "tests/e2e/specs/t244-fundacao-visual.spec.ts"), "utf8");
  const i = s.indexOf('test("8. botões das telas da matriz');
  const item8 = s.slice(i, s.indexOf('test("9.', i));
  assert.ok(i > 0 && item8.length > 0);
  assert.match(item8, /querySelectorAll<HTMLElement>\("\[data-cta\]"\)/);
  assert.match(item8, /pilula: el\.hasAttribute\("data-pilula"\)/, "a varredura lê a marca da variante");
  assert.match(item8, /for \(const b of lista\.filter\(\(x\) => !x\.pilula\)\) \{\s*expect\(b\.raio, [^)]*\)\.toBe\("8px"\);/);
  assert.match(item8, /expect\(b\.peso, [^)]*\)\.toBe\("600"\);/);
  assert.match(item8, /expect\(\[VERDE, BRANCO, "rgba\(0, 0, 0, 0\)"\], [^)]*\)\.toContain\(b\.fundo\);/);
  assert.match(item8, /expect\(b\.sombra, [^)]*\)\.toBe\("none"\);/);
  assert.match(item8, /for \(const b of lista\.filter\(\(x\) => x\.pilula\)\) \{\s*expect\(Number\.parseFloat\(b\.raio\), [^)]*\)\.toBeGreaterThanOrEqual\(b\.h \/ 2\);/);
  // nenhuma outra exclusão nova (por texto, testid, classe ou raio)
  assert.doesNotMatch(item8, /pilula-mapa|rounded-full|9999|classList/);
});
