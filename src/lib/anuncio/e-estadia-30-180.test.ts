/*
  Estadia de 30 a 180 dias, trava da plataforma (decisão do Daniel, 11/12): a mínima não aceita menos de 30, a máxima
  não aceita mais de 180, em dias corridos (sem excepção para fevereiro). Provas: a regra pura nos dois limites, o texto
  dos mockups, e as três portas (assistente, editor, servidor) a usarem a mesma regra.
  Roda: node --test src/lib/anuncio/e-estadia-30-180.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  ESTADIA_MIN_DIAS, ESTADIA_MAX_DIAS, TEXTO_LIMITES_ESTADIA, ROTULO_MINIMA, ROTULO_MAXIMA,
  ERRO_MINIMA_ABAIXO, ERRO_MAXIMA_ACIMA, ERRO_MINIMA_ACIMA, ERRO_MAXIMA_MENOR, ERRO_DIAS_INTEIROS, erroLimitesEstadia,
} from "./estadia-limites.ts";
import { diasDaJanela, erroJanelaDisponivel } from "./periodo-disponivel.ts";

const raiz = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(raiz, p), "utf8"));

test("os limites são 30 e 180 dias", () => {
  assert.equal(ESTADIA_MIN_DIAS, 30);
  assert.equal(ESTADIA_MAX_DIAS, 180);
});

test("mínima: 29 recusa, 30 passa; 180 passa, 181 recusa", () => {
  assert.equal(erroLimitesEstadia(29), ERRO_MINIMA_ABAIXO);
  assert.equal(erroLimitesEstadia(1), ERRO_MINIMA_ABAIXO);
  assert.equal(erroLimitesEstadia(0), ERRO_MINIMA_ABAIXO);
  assert.equal(erroLimitesEstadia(""), ERRO_MINIMA_ABAIXO);
  assert.equal(erroLimitesEstadia(30), null);
  assert.equal(erroLimitesEstadia("30"), null);
  assert.equal(erroLimitesEstadia(180), null);
  assert.equal(erroLimitesEstadia(181), ERRO_MINIMA_ACIMA);
  assert.equal(erroLimitesEstadia(30.5), ERRO_DIAS_INTEIROS);
});

test("máxima: 180 passa, 181 recusa; vazia passa; abaixo da mínima recusa", () => {
  assert.equal(erroLimitesEstadia(30, 180), null);
  assert.equal(erroLimitesEstadia(30, "180"), null);
  assert.equal(erroLimitesEstadia(30, 181), ERRO_MAXIMA_ACIMA);
  assert.equal(erroLimitesEstadia(30, 365), ERRO_MAXIMA_ACIMA);
  assert.equal(erroLimitesEstadia(30, ""), null);
  assert.equal(erroLimitesEstadia(30, undefined), null);
  assert.equal(erroLimitesEstadia(30, null), null);
  assert.equal(erroLimitesEstadia(60, 0), null, "0 = sem máxima (o assistente manda Number(max) || undefined)");
  assert.equal(erroLimitesEstadia(undefined), ERRO_MINIMA_ABAIXO);
  assert.equal(erroLimitesEstadia("abc"), ERRO_MINIMA_ABAIXO);
  assert.equal(erroLimitesEstadia(60, 59), ERRO_MAXIMA_MENOR);
  assert.equal(erroLimitesEstadia(60, 60), null);
  assert.equal(erroLimitesEstadia(30, 90.5), ERRO_DIAS_INTEIROS);
});

test("contagem em dias, sem excepção para fevereiro: 30 dias valem 30 dias (o total proporcional não olha o mês)", () => {
  assert.match(TEXTO_LIMITES_ESTADIA, /^A estadia vai de 30 a 180 dias, contados em dias corridos \(fevereiro também: 30 dias são 30 dias\)\.$/);
  // Fevereiro de 2027 tem 28 dias: 01/02 → 02/03 são 29 dias (um "mês" não vale 30); 01/02 → 03/03 são 30.
  assert.equal(diasDaJanela("2027-02-01", "2027-03-02"), 29);
  assert.match(erroJanelaDisponivel("2027-02-01", "2027-03-02", ESTADIA_MIN_DIAS) ?? "", /são 29 dias — menos que a duração mínima de 30 dias/);
  assert.equal(erroJanelaDisponivel("2027-02-01", "2027-03-03", ESTADIA_MIN_DIAS), null);
  assert.equal(diasDaJanela("2028-02-01", "2028-03-02"), 30, "ano bissexto: 01/02 → 02/03 são 30 dias");
  assert.equal(ROTULO_MINIMA, "Estadia mínima (dias, de 30 a 180)");
  assert.equal(ROTULO_MAXIMA, "Estadia máxima (dias, até 180)");
});

test("o servidor recusa fora dos limites em createProperty e updateProperty (antes de gravar)", () => {
  const a = ler("src/lib/data/actions.ts");
  const n = (a.match(/const erroPrazo = erroLimitesEstadia\(input\.minPeriodDays, input\.maxPeriodDays\);\s*if \(erroPrazo\) return \{ ok: false, error: erroPrazo \};/g) ?? []).length;
  assert.equal(n, 2);
});

test("o editor: os campos com min 30 / max 180, o texto dos limites e a regra no salvar", () => {
  const e = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  assert.match(e, /min=\{ESTADIA_MIN_DIAS\}\s+max=\{ESTADIA_MAX_DIAS\}/);
  assert.match(e, /max=\{ESTADIA_MAX_DIAS\}[\s\S]{0,200}value=\{maxPeriod\}/);
  assert.match(e, /\{ROTULO_MINIMA\}/);
  assert.match(e, /\{ROTULO_MAXIMA\}/);
  assert.match(e, /data-testid="editor-limites-estadia">\{TEXTO_LIMITES_ESTADIA\}/);
  assert.match(e, /erroLimitesEstadia\(minPeriod, maxPeriod\)/);
});

test("o assistente: o texto dos limites na duração da estadia, os cartões dentro de 30–180, e a regra no publicar", () => {
  const p = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
  assert.match(p, /data-testid="limites-estadia">\{TEXTO_LIMITES_ESTADIA\}/);
  for (const m of p.matchAll(/\[((?:"\d+",?\s*)+)\]\.map\(\(d\) =>/g)) {
    for (const d of m[1].match(/\d+/g) ?? []) assert.ok(Number(d) >= 30 && Number(d) <= 180, `cartão de ${d} dias fora de 30–180`);
  }
  const pg = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pg, /const erroPrazo = erroLimitesEstadia\(minPeriod, maxPeriod\);/);
});
