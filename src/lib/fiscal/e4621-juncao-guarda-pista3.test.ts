/*
  Pista 3, remordida do #4621 (cabeça c2d0661f1, junção com a main 6e0058568, que trouxe a guarda do código do #4719):
  dois mutantes vivos — a emissão dos recibos à espera posta ANTES da guarda do código (corre num pedido recusado) e a
  contagem da pendência trocada por 0 (a Conta nunca mostra a pendência com o documento lido). Estas travas prendem os dois.
  Roda: node --test src/lib/fiscal/e4621-juncao-guarda-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ACOES = fonteSemComentarios(readFileSync("src/lib/data/perfil-actions.ts", "utf8"));
const corpoDe = (nome: string) => {
  const ini = ACOES.indexOf(`export async function ${nome}(`);
  assert.ok(ini >= 0, `falta ${nome}`);
  const resto = ACOES.slice(ini);
  return resto.slice(0, resto.indexOf("\n}\n"));
};
const EMITIR = "after(() => emitirRecibosAEsperaDosDadosFiscais(user.id));";

test("P3-J1: salvarMeuDocumento só emite os recibos à espera depois da guarda do código e da gravação sem erro", () => {
  const c = corpoDe("salvarMeuDocumento");
  const guarda = c.indexOf("exigirCodigoDinheiro(");
  const erroGravar = c.indexOf('console.error("[salvarMeuDocumento]"');
  const emitir = c.indexOf(EMITIR);
  assert.ok(guarda >= 0 && erroGravar >= 0 && emitir >= 0, "guarda, erro da gravação e emissão presentes");
  assert.equal(c.split(EMITIR).length - 1, 1, "uma emissão só");
  assert.ok(guarda < emitir, "a emissão vem depois da guarda do código");
  assert.ok(erroGravar < emitir, "a emissão vem depois da gravação que não falhou");
});

test("P3-J2: a pendência da Conta é a contagem lida (o que falha vira 0), não um número fixo", () => {
  const c = corpoDe("getMeuDocumento");
  assert.match(c, /const \[p, nota, aEspera\] = await Promise\.all\(\[[^\]]*recibosAEsperaDosDadosFiscais\(admin, user\.id\)\.catch\(\(\) => null\)\]\);/);
  assert.match(c, /const recibosAEsperaDosDados = aEspera \?\? 0;/);
});
