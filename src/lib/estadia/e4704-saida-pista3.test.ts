/*
  Pista 3, mordida do #4704 (check-in, tela 4: a conferência de saída), 13/12/2026. Os casos que faltavam:
   - a abertura da SAÍDA usa a janela da saída (não a da entrada) e o roteiro da saída usa a conferência da saída;
   - o prazo dito na abertura da saída vem de JANELA_SAIDA_HORAS (hoje 48, como a entrada: sem esta trava, a troca
     passaria calada);
   - a prévia da foto de saída solta o endereço local anterior (URL.revokeObjectURL).
  Roda: node --test src/lib/estadia/e4704-saida-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const ROTA = "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]";

test("P3-Q3: a abertura da saída usa a janela da saída", () => {
  assert.match(ler(`${ROTA}/page.tsx`), /janelaEncerrada: tipo === "saida" \? dados\.janelaSaidaEncerrada : dados\.janelaEntradaEncerrada,/);
});

test("P3-P7: o roteiro usa a conferência do tipo da rota (a da saída na saída)", () => {
  assert.match(ler(`${ROTA}/roteiro/page.tsx`), /const conf = dados\.conferencias\.find\(\(c\) => c\.tipo === tipo\) \?\? null;/);
});

test("P3-S3: as horas da saída vêm de JANELA_SAIDA_HORAS", () => {
  assert.match(ler("src/lib/estadia/abertura-conferencia.ts"), /const horas = saida \? JANELA_SAIDA_HORAS : JANELA_ENTRADA_HORAS;/);
});

test("P3-F3: a prévia da foto de saída solta o endereço local anterior", () => {
  assert.match(ler("src/components/estadia/form-item-comodo.tsx"), /if \(antiga\) URL\.revokeObjectURL\(antiga\);/);
});
