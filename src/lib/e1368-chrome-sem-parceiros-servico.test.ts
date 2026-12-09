/*
  E1368 (decisão do Daniel, 09/12, coordenador validado; emenda do mesmo dia): o site público deixa de apontar para os
  parceiros de SERVIÇOS (limpeza, mudança, reparos). O cabeçalho (computador e celular, os dois montados de PUBLIC_NAV)
  e o rodapé de TODAS as páginas públicas já não têm link "Parceiros" nem nenhum destino de /parceiros que não seja a
  entrada do avaliador; a entrada do avaliador (/parceiros/avaliadores) FICA no cabeçalho e no rodapé.
  Os fluxos logados de parceiro e avaliador não mudam (não é este cromo).
  Roda: node --test src/lib/e1368-chrome-sem-parceiros-servico.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const constantes = ler("lib/constants.ts");
const nav = constantes.match(/export const PUBLIC_NAV = comPortasDePrecos\(\[([\s\S]*?)\] as/)![1];
const navbar = ler("components/layout/navbar.tsx");
const rodape = ler("components/layout/footer.tsx");

const AVALIADOR = "/parceiros/avaliadores";
/** Qualquer destino de /parceiros (a porta geral, a busca, fotógrafos, ativar, a página de um parceiro) menos o avaliador. */
const destinosParceiros = (s: string) => [...s.matchAll(/["'`](\/parceiros(?:\/[^"'`#?]*)?)/g)].map((m) => m[1]);

test("E1368 (a): o menu público não tem 'Parceiros' nem destino de serviços; tem a entrada do avaliador", () => {
  assert.doesNotMatch(nav, /label: "Parceiros"/);
  assert.deepEqual(destinosParceiros(nav), [AVALIADOR]);
  // O cabeçalho do computador e o do celular montam-se da mesma lista e não somam links próprios a /parceiros.
  assert.equal(navbar.match(/PUBLIC_NAV\.map/g)?.length, 2);
  assert.deepEqual(destinosParceiros(navbar), []);
});

test("E1368 (b): o rodapé não tem 'Parceiros' nem destino de serviços; tem a entrada do avaliador", () => {
  assert.doesNotMatch(rodape, />\s*Parceiros\s*</);
  assert.deepEqual(destinosParceiros(rodape), [AVALIADOR]);
});

test("E1368 (c): a entrada do avaliador no cromo leva à página do avaliador, que existe", () => {
  assert.match(nav, /\{ href: "\/parceiros\/avaliadores", label: "Avaliadores" \}/);
  assert.match(rodape, /<FooterLink href="\/parceiros\/avaliadores">Ser avaliador<\/FooterLink>/);
  assert.ok(ler("app/(public)/parceiros/avaliadores/page.tsx").length > 0);
});
