/*
  Fecho da Pista 3 (mordida do PR 4298, E1282, cabeça bf2bc50cb). A CLI do leitor corre DE VERDADE (spawnSync), com o
  cliente Supabase verdadeiro e uma API de Storage falsa por --import (tests/teste/fecho-4298-caixa-falsa.mjs, sem rede).
  F-L3: com o host de produção, a CLI sai ≠ 0 SEM nenhum pedido à rede (antes só se via a saída ≠ 0, que a falha de rede também dá).
  F-L14: o porto real usa a chave de serviço, lê lab-caixa/email (o serviço por omissão), segue o destinatário e a
         quantidade pedidos, lê para lá da primeira página, e a falha do Storage sai ≠ 0.
  F-L12: o registo não traz a chave de serviço.
  F-L13: com a caixa vazia, o registo diz-o (nunca uma saída muda).
  F-Y: o workflow lido como YAML (js-yaml): só workflow_dispatch; todos os segredos, em qualquer grafia, são de TESTE;
       nenhum passo engole o erro (continue-on-error, "|| true", "|| :", "; true").
  F-W: o script não escreve no Storage (sem comentários, ponto e colchete).
  Roda: node --test tests/teste/fecho-4298.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import yaml from "js-yaml";
import { fonteSemComentarios } from "../../src/lib/fonte-sem-comentarios.ts";

const CHAVE = "chave-de-servico-falsa-e1282";
const PARA = "ana.souza@teste.vivanomads.test";
const envio = (em: string, para: string, corpo: string) => ({ name: `${em}-abcd1234.json`, corpo: JSON.stringify({ servico: "email", em, para, assunto: "Seu código de acesso", corpo }) });

function corre(cenario: unknown, env: Record<string, string> = {}) {
  const d = mkdtempSync(join(tmpdir(), "f4298-"));
  writeFileSync(join(d, "c.json"), JSON.stringify(cenario));
  writeFileSync(join(d, "p.jsonl"), "");
  const r = spawnSync(process.execPath, ["--import", "./tests/teste/fecho-4298-caixa-falsa.mjs", "scripts/teste/ler-caixa.mjs"], {
    env: { PATH: process.env.PATH ?? "", TESTE_SUPABASE_URL: "https://teste123.supabase.co", PRODUCAO_SUPABASE_HOST: "prod456.supabase.co", TESTE_SUPABASE_SERVICE_ROLE_KEY: CHAVE, CAIXA_FALSA: join(d, "c.json"), CAIXA_PEDIDOS: join(d, "p.jsonl"), ...env } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 30000,
  });
  const pedidos = readFileSync(join(d, "p.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  return { ...r, saida: r.stdout + r.stderr, pedidos };
}

test("F-L3: com o host de produção, a CLI sai ≠ 0 e não faz NENHUM pedido à rede", () => {
  const r = corre({ baldes: {} }, { TESTE_SUPABASE_URL: "https://prod456.supabase.co" });
  assert.notEqual(r.status, 0);
  assert.deepEqual(r.pedidos, []);
});

test("F-L14 + F-L12: o porto real — chave de serviço, lab-caixa/email, o destinatário e a quantidade pedidos, para lá da 1.ª página; a chave não aparece no registo", () => {
  const outros = Array.from({ length: 120 }, (_, i) => envio(`2026-12-01T13:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000Z`, "paulo.essencial@teste.vivanomads.test", `Seu código: 9${String(i).padStart(5, "0")}`));
  const cenario = { baldes: { "lab-caixa": { email: [envio("2026-12-01T10:00:00.000Z", PARA, "Seu código: 111111"), envio("2026-12-01T11:00:00.000Z", PARA, "Seu código: 222222"), ...outros] }, outro: { email: [envio("2026-12-01T23:00:00.000Z", PARA, "Seu código: 999999")] } } };
  const r = corre(cenario, { LEITOR_PARA: PARA, LEITOR_QUANTIDADE: "2" });
  assert.equal(r.status, 0, r.saida);
  const i222 = r.stdout.indexOf("Seu código: 222222"), i111 = r.stdout.indexOf("Seu código: 111111");
  assert.ok(i222 >= 0 && i111 > i222, "os dois da Ana, do mais novo para o mais velho, depois da primeira página");
  assert.doesNotMatch(r.stdout, /999999|Seu código: 9\d{5}/, "nem outro balde nem outro destinatário");
  assert.ok(r.pedidos.length > 0 && r.pedidos.every((p) => p.apikey === CHAVE && p.auth === `Bearer ${CHAVE}`), "a chave de serviço");
  assert.ok(r.pedidos.every((p) => /\/lab-caixa\b/.test(p.caminho)), "só o balde lab-caixa");
  assert.ok(r.pedidos.filter((p) => p.caminho.includes("/list/")).every((p) => p.corpo.prefix === "email"));
  assert.ok(r.pedidos.every((p) => p.metodo === "GET" || p.caminho.includes("/object/list/")), "nenhuma escrita no Storage");
  assert.ok(!r.saida.includes(CHAVE), "o registo não traz a chave de serviço");
});

test("F-L13: com a caixa vazia, o registo diz 'nenhum envio' e a falha do Storage sai ≠ 0", () => {
  const vazia = corre({ baldes: { "lab-caixa": { email: [] } } });
  assert.equal(vazia.status, 0, vazia.saida);
  assert.match(vazia.stdout, /nenhum envio/);
  const falha = corre({ falha: true, baldes: {} });
  assert.notEqual(falha.status, 0);
  assert.match(falha.saida, /lab-caixa/);
});

test("F-Y: o workflow (lido como YAML) — só à mão; todos os segredos, em qualquer grafia, de TESTE; nenhum passo engole o erro", () => {
  const texto = readFileSync(".github/workflows/ler-caixa-teste.yml", "utf8");
  type Passo = { name?: string; run?: string; "continue-on-error"?: unknown };
  type Job = { steps?: Passo[]; "continue-on-error"?: unknown };
  const y = yaml.load(texto) as { on?: unknown; jobs: Record<string, Job> } & Record<string, unknown>;
  const on = (y.on ?? y[true as unknown as string]) as string | string[] | Record<string, unknown>;
  assert.deepEqual(typeof on === "string" ? [on] : Array.isArray(on) ? on : Object.keys(on), ["workflow_dispatch"]);
  const tudo = JSON.stringify(y);
  const segredos = [...tudo.matchAll(/secrets\s*(?:\.\s*([A-Za-z_][\w]*)|\[\s*\\?['"]([^'"\\]+)\\?['"]\s*\])/g)].map((m) => m[1] ?? m[2]);
  assert.ok(segredos.length >= 2);
  for (const s of segredos) assert.match(s, /^TESTE_/, s);
  for (const [nome, job] of Object.entries(y.jobs)) {
    assert.notEqual(job["continue-on-error"], true, nome);
    for (const p of job.steps ?? []) {
      assert.notEqual(p["continue-on-error"], true, p.name ?? p.run);
      if (p.run) assert.doesNotMatch(String(p.run), /\|\|\s*(true|:)\b|;\s*true\b|\|\|\s*exit\s+0/, p.run);
    }
  }
});

test("F-W: o leitor não escreve no Storage (sem comentários; ponto e colchete)", () => {
  const c = fonteSemComentarios(readFileSync("scripts/teste/ler-caixa.mjs", "utf8"));
  assert.doesNotMatch(c, /(\.\s*|\[\s*['"`])(upload|update|remove|move|copy|createBucket|deleteBucket|emptyBucket|createSignedUploadUrl|uploadToSignedUrl)\b/);
});
