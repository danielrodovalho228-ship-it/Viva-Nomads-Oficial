/*
  E1305 — a falha intermitente do teste da semente ("Unable to deserialize cloned data due to invalid or unsupported
  version", ~1 em 5 corridas no Node 22 com um gancho de carregamento). Causa provada pela Pista 3: o filho do
  `node --test` fala com o pai por mensagens v8 no stdout; um console.log no meio fica colado à mensagem anterior na
  mesma leitura do pipe, e o analisador do pai no Node 22.x lê os bytes 2..5 do texto como tamanho, COM SINAL (o "✓" tem
  0x93 no 3.º byte → tamanho negativo) e tenta desserializar o texto. O Node 24 corrige (>>> 0); o CI corre no 24, as
  sessões locais no 22. A varredura dos 2076 ficheiros de teste achou um só a escrever assim: este.
  Trava: o teste da semente, corrido como filho do executor, não escreve NADA no stdout fora das mensagens do protocolo.
  Roda: node --test tests/teste/e1305-semente-stdout-limpo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("E1305 — o stdout do filho do teste da semente é só protocolo (nenhum texto solto)", () => {
  const r = spawnSync(process.execPath, [...process.execArgv.filter((a) => !a.startsWith("--test")), "--no-warnings", "tests/teste/semente.test.ts"], {
    env: { ...process.env, NODE_TEST_CONTEXT: "child-v8" },
    maxBuffer: 64 * 1024 * 1024,
  });
  const b = r.stdout;
  assert.ok(b.length > 0, "o filho falou");
  const soltos: string[] = [];
  let mensagens = 0;
  for (let i = 0; i < b.length; ) {
    if (b[i] === 0xff && b[i + 1] === 0x0f) {
      i += 6 + b.readUInt32BE(i + 2);
      mensagens++;
      continue;
    }
    let j = b.indexOf(Buffer.from([0xff, 0x0f]), i);
    if (j < 0) j = b.length;
    soltos.push(b.subarray(i, j).toString("utf8"));
    i = j;
  }
  assert.ok(mensagens > 20, `mensagens do protocolo: ${mensagens}`);
  assert.deepEqual(soltos, [], "texto solto no stdout do filho");
});
