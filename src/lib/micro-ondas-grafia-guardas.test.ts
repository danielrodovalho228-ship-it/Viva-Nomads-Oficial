/*
  Auditoria pública 03 do Astra (16/12/2026): a lista completa de comodidades do anúncio ("O imóvel e o que está incluso",
  Cozinha) dizia "Microondas". A grafia certa é "Micro-ondas" (Acordo Ortográfico: hífen antes de vogal igual).
  Trava: nenhum arquivo do src escreve "microondas" como palavra solta; a chave interna `cozinha_microondas` fica como está
  (o "_" a prende ao identificador, por isso o \b não a apanha).
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { SAMPLE_PROPERTIES } from "./properties.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const ESTE = new URL(import.meta.url).pathname;

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const c = join(dir, n);
    if (statSync(c).isDirectory()) return arquivos(c);
    return /\.(ts|tsx)$/.test(n) && c !== ESTE ? [c] : [];
  });
}

test("nenhum texto do src escreve «Microondas» sem hífen (a chave cozinha_microondas não conta)", () => {
  const achados: string[] = [];
  for (const f of arquivos(join(RAIZ, "src"))) {
    readFileSync(f, "utf8").split("\n").forEach((l, i) => {
      if (/\bmicroondas\b/i.test(l)) achados.push(`${relative(RAIZ, f)}:${i + 1}`);
    });
  }
  assert.deepEqual(achados, []);
});

test("os anúncios de exemplo dizem «Micro-ondas» na Cozinha", () => {
  const cozinhas = SAMPLE_PROPERTIES.flatMap((p) => (p.amenityGroups ?? []).filter((g) => g.category === "cozinha").flatMap((g) => g.items));
  assert.ok(cozinhas.filter((i) => i === "Micro-ondas").length >= 2, JSON.stringify(cozinhas));
});
