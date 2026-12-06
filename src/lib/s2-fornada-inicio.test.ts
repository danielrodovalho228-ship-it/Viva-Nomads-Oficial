/*
  Fornada C da superfície 2 (página inicial, 06/12): aparência e texto, sem mudar a estrutura.
  Roda: node --test src/lib/s2-fornada-inicio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../app/(public)/page.tsx", import.meta.url), "utf8");
const atalhos = readFileSync(new URL("../components/home/atalhos-categoria.tsx", import.meta.url), "utf8");

const trecho = (fonte: string, de: string, ate: string) => fonte.slice(fonte.indexOf(de), fonte.indexOf(ate, fonte.indexOf(de)));

test("C1: títulos da home sem palavra sozinha na última linha (text-balance)", () => {
  const h1 = trecho(home, "<h1", "</h1>");
  assert.match(h1, /text-balance/);
  const h2s = [...home.matchAll(/<h2 className="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(h2s.length >= 6);
  for (const c of h2s) assert.match(c, /text-balance/, c);
  assert.match(trecho(atalhos, "<h2", ">"), /text-balance/);
});

test("C2: faixa de confiança alinhada no computador (ícone e texto à esquerda, centrados na coluna)", () => {
  const item = trecho(home, "function TrustItem", "\n}\n");
  assert.match(item, /sm:justify-center/);
  assert.match(item, /sm:text-left/);
  assert.match(item, /sm:h-5 sm:w-5/);
});

test("C3: perfis com o período sempre embaixo do título no celular", () => {
  const perfil = trecho(home, "{PERSONAS.map", "</h3>");
  assert.match(perfil, /<h3 className="w-full font-title text-xl font-semibold text-ink sm:w-auto">/);
});

test("C4–C6: textos do diferencial e do comparativo", () => {
  assert.match(home, /Pronto para morar e para trabalhar\s*<\/h2>/);
  assert.doesNotMatch(home, /se for o caso/);
  assert.match(home, /<Eyebrow>Para trabalhar<\/Eyebrow>/);
  assert.doesNotMatch(home, /O diferencial/);
  assert.match(home, /<Eyebrow light>Viva e outras plataformas<\/Eyebrow>/);
  assert.doesNotMatch(home, /Outra categoria/);
});
