/*
  E1471 F6+, tela 15 do mockup (Fechamento): a lista dos fechamentos abre com o subtítulo do mockup, palavra por palavra
  (os 4 passos por contrato já vieram no E1475).
  Roda: node --test src/lib/ferramentas/f6-tela15-fechamento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SUBTITULO_FECHOS } from "../fechamento/verificacoes-do-fecho.ts";

const CLIENTE = readFileSync(new URL("../../app/(dashboard)/dashboard/fechamento/closing-client.tsx", import.meta.url), "utf8");

test("F1: o subtítulo da lista é o do mockup e vem da constante", () => {
  assert.equal(SUBTITULO_FECHOS, "Verificação, garantia, entrega e contrato, num fluxo só, por contrato.");
  assert.match(CLIENTE, /vista === "lista" && fechos\)\s*return \(\s*<>\s*<PageTitle title="Fechamento" subtitle=\{SUBTITULO_FECHOS\} \/>/);
  assert.doesNotMatch(CLIENTE, /do que espera por você ao que já está fechado/);
});
