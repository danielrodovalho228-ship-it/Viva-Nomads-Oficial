import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Resíduo da varredura ampla: contagem ilegível nunca fura o limite em criarPedido. */
const fonte = readFileSync(new URL("./pedidos-actions.ts", import.meta.url), "utf8");
const i = fonte.search(/(export )?async function criarPedido\(/);
const f = fonte.slice(i, fonte.indexOf("\n}\n", i) + 2);

test("criarPedido: erro na contagem devolve 'tente de novo' antes do limite e da gravação", () => {
  assert.ok(i >= 0);
  // E1418 F2: a contagem é a de temVagaDePedido (o pausado conta 7 dias); a leitura que falha devolve null.
  const vaga = fonte.slice(fonte.indexOf("async function temVagaDePedido("), fonte.indexOf("\n}\n", fonte.indexOf("async function temVagaDePedido(")));
  assert.match(vaga, /if \(error\) return null;/);
  const g = f.indexOf("if (vaga === null) return { ok: false, error: \"Não foi possível conferir o limite agora. Tente de novo.\" };");
  assert.ok(g >= 0, "guarda da contagem");
  const teto = f.indexOf("if (!vaga) return");
  assert.ok(g < teto, "antes do limite");
  assert.ok(teto < f.indexOf('.insert({'), "antes da gravação");
});
