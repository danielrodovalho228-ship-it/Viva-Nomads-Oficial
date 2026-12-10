/*
  Trava E1362 (perna do CDI, ORDEM-DUET-2212): o simulador compara com números reais e actuais do Banco Central, nunca com
  taxa escrita à mão. Cada valor mostrado leva a data da série e a fonte; se a API falhar, mostra o último valor conhecido com
  a data dele, ou nada (nunca uma taxa inventada), e a tela não quebra.
  Mutantes que esta trava tem de matar: troca da fonte (outro host ou outra série), valor fixo disfarçado (a leitura devolve
  um número que não veio da resposta) e data escondida (o rótulo ou a tela mostram o valor sem a data).
  A rota /api/indices entra de verdade (harness em e1362-harness/): só next/server e o fetch global são trocados.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  SERIES_INDICES,
  acumuladoDoze,
  lerIndices,
  lerPontosSgs,
  rotuloIndice,
  urlSgs,
  type Indice,
  type Memoria,
} from "./bcb.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

/** Leitor falso: responde por série, como a API do SGS (lista de {data, valor} com valor em texto). */
function leitorDe(respostas: Record<number, unknown>, chamadas: string[] = []) {
  return async (url: string) => {
    chamadas.push(url);
    const m = /bcdata\.sgs\.(\d+)\/dados\/ultimos\/(\d+)\?formato=json$/.exec(url);
    if (!m) throw new Error(`url fora do SGS: ${url}`);
    const r = respostas[Number(m[1])];
    if (r instanceof Error) throw r;
    if (r === undefined) throw new Error("sem resposta");
    return r;
  };
}

const IGPM_12 = ["0.50", "-0.20", "0.30", "0.10", "0.40", "0.00", "0.25", "-0.10", "0.60", "0.35", "0.15", "0.45"].map((valor, i) => ({
  data: `01/${String(i + 1).padStart(2, "0")}/2026`,
  valor,
}));

function respostasBase(cdi = "14.90", ipca = "4.68") {
  return {
    4389: [{ data: "09/12/2026", valor: cdi }],
    13522: [{ data: "01/11/2026", valor: ipca }],
    189: IGPM_12,
  } as Record<number, unknown>;
}

test("I1 — a fonte é a API pública do SGS do Banco Central, nas séries do CDI, do IPCA e do IGP-M (troca da fonte falha)", async () => {
  assert.equal(urlSgs(4389, 1), "https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json");
  assert.equal(SERIES_INDICES.cdi.codigo, 4389);
  assert.equal(SERIES_INDICES.ipca.codigo, 13522);
  assert.equal(SERIES_INDICES.igpm.codigo, 189);
  const chamadas: string[] = [];
  await lerIndices(leitorDe(respostasBase(), chamadas), {});
  assert.deepEqual([...chamadas].sort(), [urlSgs(13522, 1), urlSgs(189, 12), urlSgs(4389, 1)].sort());
  for (const u of chamadas) assert.match(u, /^https:\/\/api\.bcb\.gov\.br\/dados\/serie\/bcdata\.sgs\.\d+\//);
  const { indices } = await lerIndices(leitorDe(respostasBase()), {});
  for (const i of indices) {
    assert.equal(i.url, urlSgs(i.serie, i.chave === "igpm" ? 12 : 1));
    assert.match(i.fonte, /Banco Central do Brasil/);
  }
});

test("I2 — o valor mostrado é o da resposta, sem arredondar (valor fixo disfarçado falha)", async () => {
  for (const [cdi, ipca] of [["14.90", "4.68"], ["10.65", "3.07"], ["13.15", "5.13"]]) {
    const { indices, faltando } = await lerIndices(leitorDe(respostasBase(cdi, ipca)), {});
    assert.deepEqual(faltando, []);
    const c = indices.find((i) => i.chave === "cdi")!;
    const p = indices.find((i) => i.chave === "ipca")!;
    assert.equal(c.valor, Number(cdi));
    assert.equal(c.valorTexto, cdi.replace(".", ","));
    assert.equal(p.valor, Number(ipca));
    assert.equal(p.valorTexto, ipca.replace(".", ","));
    assert.equal(c.deMemoria, false);
  }
  // O IGP-M é o acumulado das 12 variações mensais da série 189 (juros compostos), e o método vai junto.
  const esperado = (IGPM_12.reduce((f, p) => f * (1 + Number(p.valor) / 100), 1) - 1) * 100;
  assert.ok(Math.abs(acumuladoDoze(lerPontosSgs(IGPM_12)!)! - esperado) < 1e-9);
  const g = (await lerIndices(leitorDe(respostasBase()), {})).indices.find((i) => i.chave === "igpm")!;
  assert.ok(Math.abs(g.valor - esperado) < 1e-9);
  assert.match(g.metodo ?? "", /12 variações mensais/);
  assert.equal(acumuladoDoze(lerPontosSgs(IGPM_12.slice(1))!), null, "com menos de 12 meses não há acumulado");
});

test("I3 — cada valor leva a data da série e a fonte, no rótulo que a tela mostra (data escondida falha)", async () => {
  const { indices } = await lerIndices(leitorDe(respostasBase()), {});
  const c = indices.find((i) => i.chave === "cdi")!;
  assert.equal(c.data, "09/12/2026");
  const rc = rotuloIndice(c);
  assert.match(rc, /14,90% ao ano/);
  assert.match(rc, /09\/12\/2026/);
  assert.match(rc, /série 4389/);
  const p = indices.find((i) => i.chave === "ipca")!;
  assert.equal(p.data, "01/11/2026");
  assert.match(rotuloIndice(p), /11\/2026/);
  const g = indices.find((i) => i.chave === "igpm")!;
  assert.equal(g.data, "01/12/2026", "a data do IGP-M é a do último mês somado");
  assert.match(rotuloIndice(g), /12\/2026/);
  // A tela mostra o rótulo inteiro de cada índice (nunca o valor solto).
  const tela = ler("src/components/simulador/indices-referencia.tsx");
  assert.match(tela, /rotuloIndice\(i\)/);
  assert.doesNotMatch(tela, /\{i\.valorTexto\}%/);
});

test("I4 — se a API falha, mostra o último valor conhecido com a data dele; sem nenhum, não mostra taxa (e não lança)", async () => {
  const memoria: Memoria = {};
  await lerIndices(leitorDe(respostasBase("14.90")), memoria);
  const fora = leitorDe({ 4389: new Error("503"), 13522: new Error("timeout"), 189: new Error("dns") });
  const r = await lerIndices(fora, memoria);
  assert.deepEqual(r.faltando, []);
  const c = r.indices.find((i) => i.chave === "cdi")!;
  assert.equal(c.valor, 14.9);
  assert.equal(c.data, "09/12/2026");
  assert.equal(c.deMemoria, true);
  assert.match(rotuloIndice(c), /último valor conhecido/);
  assert.match(rotuloIndice(c), /09\/12\/2026/);

  const vazio = await lerIndices(fora, {});
  assert.deepEqual(vazio.indices, []);
  assert.deepEqual([...vazio.faltando].sort(), ["cdi", "igpm", "ipca"]);
});

test("I5 — resposta mal formada conta como falha (nada de NaN nem de data vazia na tela)", async () => {
  for (const ruim of [[], [{ data: "09/12/2026", valor: "abc" }], [{ data: "", valor: "14.90" }], { erro: 1 }, "x", null, [{ data: "2026-12-09", valor: "14.90" }]]) {
    assert.equal(lerPontosSgs(ruim), null, JSON.stringify(ruim));
    const r = await lerIndices(leitorDe({ ...respostasBase(), 4389: ruim }), {});
    assert.ok(r.faltando.includes("cdi"));
    assert.equal(r.indices.find((i) => i.chave === "cdi"), undefined);
  }
});

test("I6 — nenhuma taxa escrita à mão: o módulo, a rota, o painel e o simulador não carregam número de CDI/IPCA/IGP-M", () => {
  const arquivos = [
    "src/lib/indices/bcb.ts",
    "src/app/api/indices/route.ts",
    "src/components/simulador/indices-referencia.tsx",
    "src/app/(dashboard)/dashboard/simulador/page.tsx",
  ];
  for (const a of arquivos) {
    const f = fonteSemComentarios(ler(a));
    assert.doesNotMatch(f, /\b(cdi|ipca|igpm|selic)\w*\s*[:=]\s*\d/i, `${a}: taxa atribuída à mão`);
    assert.doesNotMatch(f, /\bvalor\s*:\s*\d|\bvalorTexto\s*:\s*["'`]\d/, `${a}: valor de índice fixo`);
  }
  // O exemplo do simulador continua sem rendimento: o CDI só entra quando o dono clica em "Usar o CDI".
  assert.match(ler("src/lib/exemplo-simulador.ts"), /rendimentoPct:\s*0\b/);
  const pagina = ler("src/app/(dashboard)/dashboard/simulador/page.tsx");
  assert.match(pagina, /<IndicesReferencia\b/);
  assert.match(pagina, /onUsarCdi=/);
});

// ---- A rota real (/api/indices), com o fetch global trocado ----
register("./e1362-harness/loader.mjs", import.meta.url);
type Corpo = { indices: Indice[]; faltando: string[] };
const g = globalThis as unknown as { fetch: typeof fetch };
const fetchOriginal = g.fetch;

function fetchDe(respostas: Record<number, unknown> | "falha", urls: string[]) {
  return (async (url: string) => {
    urls.push(String(url));
    if (respostas === "falha") throw new Error("rede fora");
    const m = /bcdata\.sgs\.(\d+)\//.exec(String(url));
    const r = m ? respostas[Number(m[1])] : undefined;
    if (r === undefined) return new Response("", { status: 503 });
    return new Response(JSON.stringify(r), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
}

test("I7 — a rota /api/indices lê o Banco Central, nunca quebra e guarda o último valor conhecido", async () => {
  const { GET } = (await import("../../app/api/indices/route.ts")) as unknown as { GET: () => Promise<{ corpo: Corpo; status: number }> };
  try {
    const urls: string[] = [];
    g.fetch = fetchDe("falha", urls);
    let r = await GET();
    assert.equal(r.status, 200);
    assert.deepEqual(r.corpo.indices, []);
    assert.equal(r.corpo.faltando.length, 3);
    assert.ok(urls.length >= 3 && urls.every((u) => u.startsWith("https://api.bcb.gov.br/dados/serie/bcdata.sgs.")));

    g.fetch = fetchDe(respostasBase("13.65"), []);
    r = await GET();
    const c = r.corpo.indices.find((i) => i.chave === "cdi")!;
    assert.equal(c.valor, 13.65);
    assert.equal(c.data, "09/12/2026");
    assert.equal(c.deMemoria, false);

    g.fetch = fetchDe("falha", []);
    r = await GET();
    assert.equal(r.status, 200);
    const m = r.corpo.indices.find((i) => i.chave === "cdi")!;
    assert.equal(m.valor, 13.65);
    assert.equal(m.data, "09/12/2026");
    assert.equal(m.deMemoria, true);
  } finally {
    g.fetch = fetchOriginal;
  }
});

test("I8 — Pista 3: rótulo das mensais por mês de referência; IGP-M das ÚLTIMAS 12; a marca do CDI sai quando o rendimento muda", async () => {
  // Mensal: "referência mm/aaaa", nunca "dado de 01/mm/aaaa" (o 1.º dia do mês não é a data do dado). Mutante C5.
  const { indices } = await lerIndices(leitorDe(respostasBase()), {});
  const p = indices.find((i) => i.chave === "ipca")!;
  assert.match(rotuloIndice(p), /referência 11\/2026/);
  assert.doesNotMatch(rotuloIndice(p), /dado de/);
  assert.match(rotuloIndice(indices.find((i) => i.chave === "cdi")!), /dado de 09\/12\/2026/);
  // IGP-M: com um ponto a mais à frente (13), contam só as 12 últimas, e o método diz de onde a onde. Mutantes C2/C11.
  const treze = [{ data: "01/12/2025", valor: "9.00" }, ...IGPM_12];
  const g = (await lerIndices(leitorDe({ ...respostasBase(), 189: treze }), {})).indices.find((i) => i.chave === "igpm")!;
  const so12 = (await lerIndices(leitorDe(respostasBase()), {})).indices.find((i) => i.chave === "igpm")!;
  assert.equal(g.valor, so12.valor, "o ponto 13 (9%) ficou de fora");
  assert.match(g.metodo!, /de 01\/2026 a 12\/2026/);
  // Simulador: a frase "Contra o CDI de …" só vale enquanto o rendimento é o valor do CDI clicado. Mutante C12.
  const sim = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/simulador/page.tsx"));
  assert.match(sim, /const cdiDaConta = cdiUsado && cdiUsado\.valor === e\.rendimentoPct \? cdiUsado : null;/);
  assert.match(sim, /cdiDaConta \?/);
  assert.doesNotMatch(sim, /cdiUsado \? \(/);
});
