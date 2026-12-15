/*
  E1458 · A, ronda do Gerente: a caução diz a verdade de hoje em todo o lado, com a constante pública regulada
  (CAUCAO_FRASE, src/lib/faixas.ts). O "guardada na Viva" do mockup não está no ar e não entra: hoje a caução é paga
  direto ao proprietário e a Viva não recebe nem segura esse dinheiro.
  Roda: node --test --experimental-strip-types src/lib/pix-morador/e1458-caucao-regulada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CAUCAO_FRASE } from "../faixas.ts";
import { textoDoDocumento } from "./pix.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const PASTAS = ["src/lib/pix-morador", "src/components/pix-morador"];
const fontes = PASTAS.flatMap((d) =>
  readdirSync(join(RAIZ, d))
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .map((f) => ({ f: `${d}/${f}`, t: fonteSemComentarios(readFileSync(join(RAIZ, d, f), "utf8")) })),
);

test("CR-1: com caução, o recibo do Pix diz a frase regulada, tal e qual", () => {
  const t = textoDoDocumento(4100);
  assert.ok(t.endsWith(` ${CAUCAO_FRASE}`), t);
  assert.doesNotMatch(t, /guardad|na Viva e volta|check-out/i);
});

test("CR-2: sem caução, nada de caução no texto", () => {
  assert.doesNotMatch(textoDoDocumento(0), /cau[çc][ãa]o/i);
});

test("CR-3: o Pix lê a frase da constante, nunca a escreve à mão", () => {
  const pix = fontes.find((x) => x.f.endsWith("pix-morador/pix.ts"))!.t;
  assert.match(pix, /import \{[^}]*\bCAUCAO_FRASE\b[^}]*\} from "\.\.\/faixas\.ts"/);
  for (const { f, t } of fontes) {
    assert.doesNotMatch(t, /guardada na Viva|fica na Viva|Viva guarda|Viva segura/i, f);
    assert.doesNotMatch(t, /paga direto ao proprietário/, `${f}: a frase vem de CAUCAO_FRASE`);
  }
});
