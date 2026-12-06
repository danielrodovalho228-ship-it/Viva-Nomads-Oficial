/*
  Fornada C da superfície 2 (página inicial, 06/12): aparência e texto, sem mudar a estrutura.
  As travas conferem as CLASSES EXACTAS (o conjunto de classes do elemento), não texto solto no fonte:
  uma classe com o nome errado, com variante de tela ou com outra ao lado que a desfaça não passa (mordida da Pista 3).
  Roda: node --test src/lib/s2-fornada-inicio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../app/(public)/page.tsx", import.meta.url), "utf8");
const atalhos = readFileSync(new URL("../components/home/atalhos-categoria.tsx", import.meta.url), "utf8");

const trecho = (fonte: string, de: string, ate: string) => {
  const i = fonte.indexOf(de);
  assert.ok(i >= 0, `falta: ${de}`);
  return fonte.slice(i, fonte.indexOf(ate, i));
};
const classes = (c: string) => c.trim().split(/\s+/).sort();
/** Classes do primeiro elemento cuja abertura casa com `abertura` (ex.: "<h3", "<Icon") dentro de `fonte`. */
const classesDe = (fonte: string, abertura: string) => {
  const m = fonte.match(new RegExp(`${abertura}\\b[^>]*?className="([^"]+)"`));
  assert.ok(m, `falta a classe de ${abertura}`);
  return classes(m[1]);
};

// Tudo o que mexe na quebra de linha do texto: só "text-balance", sem variante de tela, pode ficar.
const QUEBRA = /^(?:[\w-]+:)*(?:text-(?:balance|pretty|wrap|nowrap)|whitespace-[\w-]+|break-[\w-]+|\[text-wrap:[^\]]*\])$/;

function equilibrado(c: string[], onde: string) {
  assert.ok(c.includes("text-balance"), `${onde}: falta text-balance exacto`);
  const outras = c.filter((x) => QUEBRA.test(x) && x !== "text-balance");
  assert.deepEqual(outras, [], `${onde}: classe que desfaz ou condiciona o equilíbrio`);
}

test("C1: títulos da home equilibrados em todas as larguras (text-balance exacto, sem variante nem classe que o desfaça)", () => {
  const h2s = [...home.matchAll(/<h2\b[^>]*?className="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(h2s.length, 6, "os 6 títulos de seção da página");
  h2s.forEach((c, i) => equilibrado(classes(c), `h2 #${i + 1}`));
  equilibrado(classesDe(home, "<h1"), "h1");
  equilibrado(classesDe(atalhos, "<h2"), "h2 dos atalhos");
});

test("C2: faixa de confiança — classes exactas do item e do ícone", () => {
  const item = trecho(home, "function TrustItem", "\n}\n");
  assert.deepEqual(
    classesDe(item, "<span"),
    classes("flex flex-col items-center gap-2 text-center text-xs text-ink sm:flex-row sm:justify-center sm:gap-2 sm:text-left sm:text-sm"),
  );
  assert.deepEqual(classesDe(item, "<Icon"), classes("h-6 w-6 shrink-0 text-ink sm:h-5 sm:w-5"));
});

test("C3: perfis — a linha do título pode quebrar e o título ocupa a linha no celular", () => {
  const perfil = trecho(home, "{PERSONAS.map", "</h3>");
  const linha = perfil.slice(perfil.lastIndexOf("<div", perfil.indexOf("<h3")));
  assert.deepEqual(classesDe(linha, "<div"), classes("flex flex-wrap items-center gap-3"));
  assert.deepEqual(classesDe(perfil, "<h3"), classes("w-full font-title text-xl font-semibold text-ink sm:w-auto"));
});

test("C4–C6: textos do bloco de trabalho e do comparativo", () => {
  assert.match(home, /Pronto para morar e para trabalhar\s*<\/h2>/);
  assert.doesNotMatch(home, /se for o caso/i);
  assert.match(home, /<Eyebrow>Para trabalhar<\/Eyebrow>/);
  assert.doesNotMatch(home, /O diferencial/i);
  assert.doesNotMatch(home, /Outra\s+categoria/i);
  const comparativo = trecho(home, "COMPARATIVO (tabela)", "</section>");
  const sobretitulos = [...comparativo.matchAll(/<Eyebrow\b[^>]*>([^<]*)<\/Eyebrow>/g)].map((m) => m[1]);
  assert.deepEqual(sobretitulos, ["Viva e outras plataformas"], "um só sobretítulo no comparativo");
  assert.match(comparativo, /<Eyebrow light>Viva e outras plataformas<\/Eyebrow>/);
});
