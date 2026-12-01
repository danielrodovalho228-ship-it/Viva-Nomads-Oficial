/*
  E1281 (ORDENS-DUET 1620 e 1621) — a vigia permanente das duas divergências que o E1280 só viu ao vivo.
    D1  a deriva lê o comprimento do código de acesso (mailer_otp_length) dos DOIS projetos — testes e produção — e
        compara-o com a constante da casa (TAMANHO_CODIGO); só um GET à API de gestão, nunca uma escrita;
    D2  a leitura de produção usa só o que os workflows já guardam (SUPABASE_ACCESS_TOKEN e a variável
        PRODUCAO_SUPABASE_HOST): nenhuma credencial nova; nunca o banco de produção;
    D3  desvio em produção = alerta CRÍTICO, só uma linha de registo, no máximo 1 por hora (uma corrida da última hora
        que já falhou em produção cala a linha crítica da seguinte, que fica vermelha na mesma);
    D4  a vigia da parede: uma leitura anónima ao ambiente de testes tem de redirecionar para o login da Vercel; o
        endereço a responder sem a parede é achado crítico;
    D5  o workflow: os dois jobs novos na deriva diária, com a guarda dos forks, as permissões mínimas e os segredos certos.
  Roda: node --test tests/teste/deriva-codigo-parede.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import yaml from "js-yaml";
import { TAMANHO_CODIGO } from "../../src/lib/seguranca/codigo-acesso.ts";
import { alertaCriticoPermitido, conferirComprimento, lerComprimento } from "../../scripts/teste/deriva-codigo.mjs";
import { paredeDePe } from "../../scripts/teste/vigia-parede.mjs";
import { fonteSemComentarios } from "../../src/lib/fonte-sem-comentarios.ts";
// Corrigido depois do produto (declarado): as travas de texto leem o código sem os comentários (o comentário dizia "bypass").
const codigo = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));

type Resposta = { ok: boolean; status: number; json: () => Promise<unknown> };
type Pedido = { url: string; init?: { method?: string; headers?: Record<string, string>; body?: string } };

test("D1 — o comprimento certo passa; outro, ausente ou não numérico é desvio, nomeando o ambiente", () => {
  assert.equal(TAMANHO_CODIGO, 6);
  assert.equal(conferirComprimento(6, "produção"), null);
  assert.match(String(conferirComprimento(8, "produção")), /produção.*8.*6|produção.*6.*8/);
  assert.match(String(conferirComprimento(8, "testes")), /testes/);
  assert.notEqual(conferirComprimento(undefined, "produção"), null);
  assert.notEqual(conferirComprimento("6", "produção"), null, "só o número exacto");
});

test("D1/D2 — a leitura: um só GET à config de Auth do projeto certo, com o token no cabeçalho; nada se escreve", async () => {
  const pedidos: Pedido[] = [];
  const buscar = async (url: string, init?: Pedido["init"]): Promise<Resposta> => {
    pedidos.push({ url, init });
    return { ok: true, status: 200, json: async () => ({ mailer_otp_length: 6, outra: 1 }) };
  };
  const r = await lerComprimento({ ref: "abcprod", token: "tok", fetch: buscar });
  assert.deepEqual(r, { comprimento: 6, erro: null });
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0].url, "https://api.supabase.com/v1/projects/abcprod/config/auth");
  assert.equal(pedidos[0].init?.method ?? "GET", "GET");
  assert.equal(pedidos[0].init?.headers?.Authorization, "Bearer tok");
  assert.equal(pedidos[0].init?.body, undefined);
  // Apertado depois do produto (declarado — o mutante "ignora a leitura" sobrevivia): o comprimento é o que a API devolve.
  const oito = await lerComprimento({ ref: "abcprod", token: "tok", fetch: async () => ({ ok: true, status: 200, json: async () => ({ mailer_otp_length: 8 }) }) });
  assert.deepEqual(oito, { comprimento: 8, erro: null });
  assert.notEqual(conferirComprimento(oito.comprimento, "produção"), null);
  const recusa = await lerComprimento({ ref: "abcprod", token: "tok", fetch: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.equal(recusa.comprimento, null);
  assert.match(String(recusa.erro), /401/);
  const cai = await lerComprimento({ ref: "abcprod", token: "tok", fetch: async () => { throw new Error("rede\nlinha 2"); } });
  assert.match(String(cai.erro), /rede/);
  assert.doesNotMatch(String(cai.erro), /tok/, "o token nunca aparece");
});

const corrida = (id: number, criada: string) => ({ id, created_at: criada });
const jobsCom = (producaoFalhou: boolean | null) => [
  { name: "o código de acesso (testes e produção)", steps: [{ name: "O código de acesso em produção", conclusion: producaoFalhou === null ? null : producaoFalhou ? "failure" : "success" }] },
];

test("D3 — o alerta crítico no máximo 1 por hora: uma corrida da última hora que já falhou em produção cala a seguinte", () => {
  const agora = new Date("2026-12-02T10:00:00Z");
  assert.equal(alertaCriticoPermitido({ estaCorrida: 9, corridas: [corrida(9, "2026-12-02T10:00:00Z")], jobs: {}, agora }), true, "a primeira alerta");
  assert.equal(alertaCriticoPermitido({ estaCorrida: 9, corridas: [corrida(9, "2026-12-02T10:00:00Z"), corrida(8, "2026-12-02T09:20:00Z")], jobs: { 8: jobsCom(true) }, agora }), false, "há 40 min já alertou");
  assert.equal(alertaCriticoPermitido({ estaCorrida: 9, corridas: [corrida(9, "2026-12-02T10:00:00Z"), corrida(8, "2026-12-02T08:59:00Z")], jobs: { 8: jobsCom(true) }, agora }), true, "há 61 min: alerta outra vez");
  assert.equal(alertaCriticoPermitido({ estaCorrida: 9, corridas: [corrida(9, "2026-12-02T10:00:00Z"), corrida(8, "2026-12-02T09:20:00Z")], jobs: { 8: jobsCom(false) }, agora }), true, "a anterior passou em produção");
  assert.equal(alertaCriticoPermitido({ estaCorrida: 9, corridas: [corrida(9, "2026-12-02T10:00:00Z"), corrida(8, "2026-12-02T09:20:00Z")], jobs: {}, agora }), true, "sem os jobs lidos, não se cala (falha para o lado de alertar)");
  assert.equal(alertaCriticoPermitido({ estaCorrida: 9, corridas: [corrida(9, "2026-12-02T10:00:00Z")], jobs: { 9: jobsCom(true) }, agora }), true, "a própria corrida não conta");
});

test("D3 — executado: o desvio em produção dá a linha CRÍTICA e sai com 1; sem o token, falha a dizer o que falta (sem rede)", () => {
  const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" } as unknown as NodeJS.ProcessEnv;
  const sem = spawnSync(process.execPath, ["scripts/teste/deriva-codigo.mjs", "producao"], { env, encoding: "utf8" });
  assert.notEqual(sem.status, 0);
  assert.match(sem.stdout + sem.stderr, /SUPABASE_ACCESS_TOKEN/);
  assert.match(sem.stdout + sem.stderr, /PRODUCAO_SUPABASE_HOST/);
  const g = codigo("scripts/teste/deriva-codigo.mjs");
  assert.match(g, /::error title=CRÍTICO/, "a linha crítica");
  assert.doesNotMatch(g, /method: "(PATCH|POST|PUT|DELETE)"/, "nunca escreve");
  assert.doesNotMatch(g, /SUPABASE_DB_URL/, "nunca o banco de produção");
});

test("D4 — a parede: só o redirecionamento para o login da Vercel a prova de pé", () => {
  assert.equal(paredeDePe({ status: 307, location: "https://vercel.com/sso-api?url=https%3A%2F%2Fteste.vivanomads.com.br%2F" }), true);
  assert.equal(paredeDePe({ status: 302, location: "https://vercel.com/login?next=%2Fsso-api" }), true);
  // ORDEM-DUET 1622 (D3, lido pelo Gerente às 22:38Z): hoje é um 302 para vercel.com/sso-api; o 401 também prova a parede.
  assert.equal(paredeDePe({ status: 302, location: "https://vercel.com/sso-api?url=https%3A%2F%2Fteste.vivanomads.com.br%2F&nonce=x" }), true, "o de hoje");
  assert.equal(paredeDePe({ status: 401, location: null }), true, "o 401 da Vercel também é a parede");
  // Apertado depois do produto (declarado — o mutante "qualquer 4xx passa" sobrevivia): só o 401.
  assert.equal(paredeDePe({ status: 403, location: null }), false, "403 não é a parede da Vercel");
  assert.equal(paredeDePe({ status: 404, location: null }), false, "404 é o site a responder");
  assert.equal(paredeDePe({ status: 200, location: null }), false, "o site respondeu sem a parede");
  assert.equal(paredeDePe({ status: 307, location: "https://teste.vivanomads.com.br/entrar" }), false, "redireciona, mas não para a Vercel");
  assert.equal(paredeDePe({ status: 307, location: "https://vercel.com.atacante.example/login" }), false, "o host tem de ser o da Vercel");
  assert.equal(paredeDePe({ status: 307, location: null }), false);
  assert.equal(paredeDePe({ status: 500, location: null }), false);
  const g = codigo("scripts/teste/vigia-parede.mjs");
  assert.match(g, /redirect: "manual"/, "lê o redirecionamento sem o seguir");
  assert.match(g, /::error title=CRÍTICO/, "a parede caída é achado crítico");
  assert.doesNotMatch(g, /BYPASS|Authorization|Cookie/i, "anónima: sem credencial nem bypass");
});

type Passo = { name?: string; run?: string; env?: Record<string, string> };
type Job = { if?: string; permissions?: Record<string, string>; steps: Passo[] };
const wf = yaml.load(readFileSync(".github/workflows/deriva-teste.yml", "utf8")) as { on: Record<string, unknown>; jobs: Record<string, Job> };
const S = (n: string) => `\${{ secrets.${n} }}`;
const GUARDA = "github.repository == 'danielrodovalho228-ship-it/Viva-Nomads-Oficial'";

test("D5 — o workflow: o código de acesso nos dois projetos e a parede, na deriva diária", () => {
  assert.ok("schedule" in wf.on && "workflow_dispatch" in wf.on);
  const c = wf.jobs.codigo;
  assert.ok(c, "o job do código de acesso");
  assert.equal(c.if, GUARDA);
  assert.deepEqual(c.permissions, { contents: "read", actions: "read" });
  const teste = c.steps.find((p) => p.name === "O código de acesso em testes")!;
  assert.equal(teste.run, "node scripts/teste/deriva-codigo.mjs teste");
  assert.deepEqual(teste.env, { TESTE_SUPABASE_URL: S("TESTE_SUPABASE_URL"), TESTE_SUPABASE_ACCESS_TOKEN: S("TESTE_SUPABASE_ACCESS_TOKEN") });
  const prod = c.steps.find((p) => p.name === "O código de acesso em produção")!;
  assert.equal(prod.run, "node scripts/teste/deriva-codigo.mjs producao");
  assert.deepEqual(prod.env, {
    SUPABASE_ACCESS_TOKEN: S("SUPABASE_ACCESS_TOKEN"),
    PRODUCAO_SUPABASE_HOST: "${{ vars.PRODUCAO_SUPABASE_HOST }}",
    GH_TOKEN: "${{ github.token }}",
    GITHUB_RUN_ID: "${{ github.run_id }}",
  });
  const p = wf.jobs.parede;
  assert.ok(p, "o job da parede");
  assert.equal(p.if, GUARDA);
  assert.deepEqual(p.permissions, { contents: "read" });
  const v = p.steps.find((s) => s.name === "A parede do ambiente de testes (anónima)")!;
  assert.equal(v.run, "node scripts/teste/vigia-parede.mjs");
  assert.equal(v.env, undefined, "anónima: nenhum segredo");
  const texto = readFileSync(".github/workflows/deriva-teste.yml", "utf8");
  assert.doesNotMatch(texto, /secrets\.SUPABASE_DB_URL/, "nunca o banco de produção");
  assert.doesNotMatch(texto, /BYPASS/, "a parede lê-se sem bypass");
});
