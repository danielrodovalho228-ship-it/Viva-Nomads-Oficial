/*
  Pista 3 (#4579, cabeça 57f7f85f): o manifesto de HOJE nunca sai na poda de hoje, nem quando a cópia de hoje ainda não
  está em pasta nenhuma (o envio do dump falhou ou ainda não terminou): ele é a impressão digital da cópia que vem.
  Roda: node --test src/lib/backup/e2412-manifesto-de-hoje-pista3.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import { planoRetencao } from "./retencao.ts";

test("P3-H1 manifesto de hoje sem a cópia de hoje: fica; o de um dia passado sem cópia: sai", () => {
  const hoje = "2026-12-10";
  const diario = ["2026-12-08_2000.dump", "2026-12-09_2000.dump"];
  const plano = planoRetencao(hoje, { diario, semanal: [], mensal: [] }, ["2026-10-01.json", "2026-12-09.json", `${hoje}.json`], []);
  assert.ok(!plano.includes(`apagar-manifesto ${hoje}.json`), plano.join("\n"));
  assert.ok(!plano.includes("apagar-manifesto 2026-12-09.json"), "a cópia de ontem existe");
  assert.ok(plano.includes("apagar-manifesto 2026-10-01.json"), "sem cópia e passado: sai");
});
