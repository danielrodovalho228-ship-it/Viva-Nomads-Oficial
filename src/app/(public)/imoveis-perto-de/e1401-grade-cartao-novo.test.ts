/*
  E1401 (regressão do #4468, provada pela Pista 3) — a grade de "Imóveis perto de um destino" segue o cartão novo como
  a /buscar (E1358): grade com items-start (cada cartão com a própria altura), item min-w-0 (o título numa linha não
  alarga o item: 283–287 px além da margem a 390) e sem o invólucro h-full/min-h-0 do cartão antigo.
  Trava E2E: t1412, t1440, t1462 (varredura da página, 390 e 1280).
  Roda: node --experimental-strip-types --test "src/app/(public)/imoveis-perto-de/e1401-grade-cartao-novo.test.ts"
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pagina = readFileSync(new URL("./[slug]/page.tsx", import.meta.url), "utf8");
const busca = readFileSync(new URL("../buscar/search-client.tsx", import.meta.url), "utf8");
const classes = (src: string, testid: string) => {
  const m = src.match(new RegExp(`className="([^"]*)"[^>]*data-testid="${testid}"|data-testid="${testid}"[^>]*className="([^"]*)"`));
  return (m?.[1] ?? m?.[2] ?? "").split(/\s+/);
};

test("a grade dos anúncios declara items-start, como a grade da /buscar", () => {
  assert.ok(classes(busca, "grade-resultados").includes("items-start"), "referência: a /buscar tem items-start");
  const g = classes(pagina, "perto-de-anuncios");
  assert.ok(g.includes("grid"), "a grade existe");
  assert.ok(g.includes("items-start"), `a grade de perto-de tem items-start (tem: ${g.join(" ")})`);
  assert.ok(!g.includes("auto-rows-fr"), "sem auto-rows-fr (esticava as linhas)");
});

test("o item da grade é min-w-0 e sem h-full (o cartão novo não alarga nem estica)", () => {
  const c = classes(pagina, "perto-de-cartao");
  assert.ok(c.includes("min-w-0"), `item com min-w-0 (tem: ${c.join(" ")})`);
  assert.ok(c.includes("flex") && c.includes("flex-col"), "item em coluna (cartão e o tempo embaixo)");
  assert.ok(!c.includes("h-full"), "sem h-full no item");
});

test("o cartão entra direto no item, sem o invólucro min-h-0 flex-1 do cartão antigo", () => {
  const bloco = pagina.slice(pagina.indexOf('data-testid="perto-de-anuncios"'), pagina.indexOf("</div>\n            <p className=\"mt-12"));
  assert.ok(bloco.includes("<PropertyCard"), "o cartão está na grade");
  assert.ok(!/min-h-0 flex-1/.test(bloco), "sem o invólucro min-h-0 flex-1");
});
