/* Roda: node --test src/lib/saude/sonda-saude.call.test.ts
   ORDEM-DUET-2052 — a sonda de saúde /api/saude: duas leituras mínimas, uma com a chave de serviço e outra com a chave
   pública. Responde 200 { ok: true } ou 503 { ok: false }, sem dizer qual parte falhou; o pormenor vai só para a linha
   crítica no registo. Pública, com limite por IP. NÃO GRAVA NADA.
   A rota corre de verdade, com os clientes verdadeiros do supabase-js; só a rede é falsa (globalThis.fetch). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./sonda-harness/loader.mjs", import.meta.url);

const URL_BANCO = "https://banco-falso.supabase.test";
const SERVICO = "chave-de-servico-do-teste";
const PUBLICA = "chave-publica-do-teste";

type Pedido = { metodo: string; caminho: string; apikey: string | null; prefer: string | null };
type Rede = "certa" | "servico-invalida" | "publica-invalida" | "banco-em-baixo" | "banco-500" | "pendurado";

function prepararRede(modo: Rede): Pedido[] {
  const pedidos: Pedido[] = [];
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const u = new URL(req.url);
    pedidos.push({ metodo: req.method, caminho: u.pathname, apikey: req.headers.get("apikey"), prefer: req.headers.get("prefer") });
    if (modo === "banco-em-baixo") throw new TypeError("fetch failed");
    if (modo === "pendurado") {
      return await new Promise<Response>((_, rejeitar) => {
        const sinal = init?.signal ?? req.signal;
        // Um socket pendurado segura o processo vivo; aqui, um temporizador faz esse papel (o do AbortSignal.timeout não segura).
        const vivo = setTimeout(() => rejeitar(new Error("a sonda não desistiu em 20 s")), 20000);
        sinal?.addEventListener("abort", () => {
          clearTimeout(vivo);
          rejeitar(new DOMException("The operation was aborted.", "AbortError"));
        });
      });
    }
    if (modo === "banco-500") return new Response(JSON.stringify({ message: "upstream" }), { status: 500, headers: { "content-type": "application/json" } });
    const chave = req.headers.get("apikey");
    const invalida = (modo === "servico-invalida" && chave === SERVICO) || (modo === "publica-invalida" && chave === PUBLICA);
    if (invalida || (chave !== SERVICO && chave !== PUBLICA)) {
      return new Response(JSON.stringify({ message: "Invalid API key", hint: "Double check your Supabase `anon` or `service_role` API key." }), { status: 401, headers: { "content-type": "application/json" } });
    }
    return new Response("[]", { status: 200, headers: { "content-type": "application/json", "content-range": "0-0/*" } });
  }) as typeof fetch;
  return pedidos;
}

function ambiente(over: Record<string, string | undefined> = {}) {
  const base: Record<string, string | undefined> = { NEXT_PUBLIC_SUPABASE_URL: URL_BANCO, SUPABASE_SERVICE_ROLE_KEY: SERVICO, NEXT_PUBLIC_SUPABASE_ANON_KEY: PUBLICA, ...over };
  for (const [k, v] of Object.entries(base)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

let ipSeguinte = 1;
const novoIp = () => `203.0.113.${ipSeguinte++}`;

async function chamar(ip = novoIp()) {
  const { GET } = (await import("../../app/api/saude/route.ts")) as { GET: (r: Request) => Promise<Response> };
  const linhas: string[] = [];
  const original = console.error;
  console.error = (...a: unknown[]) => void linhas.push(a.map(String).join(" "));
  try {
    const r = await GET(new Request("https://vivanomads.com.br/api/saude", { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } }));
    const texto = await r.text();
    return { status: r.status, texto, corpo: JSON.parse(texto) as unknown, cache: r.headers.get("cache-control"), cabecalhos: [...r.headers.entries()], linhas };
  } finally {
    console.error = original;
  }
}

const CRITICA = /^\[ALERTA CRÍTICO saude\] /;

/** O que a resposta nunca pode trazer: qual parte falhou, mensagens de erro, nomes ou valores de chave. */
function semPormenor(texto: string) {
  assert.doesNotMatch(texto, /servi[cç]o|p[uú]blic|anon|service|invalid|chave|key|fetch|abort|banco|supabase|erro|error|message/i, texto);
  assert.ok(!texto.includes(SERVICO) && !texto.includes(PUBLICA));
}

/** Nunca grava: só leituras (GET/HEAD) em /rest/v1/<tabela>, nunca /rpc/, nunca um Prefer de escrita. */
function soLeituras(pedidos: Pedido[]) {
  assert.ok(pedidos.length > 0, "houve leituras");
  for (const p of pedidos) {
    assert.ok(p.metodo === "GET" || p.metodo === "HEAD", `${p.metodo} ${p.caminho}`);
    assert.match(p.caminho, /^\/rest\/v1\/[a-z_]+$/, p.caminho);
    assert.doesNotMatch(p.caminho, /\/rpc\//);
    assert.doesNotMatch(p.prefer ?? "", /return=|resolution=/);
  }
}

test("S1 tudo certo: 200 { ok: true }, uma leitura com cada chave, sem cache e sem linha crítica", async () => {
  ambiente();
  const pedidos = prepararRede("certa");
  const r = await chamar();
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo, { ok: true });
  assert.match(r.cache ?? "", /no-store/);
  assert.deepEqual(pedidos.map((p) => p.apikey).sort(), [PUBLICA, SERVICO].sort());
  soLeituras(pedidos);
  assert.equal(r.linhas.filter((l) => CRITICA.test(l)).length, 0);
});

for (const [nome, modo, parte] of [
  ["S2 chave de serviço inválida", "servico-invalida", /chave de serviço/],
  ["S3 chave pública inválida", "publica-invalida", /chave pública/],
  ["S4 banco em baixo (a rede falha)", "banco-em-baixo", /fetch failed/],
  ["S5 banco com erro 500", "banco-500", /upstream|500/],
] as const) {
  test(`${nome}: 503 { ok: false }, sem pormenor na resposta; o pormenor só na linha crítica; nada gravado`, async () => {
    ambiente();
    const pedidos = prepararRede(modo);
    const r = await chamar();
    assert.equal(r.status, 503);
    assert.deepEqual(r.corpo, { ok: false });
    semPormenor(r.texto);
    assert.match(r.cache ?? "", /no-store/);
    const criticas = r.linhas.filter((l) => CRITICA.test(l));
    assert.equal(criticas.length, 1, "uma linha crítica");
    assert.match(criticas[0], parte);
    assert.ok(!criticas[0].includes(SERVICO) && !criticas[0].includes(PUBLICA), "a linha não leva o valor de nenhuma chave");
    soLeituras(pedidos);
  });
}

test("S6 sem a variável da chave de serviço (ou da pública): 503 { ok: false } e a linha crítica", async () => {
  for (const falta of ["SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]) {
    ambiente({ [falta]: undefined });
    const pedidos = prepararRede("certa");
    const r = await chamar();
    assert.equal(r.status, 503, falta);
    assert.deepEqual(r.corpo, { ok: false });
    semPormenor(r.texto);
    assert.equal(r.linhas.filter((l) => CRITICA.test(l)).length, 1, falta);
    for (const p of pedidos) assert.ok(p.metodo === "GET" || p.metodo === "HEAD");
  }
});

test("S6b endereço do banco mal escrito (o cliente nem se cria): 503 { ok: false } e a linha crítica", async () => {
  ambiente({ NEXT_PUBLIC_SUPABASE_URL: "isto-nao-e-um-endereco" });
  prepararRede("certa");
  const r = await chamar();
  assert.equal(r.status, 503);
  assert.deepEqual(r.corpo, { ok: false });
  semPormenor(r.texto);
  assert.equal(r.linhas.filter((l) => CRITICA.test(l)).length, 1);
});

test("S7 banco pendurado: a sonda desiste dentro do tempo e responde 503", async () => {
  ambiente();
  const pedidos = prepararRede("pendurado");
  const t0 = Date.now();
  const r = await chamar();
  assert.equal(r.status, 503);
  assert.deepEqual(r.corpo, { ok: false });
  assert.ok(Date.now() - t0 < 9000, `desistiu em ${Date.now() - t0} ms`);
  soLeituras(pedidos);
});

test("S8 limite por IP: passado o máximo, 429 sem tocar no banco; outro IP continua a ser servido", async () => {
  ambiente();
  const { LIMITE_POR_MINUTO } = (await import("./sonda.ts")) as { LIMITE_POR_MINUTO: number };
  assert.ok(LIMITE_POR_MINUTO >= 10 && LIMITE_POR_MINUTO <= 60, String(LIMITE_POR_MINUTO));
  const ip = novoIp();
  const pedidos = prepararRede("certa");
  for (let i = 0; i < LIMITE_POR_MINUTO; i++) assert.equal((await chamar(ip)).status, 200, `pedido ${i + 1}`);
  const antes = pedidos.length;
  const r = await chamar(ip);
  assert.equal(r.status, 429);
  assert.deepEqual(r.corpo, { ok: false });
  assert.equal(pedidos.length, antes, "o pedido barrado não lê o banco");
  assert.equal((await chamar(novoIp())).status, 200);
});

test("S9 a rota não importa nada que grave (sem limite no banco, sem alerta, sem notify)", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["src/app/api/saude/route.ts", "src/lib/saude/sonda.ts"]) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /@\/lib\/limites|alertas-operacionais|notifications|\.insert\(|\.upsert\(|\.update\(|\.delete\(|\.rpc\(/, f);
  }
});

/* ORDEM-DUET-2064 §3 — curas da Pista 3 que fogem à suíte inteira: K5 (um cabeçalho da resposta com o pormenor das
   falhas, morto por S10) e K10 (a rota passa a estática, morto por S11). S12 e S13 fecham o resto da forma da resposta. */
async function lerLimite(): Promise<number> {
  return ((await import("./sonda.ts")) as { LIMITE_POR_MINUTO: number }).LIMITE_POR_MINUTO;
}

test("S10 os cabeçalhos da resposta são só os de hoje — nenhum leva o pormenor da falha (200, 503 e 429)", async () => {
  const esperados = (extra: string[] = []) => ["cache-control", "content-type", ...extra].sort();
  for (const modo of ["certa", "servico-invalida", "publica-invalida", "banco-em-baixo", "banco-500"] as const) {
    ambiente();
    prepararRede(modo);
    const r = await chamar();
    assert.deepEqual(r.cabecalhos.map(([k]) => k).sort(), esperados(), modo);
    semPormenor(JSON.stringify(r.cabecalhos));
  }
  ambiente();
  prepararRede("certa");
  const ip = novoIp();
  for (let i = 0, n = await lerLimite(); i < n; i++) await chamar(ip);
  const r = await chamar(ip);
  assert.equal(r.status, 429);
  assert.deepEqual(r.cabecalhos.map(([k]) => k).sort(), esperados(["retry-after"]));
  semPormenor(JSON.stringify(r.cabecalhos));
});

test("S11 a rota fica dinâmica: só exporta GET, sem config de rota que a faça estática ou em cache", async () => {
  const { readFileSync } = await import("node:fs");
  const fonte = readFileSync("src/app/api/saude/route.ts", "utf8");
  const exportados = [...fonte.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+(\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(exportados, ["GET"]);
  assert.doesNotMatch(fonte, /^export\s*\{|^export\s+default|force-static|revalidate|fetchCache|generateStaticParams|use cache|unstable_cache|cacheLife/m);
  const modulo = (await import("../../app/api/saude/route.ts")) as Record<string, unknown>;
  assert.deepEqual(Object.keys(modulo).sort(), ["GET"]);
});

test("S12 o corpo é exatamente {\"ok\":true} ou {\"ok\":false}, byte a byte (200, 503 e 429)", async () => {
  ambiente();
  prepararRede("certa");
  assert.equal((await chamar()).texto, '{"ok":true}');
  for (const modo of ["servico-invalida", "banco-em-baixo"] as const) {
    ambiente();
    prepararRede(modo);
    assert.equal((await chamar()).texto, '{"ok":false}', modo);
  }
  ambiente();
  prepararRede("certa");
  const ip = novoIp();
  for (let i = 0, n = await lerLimite(); i < n; i++) await chamar(ip);
  assert.equal((await chamar(ip)).texto, '{"ok":false}');
});

test("S13 sem cache em toda resposta: cache-control exatamente 'no-store, max-age=0' (200, 503 e 429) e retry-after 60 no 429", async () => {
  for (const modo of ["certa", "servico-invalida"] as const) {
    ambiente();
    prepararRede(modo);
    assert.equal((await chamar()).cache, "no-store, max-age=0", modo);
  }
  ambiente();
  prepararRede("certa");
  const ip = novoIp();
  for (let i = 0, n = await lerLimite(); i < n; i++) await chamar(ip);
  const r = await chamar(ip);
  assert.equal(r.cache, "no-store, max-age=0");
  assert.deepEqual(r.cabecalhos.find(([k]) => k === "retry-after"), ["retry-after", "60"]);
});

/* ORDEM-DUET-2071 — as duas travas da Pista 3 que a S12/S13 de cima não cobrem (o alcance dela, não o meu):
   S14 a janela do limite por IP (59 s ainda barra; 60 s já serve) — mata a janela esticada (K2, 600 s);
   S15 nada é gravado (nem lido) depois de a resposta sair, em 200, 503 e 429. */
async function comRelogio<T>(agora: number, f: () => Promise<T>): Promise<T> {
  const real = Date.now;
  Date.now = () => agora;
  try {
    return await f();
  } finally {
    Date.now = real;
  }
}

test("S14 a janela do limite por IP: cheia em t0, aos 59 s ainda barra (429, sem ler o banco); aos 60 s volta a servir", async () => {
  ambiente();
  const pedidos = prepararRede("certa");
  const n = await lerLimite();
  const ip = novoIp();
  const t0 = Date.now();
  for (let i = 0; i < n; i++) assert.equal((await comRelogio(t0, () => chamar(ip))).status, 200, `pedido ${i + 1}`);
  const antes = pedidos.length;
  const aos59 = await comRelogio(t0 + 59_000, () => chamar(ip));
  assert.equal(aos59.status, 429, "aos 59 s a janela ainda está cheia");
  assert.equal(pedidos.length, antes, "o pedido barrado aos 59 s não lê o banco");
  const aos60 = await comRelogio(t0 + 60_000, () => chamar(ip));
  assert.equal(aos60.status, 200, "aos 60 s os pedidos de t0 saíram da janela");
  assert.deepEqual(aos60.corpo, { ok: true });
});

test("S15 nada fica gravado depois de a resposta sair: nenhum pedido ao banco depois do GET (200, 503 e 429)", async () => {
  const esperarDepois = () => new Promise((r) => setTimeout(r, 1500));
  for (const modo of ["certa", "servico-invalida", "banco-em-baixo"] as const) {
    ambiente();
    const pedidos = prepararRede(modo);
    await chamar();
    const aoResponder = pedidos.length;
    soLeituras(pedidos);
    await esperarDepois();
    assert.deepEqual(pedidos.slice(aoResponder), [], `${modo}: nada depois da resposta`);
  }
  ambiente();
  const pedidos = prepararRede("certa");
  const ip = novoIp();
  for (let i = 0, n = await lerLimite(); i < n; i++) await chamar(ip);
  const antes = pedidos.length;
  assert.equal((await chamar(ip)).status, 429);
  await esperarDepois();
  assert.deepEqual(pedidos.slice(antes), [], "429: nada depois da resposta");
});
