/*
  E1290 (ORDEM-DUET 1638, caminho (b)): a variável PRODUCAO_SUPABASE_HOST pode vir na forma do anfitrião do banco,
  "db.<ref>.supabase.co". A deriva de 02/12 saiu vermelha por isso (não extraía a referência), e as duas guardas (semente
  e leitor da caixa) comparavam o anfitrião inteiro — "db.<ref>.supabase.co" ≠ "<ref>.supabase.co" — e deixavam passar
  o projeto de produção. Não se corrige o valor da variável (caminho (a)): corrige-se a classe. A guarda de anfitrião
  única e a deriva extraem a REFERÊNCIA do projeto, com ou sem o prefixo "db.".
    R1  refDoAnfitriao: "<ref>.supabase.co" e "db.<ref>.supabase.co", em qualquer forma (esquema, porta, barra, maiúsculas,
        ponto final) → <ref>; fora do supabase.co, vazio ou inválido → null;
    R2  mesmoAnfitriao: o endereço do projeto e o anfitrião "db." do mesmo projeto são o mesmo; projetos diferentes não;
    H7  executado: a semente e o leitor recusam o projeto de produção escrito como "db.<ref>.supabase.co" (em qualquer forma);
    R4  executado: a deriva de produção, com a variável na forma "db.", lê a config do projeto certo (um só GET, ao <ref>).
  Roda: node --test tests/teste/e1290-ref-db.test.ts
*/
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import * as guarda from "../../scripts/teste/guarda-anfitriao.mjs";
import { travaDaSemente } from "../../scripts/teste/elenco.mjs";
import { travaDoLeitor } from "../../scripts/teste/ler-caixa.mjs";

const refDoAnfitriao = (guarda as unknown as { refDoAnfitriao?: (v: unknown) => string | null }).refDoAnfitriao;

test("R1 — refDoAnfitriao: a referência do projeto, com ou sem o prefixo db.", () => {
  assert.equal(typeof refDoAnfitriao, "function", "refDoAnfitriao existe na guarda única");
  for (const v of ["prodref.supabase.co", "db.prodref.supabase.co", "https://db.prodref.supabase.co", "https://db.PRODREF.supabase.co:5432/", " db.prodref.supabase.co.\n", "postgres://db.prodref.supabase.co:5432/postgres", "https://prodref.supabase.co/rest/v1"]) {
    assert.equal(refDoAnfitriao!(v), "prodref", JSON.stringify(v));
  }
  for (const v of ["", "   ", null, undefined, "supabase.co", "db.supabase.co", "prodref.supabase.com", "prodref.supabase.co.evil.com", "x.db.prodref.supabase.co", "::::",
    // Apertado depois do produto (declarado — o mutante "qualquer prefixo" sobrevivia): só o prefixo db. conta.
    "api.prodref.supabase.co", "dbx.prodref.supabase.co"]) {
    assert.equal(refDoAnfitriao!(v), null, JSON.stringify(v));
  }
});

test("R2 — mesmoAnfitriao: o endereço do projeto e o anfitrião db. do mesmo projeto são o mesmo", () => {
  assert.equal(guarda.mesmoAnfitriao("https://prodref.supabase.co", "db.prodref.supabase.co"), true);
  assert.equal(guarda.mesmoAnfitriao("https://prodref.supabase.co", "https://DB.prodref.supabase.co:5432/"), true);
  assert.equal(guarda.mesmoAnfitriao("https://testref.supabase.co", "db.prodref.supabase.co"), false);
  assert.equal(guarda.mesmoAnfitriao("https://db.testref.supabase.co", "prodref.supabase.co"), false);
  assert.equal(guarda.mesmoAnfitriao("", "db.prodref.supabase.co"), false);
});

const base = { TESTE_SENHA: "x".repeat(16), TESTE_SUPABASE_SERVICE_ROLE_KEY: "k" };

test("H7 — executado: a semente e o leitor recusam o projeto de produção escrito como db.<ref>.supabase.co", () => {
  for (const producao of ["db.prodref.supabase.co", "https://db.prodref.supabase.co:5432/", "DB.PRODREF.SUPABASE.CO", "db.prodref.supabase.co."]) {
    const env = { ...base, TESTE_SUPABASE_URL: "https://prodref.supabase.co", PRODUCAO_SUPABASE_HOST: producao };
    assert.ok(travaDaSemente(env).some((e) => /é o de produção: recusado/.test(e)), `a semente, com ${producao}: ${JSON.stringify(travaDaSemente(env))}`);
    assert.ok(travaDoLeitor(env).some((e) => /aponta para o banco de produção: recusado/.test(e)), `o leitor, com ${producao}: ${JSON.stringify(travaDoLeitor(env))}`);
  }
  const certo = { ...base, TESTE_SUPABASE_URL: "https://testref.supabase.co", PRODUCAO_SUPABASE_HOST: "db.prodref.supabase.co" };
  assert.deepEqual(travaDaSemente(certo), [], "o banco de testes, com a variável de produção na forma db.: passa");
  assert.deepEqual(travaDoLeitor(certo), []);
});

test("R4 — executado: a deriva de produção, com a variável na forma db., lê a config do projeto certo", () => {
  const d = mkdtempSync(join(tmpdir(), "e1290-"));
  after(() => rmSync(d, { recursive: true, force: true })); // E1347: a pasta temporária sai no fim
  writeFileSync(join(d, "c.json"), JSON.stringify({ status: 200, corpo: { mailer_otp_length: 6 } }));
  writeFileSync(join(d, "p.jsonl"), "");
  const r = spawnSync(process.execPath, ["--import", "./tests/teste/fecho-4304-rede-falsa.mjs", "scripts/teste/deriva-codigo.mjs", "producao"], {
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", REDE_FALSA: join(d, "c.json"), REDE_PEDIDOS: join(d, "p.jsonl"), PRODUCAO_SUPABASE_HOST: "db.prodref123.supabase.co", SUPABASE_ACCESS_TOKEN: "token-falso-e1290" } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 30000,
  });
  const pedidos = readFileSync(join(d, "p.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as { url: string; metodo: string });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(pedidos.map((p) => [p.metodo, p.url]), [["GET", "https://api.supabase.com/v1/projects/prodref123/config/auth"]]);
  assert.match(r.stdout, /✓ o código de acesso em produção tem 6 dígitos/);
});
