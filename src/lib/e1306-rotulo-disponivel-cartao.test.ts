/*
  E1306 — o cartão da busca (e o cartão do pino no mapa) mostra o primeiro dia em que cabe a estadia mínima (ver e1306-data-que-cabe-a-estadia); a página do anúncio
  mostra "Disponível a partir de" calculado para a estadia mínima. O mesmo rótulo dizia duas coisas. Só o rótulo do cartão
  muda ("Livre a partir de …" / "Livre agora"); a data, o cálculo e a página ficam como estão.
  Roda: node --test src/lib/e1306-rotulo-disponivel-cartao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { modeloDoCartao, rotuloLivreNoCartao } from "./cartao-modelo.ts";
import { disponivelAPartirDe } from "./busca/disponibilidade.ts";
import { rotuloPreco } from "./cartao-preco.ts";
import { SAMPLE_PROPERTIES } from "./properties.ts";

const HOJE = new Date("2026-11-20T15:00:00Z");

test("E1306: data futura → 'Livre a partir de DD/MM/AAAA'; hoje ou passada → 'Livre agora'; sem data → nada", () => {
  assert.equal(rotuloLivreNoCartao({ availableFrom: "2027-01-15" }, HOJE), "Livre a partir de 15/01/2027");
  assert.equal(rotuloLivreNoCartao({ availableFrom: "2026-11-20" }, HOJE), "Livre agora");
  assert.equal(rotuloLivreNoCartao({ availableFrom: "2026-10-01" }, HOJE), "Livre agora");
  assert.equal(rotuloLivreNoCartao({ availableFrom: null }, HOJE), null);
  assert.equal(rotuloLivreNoCartao({ availableFrom: "lixo" }, HOJE), null);
});

test("E1306: o cartão nunca usa o rótulo da página ('Disponível a partir de'); sem bloqueio, a DATA é a de sempre", () => {
  for (const p of SAMPLE_PROPERTIES) {
    const m = modeloDoCartao(p, 1, HOJE);
    assert.doesNotMatch(m.disponivel ?? "", /^Disponível/, p.id);
    const data = disponivelAPartirDe(p.availableFrom, HOJE);
    if (data) assert.equal(m.disponivel, `Livre a partir de ${data}`, p.id);
  }
});

test("E1306: o rótulo partilhado não muda ('Disponível a partir de'); a página do anúncio passa a 'Livre a partir de' (L-382)", () => {
  assert.equal(rotuloPreco({ mensal: 1, disponivelEm: "2027-01-15", hoje: HOJE }).disponivel, "Disponível a partir de 15/01/2027");
  // MUDANÇA DECLARADA (Superfície 4, L-382 — decisão do Gerente de 07/12): a única linha da data na página do anúncio
  // (o cartão do preço) usa o rótulo dos cartões da busca.
  const pagina = readFileSync(new URL("../components/property/price-card.tsx", import.meta.url), "utf8");
  assert.match(pagina, /`Livre a partir de \$\{availableFrom\}`/);
});

test("E1306: o cartão do pino no mapa usa o mesmo rótulo do cartão da busca", () => {
  const pino = readFileSync(new URL("../components/busca/card-pin-mapa.tsx", import.meta.url), "utf8");
  assert.match(pino, /rotuloLivreNoCartao\(p\)/);
  assert.doesNotMatch(pino, /\{preco\.disponivel\}/);
});

test("E1306: o mini-cartão (favoritos, comparar) usa o mesmo rótulo do cartão da busca", () => {
  const mini = readFileSync(new URL("../components/property-mini-card.tsx", import.meta.url), "utf8");
  assert.match(mini, /disponivel: rotuloLivreNoCartao\(property\)/);
});
