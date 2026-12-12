import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { abasDoPapelPainel } from "../../src/config/abas-painel.ts";
import { blocoPrincipalDono } from "../../src/lib/painel/inicio-dono.ts";
import { abasDaBarraWeb } from "../../src/lib/nav-mobile.ts";

// Lab 891e28dd: t262 (avatar da Conta resolvido em 2 elementos), t265 (barra do visitante com 5) e t265/t266 (Início do
// dono novo) esperavam telas anteriores ao MENUS-5/PROP-6. Este teste prende as specs ao código atual.
const ler = (f: string) => readFileSync(`tests/e2e/specs/${f}`, "utf8");

// Asserção alterada (E1404, 11/12): o avatar do topo saiu do celular; a t262 procura a Conta na 6ª aba da barra de baixo
// (dentro da navegação principal, que o desktop não mostra) e nunca o avatar do topo.
test("t262: a Conta é procurada na aba da barra de baixo (o avatar do topo saiu do celular)", () => {
  const spec = ler("t262-detalhe-imovel-41.spec.ts");
  assert.doesNotMatch(spec, /conta-(morador|dono|parceiro)-celular/);
  assert.ok(spec.includes(`page.locator('nav[aria-label="Navegação principal"]').getByRole("link", { name: /Conta$/ })`));
  assert.ok((spec.match(/expect\(abaConta\(page\)\)\.toHaveAttribute\("href", "\/dashboard\/conta"\)/g) ?? []).length >= 4);
});

test("t265: a barra do visitante tem tantas abas quanto o morador sem contrato", () => {
  const n = abasDoPapelPainel("morador", { comContrato: false }).length;
  // E176 (D1): a "Estadia" do morador aparece sempre — 5 abas, com ou sem contrato.
  assert.equal(n, 5);
  // Asserção alterada (barra decidida — E1404, 11/12, e E1461, 12/12): no site a barra do visitante tem as 5 abas do
  // morador sem contrato + "Entrar" no fim (6). Antes: toHaveCount(5).
  assert.equal(abasDaBarraWeb("morador", { comContrato: false }, false).length, n + 1);
  assert.match(ler("t265-folga-fim-rodape.spec.ts"), /getByRole\("link"\)\)\.toHaveCount\(6\);\s*\n\s*await expect\(barraInferior\(page\)\.getByRole\("link"\)\.last\(\)\)\.toHaveAttribute\("href", "\/auth"\);\s*\n\s*\}\);\s*\n\s*\}\n\s*\}\);/);
});

test("t265/t266: o Início do dono novo é 'Anuncie seu primeiro imóvel' com o primário 'Anunciar meu imóvel'", () => {
  const bloco = blocoPrincipalDono({ temAnuncio: false, rascunho: null, decisoes: [], fotoAnuncio: null });
  assert.equal(bloco.titulo, "Anuncie seu primeiro imóvel");
  assert.equal(bloco.botao.rotulo, "Anunciar meu imóvel");
  for (const f of ["t265-folga-fim-rodape.spec.ts", "t266-painel-42.spec.ts"]) {
    const spec = ler(f);
    assert.ok(spec.includes("Anuncie seu primeiro imóvel"), f);
    assert.ok(spec.includes("Anunciar meu imóvel"), f);
    assert.doesNotMatch(spec, /toHaveText\(\/Cadastrar meu imóvel\/\)|name: "Nada pede sua decisão hoje"/, f);
  }
});
