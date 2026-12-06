/**
 * E1301 (decisão do Daniel, ORDEM-DUET-1986): as personas da E2E da prévia vivem SÓ na base de TESTE.
 * O job "E2E da prévia" lia NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY dos segredos TESTES_SUPABASE_* (plural),
 * que não são os da base de teste; os segredos da base de teste são os TESTE_SUPABASE_* (singular), os mesmos que
 * semear-teste.yml, ler-caixa-teste.yml e aplicar-migracoes.yml já usam. A semente e o login das personas apontavam
 * assim para outra base que não a de teste.
 * Lê o yml como texto, recortando o job (o mesmo jeito do e2e-previa-serializada.test.ts) — sem dependência de YAML.
 * Roda: node --test src/lib/ci/e1301-previa-na-base-de-teste.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const yml = readFileSync(".github/workflows/e2e.yml", "utf8");
const jobE2e = yml.slice(yml.indexOf("\n  e2e:"), yml.indexOf("\n  prova-ao-vivo:"));

test("E1301 — a prévia lê a URL do Supabase do segredo da base de TESTE (TESTE_, singular)", () => {
  assert.match(jobE2e, /^ {6}NEXT_PUBLIC_SUPABASE_URL: \$\{\{ secrets\.TESTE_SUPABASE_URL \}\}$/m);
});

test("E1301 — a prévia semeia com a service role da base de TESTE (TESTE_, singular)", () => {
  assert.match(jobE2e, /^ {6}SUPABASE_SERVICE_ROLE_KEY: \$\{\{ secrets\.TESTE_SUPABASE_SERVICE_ROLE_KEY \}\}$/m);
});

test("E1301 — nenhum segredo TESTES_SUPABASE_* (plural) no fluxo da E2E", () => {
  assert.doesNotMatch(yml, /secrets\.TESTES_SUPABASE_/);
});
