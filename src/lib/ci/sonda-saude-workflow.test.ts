/* Roda: node --test src/lib/ci/sonda-saude-workflow.test.ts
   ORDEM-DUET-2052, camada (a): o chamador no GitHub. Um workflow de hora a hora chama /api/saude da produção; se a
   resposta não for saudável, abre um issue com o rótulo `alerta-saude` — sem depender do Supabase nem da Vercel para
   avisar. Teste em seco: o script REAL (scripts/saude/sondar.mjs) corre como processo contra um endereço falso que
   responde 503 e contra uma API do GitHub falsa (GITHUB_API_URL), e prova-se que o issue abre. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { spawn } from "node:child_process";
import type { AddressInfo } from "node:net";

const WORKFLOW = ".github/workflows/sonda-saude.yml";
const SCRIPT = "scripts/saude/sondar.mjs";

type Chamada = { metodo: string; caminho: string; corpo: unknown; auth: string | undefined; bypass: string | undefined };

async function servidor(responder: (req: IncomingMessage, corpo: string) => { status: number; corpo?: unknown } | "fechar"): Promise<{ url: string; chamadas: Chamada[]; fechar: () => Promise<void> }> {
  const chamadas: Chamada[] = [];
  const s: Server = createServer((req, res) => {
    let corpo = "";
    req.on("data", (c) => (corpo += c));
    req.on("end", () => {
      chamadas.push({ metodo: req.method ?? "", caminho: req.url ?? "", corpo: corpo ? JSON.parse(corpo) : null, auth: req.headers.authorization, bypass: req.headers["x-vercel-protection-bypass"] as string | undefined });
      const r = responder(req, corpo);
      if (r === "fechar") return void req.socket.destroy();
      res.writeHead(r.status, { "content-type": "application/json" });
      res.end(r.corpo === undefined ? "" : JSON.stringify(r.corpo));
    });
  });
  await new Promise<void>((ok) => s.listen(0, "127.0.0.1", () => ok()));
  const { port } = s.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, chamadas, fechar: () => new Promise((ok) => s.close(() => ok())) };
}

/** A API do GitHub falsa: sem issue aberto com o rótulo (ou com um, se `aberto`); cria rótulo, issue e comentário. */
function githubFalso(aberto: number | null = null) {
  return (req: IncomingMessage) => {
    const u = new URL(req.url ?? "", "http://x");
    if (req.method === "GET" && u.pathname === "/repos/dono/repo/issues") return { status: 200, corpo: aberto ? [{ number: aberto, title: "Alerta de saúde" }] : [] };
    if (req.method === "POST" && u.pathname === "/repos/dono/repo/labels") return { status: 201, corpo: { name: "alerta-saude" } };
    if (req.method === "POST" && u.pathname === "/repos/dono/repo/issues") return { status: 201, corpo: { number: 77, html_url: "https://github.test/dono/repo/issues/77" } };
    if (req.method === "POST" && /^\/repos\/dono\/repo\/issues\/\d+\/comments$/.test(u.pathname)) return { status: 201, corpo: { id: 1 } };
    return { status: 404, corpo: { message: "Not Found" } };
  };
}

function correr(env: Record<string, string>): Promise<{ codigo: number | null; saida: string }> {
  return new Promise((ok) => {
    const ambiente = { PATH: process.env.PATH ?? "", SONDA_PAUSA_MS: "10", ...env } as unknown as NodeJS.ProcessEnv;
    const p = spawn(process.execPath, [SCRIPT], { env: ambiente, stdio: ["ignore", "pipe", "pipe"] });
    let saida = "";
    p.stdout.on("data", (c: Buffer) => (saida += String(c)));
    p.stderr.on("data", (c: Buffer) => (saida += String(c)));
    p.on("close", (codigo: number | null) => ok({ codigo, saida }));
  });
}

const ENV_GH = (api: string) => ({ GITHUB_API_URL: api, GITHUB_REPOSITORY: "dono/repo", GITHUB_TOKEN: "token-falso-do-teste", GITHUB_SERVER_URL: "https://github.test", GITHUB_RUN_ID: "123" });
const issuesCriados = (c: Chamada[]) => c.filter((x) => x.metodo === "POST" && x.caminho === "/repos/dono/repo/issues");

test("W1 em seco: o endereço responde 503 → o issue abre, com o rótulo alerta-saude, e o job falha", async () => {
  const site = await servidor(() => ({ status: 503, corpo: { ok: false } }));
  const gh = await servidor(githubFalso());
  try {
    const r = await correr({ SONDA_URL: `${site.url}/api/saude`, ...ENV_GH(gh.url) });
    const criados = issuesCriados(gh.chamadas);
    assert.equal(criados.length, 1, r.saida);
    const corpo = criados[0].corpo as { title: string; body: string; labels: string[] };
    assert.deepEqual(corpo.labels, ["alerta-saude"]);
    assert.match(corpo.title, /saúde/i);
    assert.match(corpo.body, /503/);
    assert.match(corpo.body, new RegExp(`${site.url.replace(/[.:/]/g, "\\$&")}/api/saude`));
    assert.match(corpo.body, /https:\/\/github\.test\/dono\/repo\/actions\/runs\/123/);
    // ORDEM-DUET-2056 §2: o corpo menciona a conta do Daniel, para a notificação chegar mesmo sem ele seguir o repositório.
    assert.match(corpo.body, /(^|\s)@danielrodovalho228-ship-it\b/);
    assert.equal(criados[0].auth, "Bearer token-falso-do-teste");
    assert.notEqual(r.codigo, 0, "o job fica vermelho");
    assert.ok(site.chamadas.length >= 2, "tenta de novo antes de alertar");
  } finally {
    await site.fechar();
    await gh.fechar();
  }
});

test("W2 saudável (200 { ok: true }) → nenhum issue, nenhuma chamada à API do GitHub, job verde", async () => {
  const site = await servidor(() => ({ status: 200, corpo: { ok: true } }));
  const gh = await servidor(githubFalso());
  try {
    const r = await correr({ SONDA_URL: `${site.url}/api/saude`, ...ENV_GH(gh.url) });
    assert.equal(r.codigo, 0, r.saida);
    assert.equal(gh.chamadas.length, 0);
    assert.equal(site.chamadas.length, 1);
  } finally {
    await site.fechar();
    await gh.fechar();
  }
});

test("W3 não saudável também é: 200 com ok falso, corpo que não é JSON, e o endereço que nem responde", async () => {
  for (const resp of [() => ({ status: 200, corpo: { ok: false } }), () => ({ status: 200, corpo: "<html>" }), () => "fechar" as const]) {
    const site = await servidor(resp);
    const gh = await servidor(githubFalso());
    try {
      const r = await correr({ SONDA_URL: `${site.url}/api/saude`, ...ENV_GH(gh.url) });
      assert.equal(issuesCriados(gh.chamadas).length, 1, r.saida);
      assert.notEqual(r.codigo, 0);
    } finally {
      await site.fechar();
      await gh.fechar();
    }
  }
});

test("W4 com um alerta-saude já aberto, comenta nele em vez de abrir outro", async () => {
  const site = await servidor(() => ({ status: 503, corpo: { ok: false } }));
  const gh = await servidor(githubFalso(41));
  try {
    const r = await correr({ SONDA_URL: `${site.url}/api/saude`, ...ENV_GH(gh.url) });
    assert.equal(issuesCriados(gh.chamadas).length, 0, r.saida);
    const lista = gh.chamadas.find((c) => c.metodo === "GET");
    assert.match(lista!.caminho, /labels=alerta-saude/);
    assert.match(lista!.caminho, /state=open/);
    assert.equal(gh.chamadas.filter((c) => c.metodo === "POST" && c.caminho === "/repos/dono/repo/issues/41/comments").length, 1);
    // ORDEM-DUET-2056 §2: o comentário no alerta aberto também menciona o Daniel.
    const comentario = gh.chamadas.find((c) => c.caminho === "/repos/dono/repo/issues/41/comments")!.corpo as { body: string };
    assert.match(comentario.body, /(^|\s)@danielrodovalho228-ship-it\b/);
    assert.notEqual(r.codigo, 0);
  } finally {
    await site.fechar();
    await gh.fechar();
  }
});

test("W5 o segredo de bypass da Vercel vai no cabeçalho só quando é dado (prova contra a prévia), nunca no issue", async () => {
  const site = await servidor(() => ({ status: 503, corpo: { ok: false } }));
  const gh = await servidor(githubFalso());
  try {
    await correr({ SONDA_URL: `${site.url}/api/saude`, VERCEL_AUTOMATION_BYPASS_SECRET: "segredo-de-bypass-falso", ...ENV_GH(gh.url) });
    assert.ok(site.chamadas.every((c) => c.bypass === "segredo-de-bypass-falso"));
    assert.ok(!JSON.stringify(gh.chamadas).includes("segredo-de-bypass-falso"));
  } finally {
    await site.fechar();
    await gh.fechar();
  }
  const site2 = await servidor(() => ({ status: 200, corpo: { ok: true } }));
  try {
    await correr({ SONDA_URL: `${site2.url}/api/saude`, ...ENV_GH("http://127.0.0.1:9") });
    assert.equal(site2.chamadas[0].bypass, undefined);
  } finally {
    await site2.fechar();
  }
});

test("W6 o workflow: de hora a hora, à mão com endereço, aponta à produção, permissões mínimas, corre o script", () => {
  const y = readFileSync(WORKFLOW, "utf8");
  assert.match(y, /schedule:\s*\n\s*- cron: "\d{1,2} \* \* \* \*"/, "de hora a hora");
  assert.match(y, /workflow_dispatch:/);
  assert.match(y, /endereco:/);
  assert.match(y, /https:\/\/vivanomads\.com\.br\/api\/saude/, "por omissão, a produção");
  assert.match(y, /permissions:\s*\n\s*contents: read\s*\n\s*issues: write/);
  assert.doesNotMatch(y, /pull-requests: write|contents: write|actions: write/);
  assert.match(y, /run: node scripts\/saude\/sondar\.mjs/);
  assert.match(y, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/);
  // O bypass da Vercel só entra quando a corrida manual dá outro endereço (a prova contra a prévia).
  assert.match(y, /VERCEL_AUTOMATION_BYPASS_SECRET: \$\{\{ inputs\.endereco && secrets\.VERCEL_AUTOMATION_BYPASS_SECRET \|\| '' \}\}/);
  // Sem Supabase nem Vercel para avisar: nenhum segredo do banco no workflow.
  assert.doesNotMatch(y, /SUPABASE|VERCEL_TOKEN/);
});
