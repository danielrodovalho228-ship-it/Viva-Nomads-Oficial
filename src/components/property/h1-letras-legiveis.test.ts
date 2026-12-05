/*
  H1 (auditoria Hallmark das páginas públicas, 05/12; era o R4): na página do anúncio, as letras dos dias da semana do
  calendário estavam a 10 px (texto funcional abaixo de 11) e o aviso de anúncio de exemplo da barra fixa do telemóvel a
  11 px (texto corrido abaixo de 12). Passam a 12 px (text-xs), o piso da regra 75.
  Roda: node --test src/components/property/h1-letras-legiveis.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const calendario = ler("./availability-calendar.tsx");
const barra = ler("./barra-fixa-celular.tsx");
/** Tamanho de letra abaixo de 12 px escrito à mão (text-[10px], text-[11px], text-[0.6875rem]…). */
const PEQUENO = /text-\[(?:(?:[0-9]|1[01])(?:\.\d+)?px|0?\.(?:[0-6]\d*)rem)\]/;

test("as letras dos dias da semana do calendário ficam a 12 px (text-xs), em todas as larguras", () => {
  const i = calendario.indexOf("{DIAS.map(");
  const linha = calendario.slice(calendario.lastIndexOf("<div", i), i);
  assert.match(linha, /className="grid grid-cols-7 gap-1 text-center text-xs text-muted"/);
  assert.doesNotMatch(calendario, PEQUENO);
});

test("o aviso de anúncio de exemplo e a frase sob o botão, na barra fixa, ficam a 12 px (text-xs)", () => {
  assert.match(barra, /<p data-testid="barra-demo" className="text-xs leading-snug text-muted">/);
  // A mesma regra no mesmo ficheiro: a frase de tranquilidade sob o botão (só nos anúncios reais) também estava a 11 px.
  assert.match(barra, /<p data-testid="barra-cta-frase" className="mt-1 text-xs leading-snug text-muted">/);
  assert.doesNotMatch(barra, PEQUENO);
});

test("o detector de letra pequena apanha 10 e 11 px e deixa passar text-xs e 12 px", () => {
  assert.ok(PEQUENO.test("text-[10px]") && PEQUENO.test("text-[11px]") && PEQUENO.test("text-[0.6875rem]"));
  assert.ok(!PEQUENO.test("text-xs") && !PEQUENO.test("text-[12px]") && !PEQUENO.test("text-[13px]"));
});
