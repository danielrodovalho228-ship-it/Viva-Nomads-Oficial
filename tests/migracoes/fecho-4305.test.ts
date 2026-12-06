/*
  Fecho da Pista 3 (mordida do PR 4305, P10, cabeça 36137be66). A garantia "não existe pagamento por confirmar num
  contrato sem as duas assinaturas" assenta nas políticas (Q1–Q3 e a t1833) — mas uma função com permissões de definidor
  passa ao lado das políticas, e o RLS desligado tira-as todas. Sem estas travas, três mudanças passavam com tudo verde
  (só a lista congelada de migrações reparava, e essa atualiza-se em qualquer migração legítima):
    Q4  as funções de definidor que ESCREVEM em pagamentos_bloco são exactamente as conhecidas (hoje, só anular_pagamento,
        do servidor) — uma nova que insira pagamentos (e possa ser chamada por uma pessoa) obriga a rever a garantia;
    Q5  nenhuma função de definidor mexe nas assinaturas do contrato (uma assinatura não se desfaz, nem por função);
    Q6  o RLS de contratos e de pagamentos_bloco nunca é desligado depois de ligado.
  Roda: node --test tests/migracoes/fecho-4305.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { estadoDoRepositorio } from "../../scripts/migracoes/base-declarada.mjs";

const funcoes = [...(estadoDoRepositorio({ extras: ["supabase/lab/alinhar-producao.sql"] }).funcoes as Map<string, { norm: string }>).entries()]
  .map(([id, f]) => ({ id, t: String(f.norm).toLowerCase() }))
  .filter((f) => /security definer/.test(f.t));

test("Q4 — as funções de definidor que escrevem em pagamentos_bloco são só as conhecidas (do servidor)", () => {
  const escrevem = funcoes.filter((f) => /(insert\s+into|update|delete\s+from)\s+(public\.)?pagamentos_bloco\b/.test(f.t)).map((f) => f.id).sort();
  assert.deepEqual(escrevem, ["public.anular_pagamento(uuid, text, uuid, text, text)"]);
});

test("Q5 — nenhuma função de definidor mexe nas assinaturas do contrato", () => {
  assert.deepEqual(funcoes.filter((f) => /assinado_(proprietario|inquilino)_em\s*=/.test(f.t)).map((f) => f.id), []);
});

test("Q6 — o RLS de contratos e de pagamentos_bloco nunca é desligado", () => {
  const pasta = "supabase/migrations";
  const desliga: string[] = [];
  for (const f of readdirSync(pasta).filter((x) => /^\d{4}_.*\.sql$/.test(x))) {
    const sql = readFileSync(join(pasta, f), "utf8").split("\n").map((l) => l.replace(/--.*$/, "")).join("\n").toLowerCase();
    if (/alter\s+table\s+(if\s+exists\s+)?(only\s+)?(public\.)?(contratos|pagamentos_bloco)\s+(disable|no\s+force)\s+row\s+level\s+security/.test(sql)) desliga.push(f);
  }
  assert.deepEqual(desliga, []);
});
