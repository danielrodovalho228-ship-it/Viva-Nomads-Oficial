/*
  Fecho da Pista 3 sobre o PR 4306 (a fonte única da guarda de anfitrião; ORDEM-DUET 1628, plano H1–H9).
    F-PONTO  o nome com o ponto final (a raiz do DNS: "prodref.supabase.co." é o mesmo anfitrião) — na cabeça f0094fd58
             a semente e o leitor CORRIAM contra produção quando um dos lados trazia o ponto; agora recusam;
    F-H5     uma só fonte, pela consequência: com a guarda partilhada trocada por uma falsa (só para a semente e o leitor),
             é o veredicto DELA que manda nos dois — uma cópia da conta dentro de um guião faz cair (o mutante
             "o leitor com cópia própria igual" sobrevivia às travas de texto do H4);
    F-H9     executado: as duas CLIs, com o projeto de produção escrito com o ponto, saem ≠ 0 sem NENHUM pedido à rede.
  Roda: node --test tests/teste/fecho-4306.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { mesmoAnfitriao, normalizarAnfitriao } from "../../scripts/teste/guarda-anfitriao.mjs";
import { travaDaSemente } from "../../scripts/teste/elenco.mjs";
import { travaDoLeitor } from "../../scripts/teste/ler-caixa.mjs";

const PROD = "prodref.supabase.co";
const base = { TESTE_SENHA: "x".repeat(16), TESTE_SUPABASE_SERVICE_ROLE_KEY: "k" };
const RECUSA_SEMENTE = /é o de produção: recusado/;
const RECUSA_LEITOR = /aponta para o banco de produção: recusado/;

test("F-PONTO — o ponto final é o mesmo anfitrião; a semente e o leitor recusam com o ponto em qualquer dos lados", () => {
  for (const v of [`${PROD}.`, `https://${PROD}.`, `https://${PROD}./`, `https://${PROD}.:443/rest/v1`, `${PROD.toUpperCase()}.`]) {
    assert.equal(normalizarAnfitriao(v), PROD, JSON.stringify(v));
  }
  assert.equal(mesmoAnfitriao(`https://${PROD}.`, PROD), true);
  assert.equal(mesmoAnfitriao("https://abcteste.supabase.co.", PROD), false, "anfitriões diferentes continuam diferentes");
  for (const [testeUrl, producao] of [[`https://${PROD}`, `${PROD}.`], [`https://${PROD}.`, PROD], [`https://${PROD}.`, `https://${PROD}./`]]) {
    const env = { ...base, TESTE_SUPABASE_URL: testeUrl, PRODUCAO_SUPABASE_HOST: producao };
    assert.ok(travaDaSemente(env).some((e) => RECUSA_SEMENTE.test(e)), `a semente: ${testeUrl} × ${producao}`);
    assert.ok(travaDoLeitor(env).some((e) => RECUSA_LEITOR.test(e)), `o leitor: ${testeUrl} × ${producao}`);
  }
});

function comGuardaFalsa(veredicto: "sim" | "nao") {
  const prog = `
    const { travaDaSemente } = await import(process.cwd() + "/scripts/teste/elenco.mjs");
    const { travaDoLeitor } = await import(process.cwd() + "/scripts/teste/ler-caixa.mjs");
    const env = ${JSON.stringify({ ...base, TESTE_SUPABASE_URL: "https://abcteste.supabase.co", PRODUCAO_SUPABASE_HOST: PROD })};
    console.log(JSON.stringify({ semente: travaDaSemente(env), leitor: travaDoLeitor(env) }));`;
  const r = spawnSync(process.execPath, ["--import", "./tests/teste/fecho-4306-guarda-falsa.mjs", "--input-type=module", "-e", prog], {
    env: { PATH: process.env.PATH ?? "", GUARDA_FALSA_VEREDICTO: veredicto } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 30000,
  });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split("\n").at(-1)!) as { semente: string[]; leitor: string[] };
}

test("F-H5 — uma só fonte, pela consequência: o veredicto da guarda partilhada manda na semente e no leitor", () => {
  const sim = comGuardaFalsa("sim");
  assert.ok(sim.semente.some((e) => RECUSA_SEMENTE.test(e)), "a semente obedece à guarda partilhada");
  assert.ok(sim.leitor.some((e) => RECUSA_LEITOR.test(e)), "o leitor obedece à guarda partilhada");
  const nao = comGuardaFalsa("nao");
  assert.deepEqual(nao.semente, [], "sem recusa quando a guarda partilhada diz que não");
  assert.deepEqual(nao.leitor, []);
});

function cli(script: string, env: Record<string, string>) {
  const d = mkdtempSync(join(tmpdir(), "f4306-"));
  writeFileSync(join(d, "c.json"), JSON.stringify({ status: 200, corpo: [] }));
  writeFileSync(join(d, "p.jsonl"), "");
  const r = spawnSync(process.execPath, ["--import", "./tests/teste/fecho-4304-rede-falsa.mjs", script], {
    env: { PATH: process.env.PATH ?? "", ...base, TESTE_SUPABASE_ANON_KEY: "anon", REDE_FALSA: join(d, "c.json"), REDE_PEDIDOS: join(d, "p.jsonl"), ...env } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 30000,
  });
  return { status: r.status, saida: r.stdout + r.stderr, pedidos: readFileSync(join(d, "p.jsonl"), "utf8").split("\n").filter(Boolean) };
}

test("F-H9 — executado: a semente e o leitor, com o projeto de produção escrito com o ponto, saem ≠ 0 sem nenhum pedido à rede", () => {
  for (const [testeUrl, producao] of [[`https://${PROD}`, `${PROD}.`], [`https://${PROD}.`, PROD]]) {
    for (const script of ["scripts/teste/semear.mjs", "scripts/teste/ler-caixa.mjs"]) {
      const r = cli(script, { TESTE_SUPABASE_URL: testeUrl, PRODUCAO_SUPABASE_HOST: producao });
      assert.notEqual(r.status, 0, `${script}: ${testeUrl} × ${producao}\n${r.saida}`);
      assert.match(r.saida, /produção: recusado/, script);
      assert.deepEqual(r.pedidos, [], `${script}: nenhum pedido`);
    }
  }
});
