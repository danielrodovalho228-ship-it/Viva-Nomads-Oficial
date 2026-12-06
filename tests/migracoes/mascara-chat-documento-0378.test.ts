/*
  Roda: node --test tests/migracoes/mascara-chat-documento-0378.test.ts
  0378 (E1283): a máscara do chat respeita o número de documento. Só LÊ o texto (o complemento barato); a prova que
  afirma o comportamento é a EXECUTADA, a t1831 (tests/e2e/fixtures/prova-0378.ts). Aqui: a lista de prefixos da 0378 é
  EXACTAMENTE a dos prefixos de contador de PREFIXOS (a fonte única da guarda do servidor) — sem ela, um prefixo novo
  ficaria protegido na tela e mascarado no banco outra vez.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PREFIXOS } from "../../src/lib/fiscal/prefixos.ts";

const CONTADOR = Object.entries(PREFIXOS).filter(([, r]) => typeof r.numeracao === "object").map(([p]) => p);
const lerPrefixos = (s: string) => /\\m\(([A-Z|]+)\)-\(20\\d\{2\}\)-\(\\d\+\)\\M/.exec(s)?.[1].split("|") ?? [];

test("a lista de prefixos da 0378 (migração e aplicar) é a dos prefixos de contador de PREFIXOS", () => {
  for (const f of ["supabase/migrations/0378_mascara_chat_documento_e1283.sql", "supabase/producao/aplicar-0378.sql"]) {
    assert.deepEqual(lerPrefixos(readFileSync(f, "utf8")).sort(), [...CONTADOR].sort(), f);
  }
});

test("a 0378 declara a base (0287) e o único chamador (o gatilho das mensagens)", () => {
  const m = readFileSync("supabase/migrations/0378_mascara_chat_documento_e1283.sql", "utf8");
  assert.match(m, /-- base: public\.mask_contact\(text\) ← 0287 sha256:4f4a4c3d009c/);
  assert.match(m, /-- chamadores: public\.mask_contact\(text\) ← trg_mask_body/);
});

test("o rollback repõe a mask_contact da 0287 e tira o registo; o aplicar regista-se uma vez", () => {
  const rb = readFileSync("supabase/producao/rollback/0378_rollback.sql", "utf8");
  const m0287 = readFileSync("supabase/migrations/0287_mensagens_protecoes_leitura.sql", "utf8");
  const i = m0287.indexOf("create or replace function public.mask_contact");
  assert.ok(rb.includes(m0287.slice(i, m0287.indexOf("$$;", i) + 3)), "o corpo da 0287, tal qual");
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261201000378';/);
  const ap = readFileSync("supabase/producao/aplicar-0378.sql", "utf8");
  assert.match(ap, /select '20261201000378', '0378_mascara_chat_documento_e1283'\s+where not exists/);
});
