/*
  Mensagens, fatia 1 — a leitura dos cartões da conversa (cartoesDaConversa), REAL, sobre um banco em memória
  (cartoes-conversa-harness). Prova: só as duas partes leem (o dono do imóvel e a moradora daquele imóvel); cada uma
  recebe o seu lado; a proposta é a do pedido desta conversa, com todas as versões; e a leitura não escreve nada (não
  marca a proposta como vista — isso continua a ser do "Ver a proposta").
  Roda: node --test --experimental-strip-types src/lib/data/cartoes-conversa-actions.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./cartoes-conversa-harness/loader.mjs", import.meta.url);

const DONO = "11111111-1111-4111-8111-111111111111";
const MORADORA = "22222222-2222-4222-8222-222222222222";
const ESTRANHO = "33333333-3333-4333-8333-333333333333";
const OUTRA = "44444444-4444-4444-8444-444444444444";
const IMOVEL = "55555555-5555-4555-8555-555555555555";

type Linha = Record<string, unknown>;
const versao = (proposta_id: string, n: number, autor: string, valor_base: number): Linha => ({
  id: `v${n}`, proposta_id, versao: n, autor, valor_base, desconto_pct: 0, desconto_valor: 0, motivo_desconto: null, desconto_estadia_pct: 0,
  valor_mensal: valor_base, meses: 4, dias: 120, data_entrada: "2026-12-10", condominio: 400, consumo: 200, limpezas_mes: 0, limpezas_pacote: null,
  valor_limpeza: 0, taxa_pet: 0, limpeza_unica: 250, pessoas: 3, total_mensal: 0, total_contrato: 0, mensagem: null, criada_em: "2026-12-11T10:00:00Z",
});

function banco(usuario: string | null) {
  const tabelas: Record<string, Linha[]> = {
    properties: [{ id: IMOVEL, owner_id: DONO, title: "Casa 3 quartos · Tibery", city: "Uberlândia" }],
    leads: [
      { id: "lead-velho", property_id: IMOVEL, tenant_id: MORADORA, owner_id: DONO, created_at: "2026-11-01T10:00:00Z", inicio_desejado: null, fim_desejado: null, qtd_ocupantes: 1, motivo_estadia: null },
      { id: "lead-1", property_id: IMOVEL, tenant_id: MORADORA, owner_id: DONO, created_at: "2026-12-10T13:05:00Z", inicio_desejado: "2026-12-10", fim_desejado: "2027-04-09", qtd_ocupantes: 3, motivo_estadia: "relocacao_corporativa" },
      { id: "lead-outra", property_id: IMOVEL, tenant_id: OUTRA, owner_id: DONO, created_at: "2026-12-12T10:00:00Z", inicio_desejado: "2027-01-10", fim_desejado: null, qtd_ocupantes: 2, motivo_estadia: null },
    ],
    propostas: [
      { id: "prop-1", numero: "ORC-2026-0087", status: "contraproposta", lead_id: "lead-1", owner_id: DONO, tenant_id: MORADORA, criada_em: "2026-12-11T10:00:00Z" },
      { id: "prop-outra", numero: "ORC-2026-0099", status: "enviada", lead_id: "lead-outra", owner_id: DONO, tenant_id: OUTRA, criada_em: "2026-12-12T11:00:00Z" },
      // Linha incoerente (o mesmo pedido, outra moradora, mais recente): a defesa pelas partes nunca a traz para esta conversa.
      { id: "prop-incoerente", numero: "ORC-2026-0100", status: "enviada", lead_id: "lead-1", owner_id: DONO, tenant_id: OUTRA, criada_em: "2026-12-13T11:00:00Z" },
    ],
    messages: [] as Linha[],
    proposta_versoes: [versao("prop-1", 2, "tenant", 3300), versao("prop-1", 1, "owner", 3500), versao("prop-outra", 1, "owner", 9000)],
  };
  const escritas: string[] = [];
  const leituras: string[] = [];
  const consulta = (tabela: string) => {
    let linhas = [...(tabelas[tabela] ?? [])];
    const q = {
      select() { leituras.push(tabela); return q; },
      eq(c: string, v: unknown) { linhas = linhas.filter((l) => l[c] === v); return q; },
      or(f: string) {
        const pares = [...f.matchAll(/and\(sender_id\.eq\.([^,]+),receiver_id\.eq\.([^)]+)\)/g)].map((m) => [m[1], m[2]]);
        linhas = linhas.filter((l) => pares.some(([a, b]) => l.sender_id === a && l.receiver_id === b));
        return q;
      },
      in(c: string, vs: unknown[]) { linhas = linhas.filter((l) => vs.includes(l[c])); return q; },
      order(c: string, o?: { ascending?: boolean }) {
        const asc = o?.ascending !== false;
        linhas.sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : String(a[c]) > String(b[c]) ? 1 : 0) * (asc ? 1 : -1));
        return q;
      },
      limit(n: number) { linhas = linhas.slice(0, n); return q; },
      async maybeSingle() { return { data: linhas[0] ?? null, error: null }; },
      then(ok: (r: { data: Linha[]; error: null }) => unknown) { return Promise.resolve({ data: linhas, error: null }).then(ok); },
      insert() { escritas.push(`insert ${tabela}`); return q; },
      update() { escritas.push(`update ${tabela}`); return q; },
      upsert() { escritas.push(`upsert ${tabela}`); return q; },
      delete() { escritas.push(`delete ${tabela}`); return q; },
    };
    return q;
  };
  return {
    sb: {
      auth: { async getUser() { return { data: { user: usuario ? { id: usuario } : null }, error: null }; } },
      from: consulta,
      rpc() { escritas.push("rpc"); return Promise.resolve({ data: null, error: null }); },
    },
    escritas,
    leituras,
  };
}

declare global {
  var __CC: ReturnType<typeof banco>;
}

const { cartoesDaConversa } = await import("./cartoes-conversa-actions.ts");

beforeEach(() => {
  globalThis.__CC = banco(null);
});

test("CA-1: o dono lê o lado dele: o pedido MAIS RECENTE desta moradora e a proposta desse pedido com as duas versões", async () => {
  globalThis.__CC = banco(DONO);
  const d = await cartoesDaConversa(IMOVEL, MORADORA);
  assert.ok(d);
  assert.equal(d.lado, "dono");
  assert.deepEqual(d.imovel, { titulo: "Casa 3 quartos · Tibery", cidade: "Uberlândia" });
  assert.equal(d.pedido?.id, "lead-1");
  assert.equal(d.pedido?.motivo, "relocacao_corporativa");
  assert.equal(d.proposta?.id, "prop-1");
  assert.deepEqual(d.proposta?.versoes.map((v) => [v.versao, v.autor, v.termos.valorBase]), [[1, "owner", 3500], [2, "tenant", 3300]]);
});

test("CA-2: a moradora lê a MESMA conversa do lado dela", async () => {
  globalThis.__CC = banco(MORADORA);
  const d = await cartoesDaConversa(IMOVEL, DONO);
  assert.equal(d?.lado, "morador");
  assert.equal(d?.pedido?.id, "lead-1");
  assert.equal(d?.proposta?.numero, "ORC-2026-0087");
});

test("CA-3: ninguém de fora lê: um estranho com o dono, um estranho com a moradora, a moradora com outra moradora, sem sessão", async () => {
  for (const [usuario, outro] of [[ESTRANHO, DONO], [ESTRANHO, MORADORA], [MORADORA, OUTRA], [null, DONO]] as const) {
    globalThis.__CC = banco(usuario);
    assert.equal(await cartoesDaConversa(IMOVEL, outro), null, `${usuario} → ${outro}`);
  }
});

test("CA-4: a conversa de outra moradora com o mesmo dono nunca traz o pedido nem a proposta desta", async () => {
  globalThis.__CC = banco(OUTRA);
  const d = await cartoesDaConversa(IMOVEL, DONO);
  assert.equal(d?.pedido?.id, "lead-outra");
  assert.equal(d?.proposta?.id, "prop-outra");
});

test("CA-5: só UUID entra nos filtros; com a pessoa igual ao outro lado, null", async () => {
  globalThis.__CC = banco(DONO);
  assert.equal(await cartoesDaConversa("nao-e-uuid", MORADORA), null);
  assert.equal(await cartoesDaConversa(IMOVEL, "x),or(1.eq.1"), null);
  assert.equal(await cartoesDaConversa(IMOVEL, DONO), null);
  assert.deepEqual(globalThis.__CC.leituras, []);
});

test("CA-6: a leitura não escreve nada (nem marca a proposta como vista quando a moradora abre a conversa)", async () => {
  globalThis.__CC = banco(MORADORA);
  await cartoesDaConversa(IMOVEL, DONO);
  assert.deepEqual(globalThis.__CC.escritas, []);
  assert.ok(globalThis.__CC.leituras.includes("proposta_versoes"));
});

function bancoComMensagem(usuario: string, msg: Linha) {
  const b = banco(usuario);
  const orig = b.sb.from;
  // Sem pedido entre os dois (a pessoa só escreveu), com UMA mensagem trocada.
  b.sb.from = (t: string) => (t === "leads" ? orig("nada") : t === "messages" ? mensagens(msg) : orig(t));
  return b;
}
function mensagens(msg: Linha) {
  let linhas = [msg];
  const q = {
    select() { return q; },
    eq(c: string, v: unknown) { linhas = linhas.filter((l) => l[c] === v); return q; },
    or(f: string) {
      const pares = [...f.matchAll(/and\(sender_id\.eq\.([^,]+),receiver_id\.eq\.([^)]+)\)/g)].map((m) => [m[1], m[2]]);
      linhas = linhas.filter((l) => pares.some(([a, b]) => l.sender_id === a && l.receiver_id === b));
      return q;
    },
    limit() { return q; },
    async maybeSingle() { return { data: linhas[0] ?? null, error: null }; },
  };
  return q as unknown as ReturnType<ReturnType<typeof banco>["sb"]["from"]>;
}

test("CA-7: sem pedido mas com mensagem trocada sobre o imóvel (a conversa existe): o imóvel e o lado, sem pedido nem proposta", async () => {
  globalThis.__CC = bancoComMensagem(ESTRANHO, { property_id: IMOVEL, sender_id: ESTRANHO, receiver_id: DONO });
  const d = await cartoesDaConversa(IMOVEL, DONO);
  assert.equal(d?.lado, "morador");
  assert.equal(d?.pedido, null);
  assert.equal(d?.proposta, null);
  // A resposta do dono também conta (a mensagem no outro sentido).
  globalThis.__CC = bancoComMensagem(ESTRANHO, { property_id: IMOVEL, sender_id: DONO, receiver_id: ESTRANHO });
  assert.equal((await cartoesDaConversa(IMOVEL, DONO))?.lado, "morador");
  // Mensagem sobre OUTRO imóvel não faz da pessoa parte desta conversa.
  globalThis.__CC = bancoComMensagem(ESTRANHO, { property_id: "66666666-6666-4666-8666-666666666666", sender_id: ESTRANHO, receiver_id: DONO });
  assert.equal(await cartoesDaConversa(IMOVEL, DONO), null);
});

test("CA-8 (Pista 3, S9): a proposta do pedido sem versões chega como nula — e o pedido fica", async () => {
  globalThis.__CC = banco(MORADORA);
  const comVersoes = globalThis.__CC;
  // Tira as versões da proposta desta conversa (a do pedido lead-1 entre o dono e a moradora).
  const original = comVersoes.sb.from;
  comVersoes.sb.from = (tabela: string) => {
    const q = original(tabela);
    if (tabela !== "proposta_versoes") return q;
    const vazio = { ...q, select: () => vazio, eq: () => vazio, order: () => vazio, then: (ok: (r: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: [], error: null }).then(ok) };
    return vazio as typeof q;
  };
  const d = await cartoesDaConversa(IMOVEL, DONO);
  assert.ok(d);
  assert.equal(d.proposta, null);
  assert.equal(d.pedido?.id, "lead-1");
});
