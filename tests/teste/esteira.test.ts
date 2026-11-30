/*
  E1271 PR 1 (ESPEC-E1271 v2, forma final; lotes 49–51; ORDEM-DUET 1513) — a esteira das migrações: a MESMA Action
  aplica primeiro no ambiente de testes (a prova da migração e a fumaça) e só com o job de testes verde aplica em
  produção (needs:). Sem um segredo TESTE_* o job de testes fica vermelho, nunca é saltado (A1b); com o host de testes
  igual ao de produção recusa (A1). Estas travas leem o YAML e correm as funções puras da trava e da fumaça.
  Roda: node --test tests/teste/esteira.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { travaDaEsteira, SEGREDOS_TESTE } from "../../scripts/teste/trava-esteira.mjs";
import { fumacaMinima } from "../../scripts/teste/fumaca.mjs";

const yml = readFileSync(".github/workflows/aplicar-migracoes.yml", "utf8");
/** O bloco de um job (do "  nome:" até ao próximo job de dois espaços). */
const job = (nome: string) => {
  const i = yml.indexOf(`\n  ${nome}:\n`);
  assert.ok(i >= 0, `o job ${nome} existe`);
  const resto = yml.slice(i + 1);
  const fim = resto.slice(nome.length + 4).search(/\n  [a-z][a-z0-9_-]*:\n/);
  return fim < 0 ? resto : resto.slice(0, fim + nome.length + 4);
};

test("A6 — o job de produção depende do de testes (needs:), e nada o deixa correr com os testes vermelhos", () => {
  const p = job("producao");
  assert.match(p, /\n    needs: \[?teste\]?\n/, "needs: teste");
  assert.doesNotMatch(p, /if:\s*\$\{\{\s*always\(\)|if:\s*always\(\)|failure\(\)|cancelled\(\)/, "sem if: always()/failure() no job de produção");
  assert.doesNotMatch(yml, /continue-on-error/, "nenhum continue-on-error na esteira");
  assert.match(p, /bash scripts\/aplicar-migracoes\.sh/, "produção aplica com o script de sempre");
  assert.match(p, /secrets\.SUPABASE_DB_URL/);
});

test("A1/A1b — o job de testes começa pela trava dos segredos e do host; usa só segredos TESTE_* para o banco de testes", () => {
  const t = job("teste");
  const passos = t.split(/\n      - name: /).slice(1).map((s) => s.split("\n")[0]);
  assert.equal(passos[0], "A trava (segredos TESTE_* e host diferente de produção)", `o primeiro passo com nome; veio: ${passos.join(" | ")}`);
  assert.match(t, /node scripts\/teste\/trava-esteira\.mjs/);
  for (const s of SEGREDOS_TESTE) assert.match(t, new RegExp(`secrets\\.${s}\\b`), `${s} entra no job de testes`);
  assert.match(t, /SUPABASE_DB_URL: \$\{\{ secrets\.TESTE_SUPABASE_DB_URL \}\}/, "o aplicar do job de testes aponta ao banco de testes");
  assert.match(t, /timeout-minutes: 45/);
});

test("A7 — o job de testes prova a migração (reaplica sem pendentes, deriva) e corre a fumaça antes de produção", () => {
  const t = job("teste");
  const ordem = ["trava-esteira.mjs", "aplicar-migracoes.sh", "alinhar-producao.sql", "reaplica", "deriva.mjs", "fumaca.mjs"].map((x) => t.indexOf(x));
  assert.ok(ordem.every((i) => i >= 0), `todos os passos existem: ${ordem}`);
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem, "pela ordem: trava, aplicar, alinhar, reaplicar, deriva, fumaça");
  const prova = t.slice(t.indexOf("reaplica"), t.indexOf("deriva.mjs"));
  assert.match(prova, /aplicar-migracoes\.sh --simular/, "a prova reaplica em simulação");
  assert.match(prova, /grep -q "seria aplicada"[\s\S]*exit 1/, "um pendente depois de aplicar deixa o job vermelho");
  const trava = t.slice(t.indexOf("- name: A trava"), t.indexOf("trava-esteira.mjs"));
  assert.doesNotMatch(trava, /\n        if:/, "a trava nunca é saltada");
});

test("a guarda diária e a preparação: minuto fora de pico, só o banco de testes, a preparação recusa um banco já preparado", () => {
  const d = readFileSync(".github/workflows/deriva-teste.yml", "utf8");
  const cron = /cron: "(\d+) (\d+) \* \* \*"/.exec(d);
  assert.ok(cron && !["0", "30"].includes(cron[1]), `cron diário fora do minuto 0/30: ${cron?.[0]}`);
  assert.match(d, /node scripts\/teste\/deriva\.mjs/);
  assert.doesNotMatch(d, /secrets\.SUPABASE_DB_URL/, "a guarda diária nunca lê produção");
  const pr = readFileSync(".github/workflows/preparar-banco-teste.yml", "utf8");
  assert.match(pr, /workflow_dispatch:/);
  assert.doesNotMatch(pr, /\n  (push|schedule):/, "a preparação só corre à mão");
  assert.match(pr, /inputs\.confirmar == 'PREPARAR'/);
  const sh = readFileSync("scripts/teste/preparar-banco.sh", "utf8");
  assert.match(sh, /trava-esteira\.mjs --so-host/, "recusa o host de produção");
  assert.match(sh, /já está preparado; nada foi feito\."\n\s*exit 1\n/, "recusa um banco que já tem registo");
});

test("a esteira: os dois jobs no mesmo grupo de concorrência, e o simular passa aos dois", () => {
  assert.match(yml, /concurrency:\n  group: aplicar-migracoes-producao\n  cancel-in-progress: false/);
  assert.equal((yml.match(/inputs\.simular/g) ?? []).length >= 2, true, "o simular nos dois jobs");
});

test("A1b — sem qualquer segredo TESTE_*: recusa, nomeando os que faltam, nunca salta", () => {
  const cheio = { SUPABASE_DB_URL: "postgresql://u:p@db.producao.supabase.co:5432/postgres", TESTE_SUPABASE_DB_URL: "postgresql://u:p@db.teste.supabase.co:5432/postgres", TESTE_SUPABASE_URL: "https://teste.supabase.co", TESTE_SUPABASE_ANON_KEY: "x", TESTE_SENHA: "uma-senha-de-teste-16" };
  assert.deepEqual(travaDaEsteira(cheio), []);
  assert.deepEqual(SEGREDOS_TESTE, ["TESTE_SUPABASE_DB_URL", "TESTE_SUPABASE_URL", "TESTE_SUPABASE_ANON_KEY", "TESTE_SENHA"], "a lista (E1271 PR 2: TESTE_SENHA para a fumaça do elenco) dos segredos não encolhe");
  for (const s of SEGREDOS_TESTE) {
    const sem = { ...cheio, [s]: "" };
    assert.ok(travaDaEsteira(sem).some((m) => m.includes(s)), `sem ${s}`);
  }
});

test("A1 — o host de testes igual ao de produção: recusa, sem imprimir o host", () => {
  const igual = { SUPABASE_DB_URL: "postgresql://u:p@db.mesmo.supabase.co:5432/postgres", TESTE_SUPABASE_DB_URL: "postgresql://outro:q@db.mesmo.supabase.co:6543/postgres", TESTE_SUPABASE_URL: "https://t.supabase.co", TESTE_SUPABASE_ANON_KEY: "x", TESTE_SENHA: "uma-senha-de-teste-16" };
  const e = travaDaEsteira(igual);
  assert.ok(e.some((m) => /o mesmo host/.test(m)), e.join("\n"));
  assert.ok(!e.join("\n").includes("db.mesmo"), "não imprime o host");
});

test("a fumaça mínima: uma leitura pública com a chave anónima; erro ou resposta que não é lista: vermelho", async () => {
  const resp = (status: number, corpo: unknown) => async () => new Response(JSON.stringify(corpo), { status });
  assert.deepEqual(await fumacaMinima({ url: "https://t.supabase.co", chave: "k", fetch: resp(200, []) }), []);
  assert.ok((await fumacaMinima({ url: "https://t.supabase.co", chave: "k", fetch: resp(401, { message: "x" }) })).length > 0);
  assert.ok((await fumacaMinima({ url: "https://t.supabase.co", chave: "k", fetch: resp(500, []) })).length > 0, "500 com uma lista: vermelho");
  assert.ok((await fumacaMinima({ url: "https://t.supabase.co", chave: "k", fetch: resp(200, { erro: 1 }) })).length > 0);
  const viu: string[] = [];
  await fumacaMinima({ url: "https://t.supabase.co", chave: "k", fetch: async (u: string, o: { headers: Record<string, string> }) => (viu.push(u, o.headers.apikey), new Response("[]", { status: 200 })) });
  assert.match(viu[0], /^https:\/\/t\.supabase\.co\/rest\/v1\/[a-z_]+\?select=/);
  assert.equal(viu[1], "k");
});
