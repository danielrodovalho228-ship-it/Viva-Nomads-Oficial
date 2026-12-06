/*
  E1265 (ORDEM-DUET 1462) — a guarda de imutabilidade do documento emitido. A 0374 refez a documentos_fiscais_imutavel a
  partir de uma forma antiga e perdeu a anulação e o envio (42501 na perna 6b, VN-000110). Esta trava estática prende:
   - a ÚLTIMA definição da função nas migrações deixa mudar o envio, o enviado_em e a anulação (anulado_em, anulado_motivo),
     e mantém a regra da anulação uma vez só e a do encerramento — uma migração futura que a refaça de uma cópia antiga
     cai aqui;
   - o aplicar-0376 é a migração, entre begin/commit, e regista-se com o nome;
   - o rollback repõe a função do aplicar-0374, letra a letra.
  A prova do comportamento é EXECUTADA: tests/e2e/specs/t1821-0376-documento-anula-e-envia-executada.spec.ts.
  Roda: node --test tests/migracoes/documentos-imutavel-0376.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const bloco = (t: string) => /create or replace function public\.documentos_fiscais_imutavel\(\)[\s\S]*?\n\$\$;/.exec(t)?.[0] ?? null;

test("a última definição da guarda nas migrações deixa o envio e a anulação, e mantém as regras", () => {
  const comAFuncao = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort().filter((f) => bloco(ler(`supabase/migrations/${f}`)));
  const ultima = comAFuncao.at(-1)!;
  assert.equal(ultima, "0376_documentos_imutavel_anulacao_e1265.sql");
  const f = bloco(ler(`supabase/migrations/${ultima}`))!;
  const lista = /to_jsonb\(new\) - array\[([^\]]*)\]/.exec(f)?.[1] ?? "";
  for (const c of ["enviado_em", "envio", "anulado_em", "anulado_motivo", "encerramento_contrato_id"]) assert.ok(lista.includes(`'${c}'`), `${c} pode mudar`);
  for (const c of ["numero", "valor", "hash", "pdf_path", "codigo_verificacao"]) assert.ok(!lista.includes(`'${c}'`), `${c} não muda`);
  assert.match(f, /old\.anulado_em is not null and \(new\.anulado_em, new\.anulado_motivo\) is distinct from \(old\.anulado_em, old\.anulado_motivo\)/, "a anulação uma vez só, sem desfazer");
  assert.match(f, /new\.encerramento_contrato_id is not null and new\.encerramento_contrato_id is distinct from old\.encerramento_contrato_id/, "o encerramento não troca");
  assert.match(f, /errcode = '42501'/);
});

test("o aplicar-0376 é a migração, idempotente entre begin/commit, e regista-se", () => {
  const a = ler("supabase/producao/aplicar-0376.sql");
  assert.match(a, /^begin;/m);
  assert.match(a.trim(), /commit;$/);
  assert.equal(bloco(a), bloco(ler("supabase/migrations/0376_documentos_imutavel_anulacao_e1265.sql")));
  assert.match(a, /select '20261129000376', '0376_documentos_imutavel_anulacao_e1265'\s+where not exists/);
});

test("o rollback repõe a função do aplicar-0374, letra a letra, e tira o registo", () => {
  const r = ler("supabase/producao/rollback/0376_rollback.sql");
  assert.equal(bloco(r), bloco(ler("supabase/producao/aplicar-0374.sql")));
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261129000376'/);
});
