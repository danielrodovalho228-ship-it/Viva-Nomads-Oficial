/*
  E1271 — o fecho do W6 (mordida da Pista 3 ao PR 4289, head 2575df96e): a CLI da trava no modo --so-host (o do
  PREPARAR) também recusa um TESTE_SUPABASE_DB_URL com espaço ou quebra de linha nas pontas. O P5 só testava a função;
  aqui corre-se a CLI, como o workflow, e confere-se a saída: código ≠ 0, o segredo nomeado, nenhuma parte do valor.
  Roda: node --test tests/teste/fecho-w6.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const SENHA = "senhaSecretaW6";
const REF = "refteste123";
const HOST = "aws-2-us-east-1.pooler.supabase.com";
const limpo = `postgresql://postgres.${REF}:${SENHA}@${HOST}:5432/postgres`;
const producao = "postgresql://postgres.refprod456:outra@aws-0-us-east-1.pooler.supabase.com:5432/postgres";
const correr = (url: string) =>
  spawnSync(process.execPath, ["scripts/teste/trava-esteira.mjs", "--so-host"], {
    env: { PATH: process.env.PATH ?? "", SUPABASE_DB_URL: producao, TESTE_SUPABASE_DB_URL: url } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
  });

test("W6 — a CLI --so-host com o valor limpo passa", () => {
  const r = correr(limpo);
  assert.equal(r.status, 0, r.stderr);
});

test("W6 — a CLI --so-host com quebra de linha (Unix ou Windows) ou espaço nas pontas: vermelho, nomeia o segredo, não mostra o valor", () => {
  for (const sujo of [`${limpo}\n`, `${limpo}\r\n`, ` ${limpo}`, `${limpo} `]) {
    const r = correr(sujo);
    const saida = `${r.stdout}\n${r.stderr}`;
    assert.notEqual(r.status, 0, JSON.stringify(sujo.slice(-2)));
    assert.match(r.stderr, /::error::.*TESTE_SUPABASE_DB_URL.*espaço ou quebra de linha/);
    for (const parte of [SENHA, REF, HOST]) assert.ok(!saida.includes(parte), `a saída mostra ${parte}`);
  }
});
