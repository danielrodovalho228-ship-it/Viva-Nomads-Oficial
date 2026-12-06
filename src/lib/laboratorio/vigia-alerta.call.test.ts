/* Roda: node --test src/lib/laboratorio/vigia-alerta.call.test.ts
   ORDEM-DUET-2054 (c) e 2055 — a vigia da suíte avisa a equipa sozinha, pelo alerta operacional (padrão da vitrine e do
   E1287: push + Central aos admins com "receber alertas operacionais", e uma linha crítica procurável no registo):
     • falha em PRODUÇÃO por falta do GITHUB_WATCHDOG_TOKEN → alerta, no máximo um por hora;
     • faltam 14 dias ou menos para o token expirar → aviso, uma vez por dia (de Brasília) até a renovação. A validade
       é um valor de configuração lido pela vigia (src/config/vigia-suite.ts, ou GITHUB_WATCHDOG_TOKEN_VALIDADE na
       Vercel, que vence o ficheiro), nunca fixo no código da vigia.
   A rota, a vigia-suite.ts e o alertas-operacionais.ts são os REAIS; só o banco, o notify, a lista dos admins e a rede
   do GitHub são falsos (harness vigia-alerta-harness). */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./vigia-alerta-harness/loader.mjs", import.meta.url);

type Envio = { event: string; userId: string; email?: string; interno?: boolean; prazoHoje?: boolean; body?: () => string };
type Estado = { admin: unknown; admins: { id: string; email: string | null; full_name: string | null }[]; enviados: Envio[] };

/** automacoes_envios com chave única: a segunda gravação da mesma chave devolve 23505. */
function bancoFalso() {
  const chaves = new Set<string>();
  return {
    chaves,
    from(tabela: string) {
      assert.equal(tabela, "automacoes_envios");
      return {
        async insert(l: { chave: string; tipo: string }) {
          if (chaves.has(l.chave)) return { error: { code: "23505", message: "duplicate key" } };
          chaves.add(l.chave);
          return { error: null };
        },
      };
    },
  };
}

/**
 * O GitHub falso. Por omissão a corrida do slot já arrancou (a vigia fica em "coberto", sem despachar). `leitura` é o
 * estado da leitura das corridas; `semCorrida` faz a vigia despachar, e `despacho` é o estado do despacho.
 */
function githubFalso(o: { leitura?: number; semCorrida?: boolean; despacho?: number } = {}) {
  const pedidos: string[] = [];
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada instanceof Request ? entrada.url : entrada);
    pedidos.push(`${init?.method ?? "GET"} ${url}`);
    if (!url.startsWith("https://api.github.com/")) throw new Error(`rede inesperada: ${url}`);
    if (url.endsWith("/dispatches")) return new Response(null, { status: o.despacho ?? 204 });
    if ((o.leitura ?? 200) !== 200) return Response.json({ message: "Bad credentials" }, { status: o.leitura });
    if (o.semCorrida) return Response.json({ total_count: 0, workflow_runs: [] });
    return Response.json({ total_count: 1, workflow_runs: [{ id: 7, event: "schedule", head_branch: "main", created_at: new Date().toISOString() }] });
  }) as typeof fetch;
  return pedidos;
}

function preparar(env: Record<string, string | undefined>, gh: Parameters<typeof githubFalso>[0] = {}): Estado & { banco: ReturnType<typeof bancoFalso>; pedidos: string[] } {
  const banco = bancoFalso();
  const estado = {
    banco,
    admin: banco,
    admins: [
      { id: "adm-1", email: "a1@exemplo.test", full_name: "Admin 1" },
      { id: "adm-2", email: "a2@exemplo.test", full_name: "Admin 2" },
    ],
    enviados: [] as Envio[],
  };
  (globalThis as Record<string, unknown>).__VIGIA = estado;
  const base: Record<string, string | undefined> = { CRON_SECRET: "segredo-do-teste", GITHUB_WATCHDOG_TOKEN: "token-do-teste", VERCEL_ENV: "production", GITHUB_WATCHDOG_TOKEN_VALIDADE: undefined, ...env };
  for (const [k, v] of Object.entries(base)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return { ...estado, pedidos: githubFalso(gh) };
}

/** Chama a rota real no instante `quando` (o relógio do Date é falso; os temporizadores não). */
async function chamar(quando: string) {
  mock.timers.enable({ apis: ["Date"], now: new Date(quando) });
  const linhas: string[] = [];
  const original = console.error;
  console.error = (...a: unknown[]) => void linhas.push(a.map(String).join(" "));
  try {
    const { GET } = (await import("../../app/api/cron/vigia-suite/route.ts")) as { GET: (r: Request) => Promise<Response> };
    const r = await GET(new Request("https://vivanomads.com.br/api/cron/vigia-suite", { headers: { authorization: "Bearer segredo-do-teste" } }));
    return { status: r.status, corpo: (await r.json()) as Record<string, unknown>, linhas };
  } finally {
    console.error = original;
    mock.timers.reset();
  }
}

const CRITICA_CHAVE = /^\[ALERTA CRÍTICO vigia\] .*GITHUB_WATCHDOG_TOKEN/;
const CRITICA_VALIDADE = /^\[ALERTA CRÍTICO vigia\] .*expira/;
const doEvento = (e: Estado, ev: string) => e.enviados.filter((x) => x.event === ev);

// ── (c) falha em produção por falta da chave ────────────────────────────────────────────────────────────────────

test("C1 produção sem o token: 503 e o alerta operacional aos admins (push + Central, sem e-mail) e a linha crítica", async () => {
  const e = preparar({ GITHUB_WATCHDOG_TOKEN: undefined });
  const r = await chamar("2026-12-06T07:32:00Z");
  assert.equal(r.status, 503);
  const envios = doEvento(e, "alerta_vigia_sem_chave");
  assert.deepEqual(envios.map((x) => x.userId).sort(), ["adm-1", "adm-2"]);
  for (const x of envios) {
    assert.equal(x.email, undefined, "sem e-mail (padrão da vitrine)");
    assert.equal(x.interno, true);
    assert.equal(x.prazoHoje, true);
  }
  assert.equal(r.linhas.filter((l) => CRITICA_CHAVE.test(l)).length, 1, r.linhas.join("\n"));
  assert.ok(!r.linhas.join("\n").includes("token-do-teste"));
});

test("C2 no máximo um por hora: duas falhas na mesma hora dão um alerta; na hora seguinte, outro", async () => {
  const e = preparar({ GITHUB_WATCHDOG_TOKEN: undefined });
  await chamar("2026-12-06T07:32:00Z");
  const segunda = await chamar("2026-12-06T07:58:00Z");
  assert.equal(segunda.status, 503);
  assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 2, "só os dois admins, uma vez");
  assert.equal(segunda.linhas.filter((l) => CRITICA_CHAVE.test(l)).length, 0, "a repetição não repete a linha");
  await chamar("2026-12-06T08:01:00Z");
  assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 4);
});

test("C3 fora da produção (prévia, testes) sem o token: 503, sem alerta", async () => {
  for (const amb of ["preview", "development", undefined]) {
    const e = preparar({ GITHUB_WATCHDOG_TOKEN: undefined, VERCEL_ENV: amb });
    const r = await chamar("2026-12-06T07:32:00Z");
    assert.equal(r.status, 503, String(amb));
    assert.equal(e.enviados.length, 0, String(amb));
    assert.equal(e.banco.chaves.size, 0, String(amb));
  }
});

test("C4 com o token e longe da validade: a vigia corre (200) e nenhum alerta sai", async () => {
  const e = preparar({});
  const r = await chamar("2026-12-06T07:32:00Z");
  assert.equal(r.status, 200);
  assert.equal(r.corpo.acao, "coberto");
  assert.equal(e.enviados.length, 0);
});

// ── ORDEM-DUET-2056 §3: o GitHub recusa a chave (401/403) — a mesma morte silenciosa ─────────────────────────────

const CRITICA_RECUSA = /^\[ALERTA CRÍTICO vigia\] .*GitHub recusou/;

test("G1 produção, o GitHub recusa a chave na leitura (401 e 403): 502, o mesmo alerta operacional, linha crítica a dizê-lo", async () => {
  for (const estado of [401, 403]) {
    const e = preparar({}, { leitura: estado });
    const r = await chamar("2026-12-06T07:32:00Z");
    assert.equal(r.status, 502, String(estado));
    const envios = doEvento(e, "alerta_vigia_sem_chave");
    assert.deepEqual(envios.map((x) => x.userId).sort(), ["adm-1", "adm-2"], String(estado));
    for (const x of envios) assert.equal(x.email, undefined);
    const texto = envios[0].body?.() ?? "";
    assert.match(texto, /recusou/);
    assert.match(texto, new RegExp(`HTTP ${estado}`));
    const linhas = r.linhas.filter((l) => CRITICA_RECUSA.test(l));
    assert.equal(linhas.length, 1, r.linhas.join("\n"));
    assert.match(linhas[0], new RegExp(`HTTP ${estado}`));
    assert.ok(!r.linhas.join("\n").includes("token-do-teste"));
  }
});

test("G2 o mesmo tecto de um por hora: duas recusas na mesma hora dão um alerta; na hora seguinte, outro", async () => {
  const e = preparar({}, { leitura: 401 });
  await chamar("2026-12-06T07:32:00Z");
  const segunda = await chamar("2026-12-06T07:50:00Z");
  assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 2);
  assert.equal(segunda.linhas.filter((l) => CRITICA_RECUSA.test(l)).length, 0);
  await chamar("2026-12-06T08:05:00Z");
  assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 4);
});

test("G3 o despacho recusado (403) também alerta; a leitura que dá 500 (o GitHub em baixo, não a chave) não", async () => {
  let e = preparar({}, { semCorrida: true, despacho: 403 });
  let r = await chamar("2026-12-06T07:32:00Z");
  assert.ok(e.pedidos.some((p) => p.startsWith("POST ") && p.endsWith("/dispatches")), e.pedidos.join("\n"));
  assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 2);
  assert.match(doEvento(e, "alerta_vigia_sem_chave")[0].body?.() ?? "", /HTTP 403/);
  assert.equal(r.linhas.filter((l) => CRITICA_RECUSA.test(l)).length, 1);

  e = preparar({}, { leitura: 500 });
  r = await chamar("2026-12-06T07:32:00Z");
  assert.equal(r.status, 502);
  assert.equal(e.enviados.length, 0);
  assert.equal(r.linhas.filter((l) => CRITICA_RECUSA.test(l)).length, 0);
});

test("G4 fora da produção, a recusa não alerta", async () => {
  const e = preparar({ VERCEL_ENV: "preview" }, { leitura: 401 });
  const r = await chamar("2026-12-06T07:32:00Z");
  assert.equal(r.status, 502);
  assert.equal(e.enviados.length, 0);
});

// ── aviso de validade do token (14 dias) ────────────────────────────────────────────────────────────────────────

test("V1 a validade é configuração: src/config/vigia-suite.ts diz 18/02/2027, e a vigia não fixa a data no código", async () => {
  const cfg = (await import("../../config/vigia-suite.ts")) as { VALIDADE_TOKEN_VIGIA: string; AVISO_VALIDADE_DIAS: number };
  assert.equal(cfg.VALIDADE_TOKEN_VIGIA, "2027-02-18");
  assert.equal(cfg.AVISO_VALIDADE_DIAS, 14);
  for (const f of ["src/lib/laboratorio/vigia-suite.ts", "src/app/api/cron/vigia-suite/route.ts", "src/lib/notifications/alertas-operacionais.ts"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /2027-02-18|18\/02\/2027|\b14\b.*dias/, f);
  }
});

test("V2 faltam 13 dias: aviso (push + Central) com a data e os dias; faltam 15: nenhum", async () => {
  let e = preparar({});
  let r = await chamar("2027-02-05T07:32:00Z");
  assert.equal(r.status, 200, "o aviso não para a vigia");
  const avisos = doEvento(e, "alerta_vigia_validade");
  assert.deepEqual(avisos.map((x) => x.userId).sort(), ["adm-1", "adm-2"]);
  const texto = avisos[0].body?.() ?? "";
  assert.match(texto, /18\/02\/2027/);
  assert.match(texto, /13 dias/);
  assert.equal(avisos[0].email, undefined);
  assert.equal(r.linhas.filter((l) => CRITICA_VALIDADE.test(l)).length, 1, r.linhas.join("\n"));

  e = preparar({});
  r = await chamar("2027-02-03T07:32:00Z");
  assert.equal(r.status, 200);
  assert.equal(e.enviados.length, 0, "15 dias: nenhum aviso");
  assert.equal(r.linhas.filter((l) => CRITICA_VALIDADE.test(l)).length, 0);
});

test("V3 a fronteira: faltam 14 dias → aviso", async () => {
  const e = preparar({});
  await chamar("2027-02-04T07:32:00Z");
  const avisos = doEvento(e, "alerta_vigia_validade");
  assert.equal(avisos.length, 2);
  assert.match(avisos[0].body?.() ?? "", /14 dias/);
});

test("V4 uma vez por dia, não por corrida: os três slots do mesmo dia de Brasília dão um aviso; o dia seguinte, outro", async () => {
  const e = preparar({});
  // 07:32Z, 15:32Z e 23:32Z de 05/02 são todos 05/02 em Brasília (04:32, 12:32, 20:32).
  for (const q of ["2027-02-05T07:32:00Z", "2027-02-05T15:32:00Z", "2027-02-05T23:32:00Z"]) assert.equal((await chamar(q)).status, 200, q);
  assert.equal(doEvento(e, "alerta_vigia_validade").length, 2, "um aviso (aos dois admins) no dia");
  await chamar("2027-02-06T07:32:00Z");
  const avisos = doEvento(e, "alerta_vigia_validade");
  assert.equal(avisos.length, 4);
  assert.match(avisos[3].body?.() ?? "", /12 dias/);
});

test("V5 até a renovação: vencido, o aviso continua (um por dia); renovado (validade nova na Vercel), para", async () => {
  let e = preparar({});
  await chamar("2027-02-20T07:32:00Z");
  const avisos = doEvento(e, "alerta_vigia_validade");
  assert.equal(avisos.length, 2);
  assert.match(avisos[0].body?.() ?? "", /expirou/);

  e = preparar({ GITHUB_WATCHDOG_TOKEN_VALIDADE: "2028-02-18" });
  const r = await chamar("2027-02-20T07:32:00Z");
  assert.equal(r.status, 200);
  assert.equal(e.enviados.length, 0, "a validade da Vercel vence a do ficheiro");
});

test("V6 validade mal escrita: a vigia corre (200), uma linha crítica, sem aviso", async () => {
  const e = preparar({ GITHUB_WATCHDOG_TOKEN_VALIDADE: "18/02/2027" });
  const r = await chamar("2027-02-05T07:32:00Z");
  assert.equal(r.status, 200);
  assert.equal(e.enviados.length, 0);
  assert.equal(r.linhas.filter((l) => /^\[ALERTA CRÍTICO vigia\] .*validade/.test(l)).length, 1, r.linhas.join("\n"));
});

test("V7 os dias contam-se no calendário de Brasília: 04/02 01:00Z ainda é 03/02 em Brasília (15 dias → nenhum); 02:59Z idem", async () => {
  const e = preparar({});
  for (const q of ["2027-02-04T01:00:00Z", "2027-02-04T02:59:00Z"]) assert.equal((await chamar(q)).status, 200, q);
  assert.equal(e.enviados.length, 0, "em UTC já seriam 14 dias; em Brasília ainda são 15");
  await chamar("2027-02-04T03:00:00Z");
  const avisos = doEvento(e, "alerta_vigia_validade");
  assert.equal(avisos.length, 2, "à meia-noite de Brasília passam a 14");
  assert.match(avisos[0].body?.() ?? "", /14 dias/);
});

// ── ORDEM-DUET-2064 §4: curas da Pista 3 para o delta 401/403 (Ga, Gb, Gg) e para Vb, Ve, Vf0, Vf1 ───────────────

test("G5 só 401 e 403 são a chave recusada: 400, 404, 409, 422, 429 e 500, na leitura ou no despacho, não alertam", async () => {
  const { chaveRecusada } = (await import("./vigia-suite.ts")) as { chaveRecusada: (n: number | undefined) => boolean };
  for (let n = 100; n < 600; n++) assert.equal(chaveRecusada(n), n === 401 || n === 403, String(n));
  assert.equal(chaveRecusada(undefined), false);
  for (const estado of [400, 404, 409, 422, 429, 500]) {
    let e = preparar({}, { leitura: estado });
    let r = await chamar("2026-12-06T07:32:00Z");
    assert.equal(r.status, 502, `leitura ${estado}`);
    assert.equal(e.enviados.length, 0, `leitura ${estado}`);
    assert.equal(r.linhas.filter((l) => CRITICA_RECUSA.test(l)).length, 0, `leitura ${estado}`);
    e = preparar({}, { semCorrida: true, despacho: estado });
    r = await chamar("2026-12-06T07:32:00Z");
    assert.equal(e.enviados.length, 0, `despacho ${estado}`);
    assert.equal(r.linhas.filter((l) => CRITICA_RECUSA.test(l)).length, 0, `despacho ${estado}`);
  }
});

test("G6 duas causas na mesma hora (o token em falta e o token recusado) dão UM alerta; a hora seguinte, outro", async () => {
  for (const ordem of [["falta", "recusa"], ["recusa", "falta"]] as const) {
    const e = preparar({});
    const passo = async (c: "falta" | "recusa", quando: string) => {
      if (c === "falta") delete process.env.GITHUB_WATCHDOG_TOKEN;
      else process.env.GITHUB_WATCHDOG_TOKEN = "token-do-teste";
      githubFalso({ leitura: 401 });
      return chamar(quando);
    };
    await passo(ordem[0], "2026-12-06T07:32:00Z");
    const segunda = await passo(ordem[1], "2026-12-06T07:59:00Z");
    assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 2, `${ordem.join("→")}: um alerta (aos dois admins) na hora`);
    assert.equal(segunda.linhas.filter((l) => /^\[ALERTA CRÍTICO vigia\]/.test(l)).length, 0, "nem segunda linha crítica");
    await passo(ordem[1], "2026-12-06T08:00:00Z");
    assert.equal(doEvento(e, "alerta_vigia_sem_chave").length, 4, "a hora seguinte, outro");
    assert.deepEqual([...e.banco.chaves].sort(), ["alerta_vigia_chave:2026-12-06T07", "alerta_vigia_chave:2026-12-06T08"]);
  }
});

test("G7 a rota só responde depois de o alerta sair (recusa na leitura, no despacho, token em falta e validade)", async () => {
  const casos: [string, Record<string, string | undefined>, Parameters<typeof githubFalso>[0], string, string][] = [
    ["leitura 401", {}, { leitura: 401 }, "2026-12-06T07:32:00Z", "alerta_vigia_sem_chave"],
    ["despacho 403", {}, { semCorrida: true, despacho: 403 }, "2026-12-06T07:32:00Z", "alerta_vigia_sem_chave"],
    ["sem token", { GITHUB_WATCHDOG_TOKEN: undefined }, {}, "2026-12-06T07:32:00Z", "alerta_vigia_sem_chave"],
    ["validade", {}, {}, "2027-02-05T07:32:00Z", "alerta_vigia_validade"],
  ];
  for (const [nome, env, gh, quando, evento] of casos) {
    const e = preparar(env, gh);
    (globalThis as Record<string, unknown> & { __VIGIA: { atraso?: number } }).__VIGIA.atraso = 40;
    await chamar(quando);
    assert.equal(doEvento(e, evento).length, 2, `${nome}: os dois envios já saíram quando a resposta chega`);
  }
});

test("V4b uma vez por dia de BRASÍLIA também fora dos horários da agenda: 23:32Z e 02:59Z do dia seguinte (UTC) são o mesmo dia", async () => {
  const e = preparar({});
  // 05/02 23:32Z = 20:32 de 05/02 em Brasília; 06/02 02:59Z = 23:59 de 05/02 em Brasília (corrida à mão).
  for (const q of ["2027-02-05T23:32:00Z", "2027-02-06T02:59:00Z"]) assert.equal((await chamar(q)).status, 200, q);
  assert.equal(doEvento(e, "alerta_vigia_validade").length, 2, "um aviso no dia de Brasília");
  assert.deepEqual([...e.banco.chaves], ["alerta_vigia_validade:2027-02-05"]);
  await chamar("2027-02-06T03:00:00Z");
  const avisos = doEvento(e, "alerta_vigia_validade");
  assert.equal(avisos.length, 4, "à meia-noite de Brasília, o aviso do dia novo");
  assert.match(avisos[2].body?.() ?? "", /12 dias/);
});

test("V6b mal escrita é toda data que não seja um dia real em AAAA-MM-DD: a vigia corre, uma linha crítica, sem aviso", async () => {
  for (const v of ["2027-02-30", "2027-13-01", "2027-2-18", "2027-02-18T00:00", " 2027-02-18x", "2027/02/18", "amanhã"]) {
    const e = preparar({ GITHUB_WATCHDOG_TOKEN_VALIDADE: v });
    const r = await chamar("2027-02-05T07:32:00Z");
    assert.equal(r.status, 200, v);
    assert.equal(e.enviados.length, 0, v);
    assert.equal(r.linhas.filter((l) => /^\[ALERTA CRÍTICO vigia\] .*validade.*mal escrita/.test(l)).length, 1, v);
  }
  // Vazia ou só espaços na Vercel: vale a do ficheiro (18/02/2027 → 13 dias, aviso).
  for (const v of ["", "   "]) {
    const e = preparar({ GITHUB_WATCHDOG_TOKEN_VALIDADE: v });
    await chamar("2027-02-05T07:32:00Z");
    assert.match(doEvento(e, "alerta_vigia_validade")[0]?.body?.() ?? "", /18\/02\/2027: faltam 13 dias/, JSON.stringify(v));
  }
});

test("V8 os textos das fronteiras: faltam 2, amanhã (1), hoje (0) e expirou (-1), à letra", async () => {
  const casos: [string, string][] = [
    ["2027-02-16T07:32:00Z", "expira em 18/02/2027: faltam 2 dias"],
    ["2027-02-17T07:32:00Z", "expira amanhã, 18/02/2027"],
    ["2027-02-18T07:32:00Z", "expira hoje, 18/02/2027"],
    ["2027-02-19T07:32:00Z", "expirou em 18/02/2027"],
  ];
  for (const [quando, trecho] of casos) {
    const e = preparar({});
    const r = await chamar(quando);
    const avisos = doEvento(e, "alerta_vigia_validade");
    assert.equal(avisos.length, 2, quando);
    assert.equal(
      avisos[0].body?.(),
      `A chave do GitHub da vigia do laboratório (GITHUB_WATCHDOG_TOKEN) ${trecho}. Renove o token no GitHub, troque-o na Vercel e atualize a validade (GITHUB_WATCHDOG_TOKEN_VALIDADE).`,
    );
    const dias = Math.round((Date.UTC(2027, 1, 18) - Date.parse(quando.slice(0, 10))) / 86_400_000);
    assert.deepEqual(r.linhas.filter((l) => CRITICA_VALIDADE.test(l)), [`[ALERTA CRÍTICO vigia] o GITHUB_WATCHDOG_TOKEN expira em 18/02/2027 (dias que faltam: ${dias}).`]);
  }
});

// ── fora da agenda do ambiente de testes ────────────────────────────────────────────────────────────────────────

test("T1 a vigia saiu da agenda de testes: nem no rotinas.mjs nem no cron do rotinas-teste.yml", async () => {
  const { AGENDA_TESTE, SEM_AGORA, validarDisparo } = (await import("../../../scripts/teste/rotinas.mjs")) as {
    AGENDA_TESTE: Record<string, string>;
    SEM_AGORA: string[];
    validarDisparo: (p: { rotina: string; agora: string }) => string[];
  };
  assert.ok(!("vigia-suite" in AGENDA_TESTE));
  // À mão também não: a recusa diz que é só de produção (e não que a rotina não existe).
  assert.deepEqual(validarDisparo({ rotina: "vigia-suite", agora: "" }), ["a rotina vigia-suite só corre em produção, não no ambiente de testes"]);
  assert.ok(!SEM_AGORA.includes("vigia-suite"));
  assert.doesNotMatch(readFileSync(".github/workflows/rotinas-teste.yml", "utf8"), /34 7,15,23/);
});
