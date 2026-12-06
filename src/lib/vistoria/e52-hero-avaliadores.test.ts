/* E52 — o topo da página de avaliadores (/parceiros/avaliadores).
   E1291 (ESPEC-E1291 v5, R1): o topo passa a CLARO, com o texto à esquerda e a foto à direita; já não usa o BannerTopo
   (que só tem o degradê escuro), o rótulo "Parceiros" sai (o mockup não o mostra) e o botão do topo passa a CHEIO.
   Asserção alterada e declarada no PR do E1291.
   Roda: node --test src/lib/vistoria/e52-hero-avaliadores.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const PAGINA = "src/app/(public)/parceiros/avaliadores/page.tsx";

test("E52/E1291: topo claro com foto do acervo, h1 único e o Pedir credenciamento cheio no topo", () => {
  const c = readFileSync(PAGINA, "utf8");
  const topo = c.match(/<section[^>]*data-testid="topo-avaliadores"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(topo, "a página abre com o topo topo-avaliadores");
  assert.doesNotMatch(c, /<BannerTopo/);
  assert.doesNotMatch(topo, /bg-night|bg-forest|text-white/, "o topo é claro");
  const foto = topo.match(/src="([^"]+)"/)![1];
  assert.ok(existsSync(`public${foto}`), `foto do acervo: ${foto}`);
  assert.match(topo, /alt="[^"]{10,}"/);
  assert.match(topo, /<h1[^>]*>Seja avaliador credenciado<\/h1>/);
  assert.match(topo, /<ButtonLink href=\{PEDIR\} variant="primary" size="lg"[^>]*data-testid="pedir-credenciamento"/);
  // O título não se repete fora do topo (um h1 só).
  assert.doesNotMatch(c.replace(topo, ""), /<h1\b/);
});
