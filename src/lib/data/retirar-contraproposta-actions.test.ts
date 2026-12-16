/*
  Retirar a contraproposta — a ação REAL (retirarContraproposta) sobre um banco em memória que muda de verdade
  (harness dos cartões: os clientes do Supabase são o banco; o notify LANÇA, e por isso qualquer aviso falha o teste).
  Prova: a versão sai, a proposta volta à rodada anterior (status e prazo de então), o cartão que a contraproposta
  deixou na conversa sai, e nada mais muda; só quem a fez, só antes da resposta; nenhum aviso (o sino não mexe).
  Roda: node --test --experimental-strip-types src/lib/data/retirar-contraproposta-actions.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./cartoes-conversa-harness/loader.mjs", import.meta.url);

const DONO = "11111111-1111-4111-8111-111111111111";
const MORADORA = "22222222-2222-4222-8222-222222222222";
const ESTRANHO = "33333333-3333-4333-8333-333333333333";
const IMOVEL = "55555555-5555-4555-8555-555555555555";
const PROP = "66666666-6666-4666-8666-666666666666";
const CONV = "conv-1";

type Linha = Record<string, unknown>;
const versao = (n: number, autor: string, criada_em: string): Linha => ({ id: `v${n}`, proposta_id: PROP, versao: n, autor, valor_base: 3000 + n, criada_em });

function banco(usuario: string | null, o: { status?: string; versaoAtual?: number; validaAte?: string; falharDeleteVersao?: boolean; respostaNoMeio?: boolean; contraNoMeio?: boolean; semAnterior?: boolean; semAtual?: boolean } = {}) {
  const versaoAtual = o.versaoAtual ?? 2;
  const vs = [versao(1, "owner", "2026-12-11T10:00:00Z"), versao(2, "tenant", "2026-12-12T09:00:00Z"), versao(3, "owner", "2026-12-12T10:00:00Z")]
    .slice(0, versaoAtual)
    .filter((v) => !(o.semAnterior && v.versao === versaoAtual - 1) && !(o.semAtual && v.versao === versaoAtual));
  const t: Record<string, Linha[]> = {
    propostas: [
      {
        id: PROP, numero: "ORC-2026-0087", lead_id: "lead-1", property_id: IMOVEL, owner_id: DONO, tenant_id: MORADORA, status: o.status ?? "contraproposta",
        versao_atual: versaoAtual, validade_dias: 7, valida_ate: o.validaAte ?? "2099-01-01T00:00:00.000Z", visto_em: "2026-12-11T10:30:00Z", atualizada_em: "2026-12-12T09:00:00Z",
      },
    ],
    proposta_versoes: vs,
    messages: [
      { id: "m1", conversation_id: CONV, sender_id: DONO, receiver_id: MORADORA, proposta_id: PROP, body: "Proposta ORC-2026-0087 enviada. Total do contrato: R$ 1." },
      { id: "m2", conversation_id: CONV, sender_id: MORADORA, receiver_id: DONO, proposta_id: null, body: "Fiz a contraproposta no cartão." },
      { id: "m3", conversation_id: CONV, sender_id: MORADORA, receiver_id: DONO, proposta_id: PROP, body: "Contraproposta ORC-2026-0087 (versão 2). Total do contrato: R$ 2." },
      // Um cartão do OUTRO lado que começa igual (citação): nunca sai — só o de quem fez a contraproposta.
      { id: "m-dono", conversation_id: CONV, sender_id: DONO, receiver_id: MORADORA, proposta_id: PROP, body: "Contraproposta ORC-2026-0087 (versão 2). Recebida, vou ver." },
      ...(versaoAtual >= 3 ? [{ id: "m4", conversation_id: CONV, sender_id: DONO, receiver_id: MORADORA, proposta_id: PROP, body: "Contraproposta ORC-2026-0087 (versão 3). Total do contrato: R$ 3." }] : []),
    ],
  };
  const escritas: string[] = [];
  const leituras: string[] = [];
  const consulta = (tabela: string) => {
    leituras.push(tabela);
    const filtros: ((l: Linha) => boolean)[] = [];
    const colunas: string[] = [];
    let acao: { tipo: "select" } | { tipo: "update"; valores: Linha } | { tipo: "delete" } = { tipo: "select" };
    const casam = () => (t[tabela] ?? []).filter((l) => filtros.every((f) => f(l)));
    const executar = () => {
      const alvo = casam();
      if (acao.tipo === "update") {
        // Pista 3 (V2): o update da proposta só vale com a guarda de corrida (a versão de agora no filtro).
        if (tabela === "propostas" && !colunas.includes("versao_atual")) {
          escritas.push("update propostas SEM a guarda de corrida");
          return { data: null, error: { message: "update da proposta sem a guarda de corrida" } };
        }
        const valores = acao.valores;
        for (const l of alvo) Object.assign(l, valores);
        escritas.push(`update ${tabela} ${alvo.length}`);
      }
      if (acao.tipo === "delete") {
        if (tabela === "proposta_versoes" && o.falharDeleteVersao) return { data: null, error: { message: "falhou" } };
        t[tabela] = (t[tabela] ?? []).filter((l) => !alvo.includes(l));
        escritas.push(`delete ${tabela} ${alvo.length}`);
      }
      const copia = alvo.map((l) => ({ ...l }));
      // Corrida: a outra parte aceita logo depois de a ação ler a proposta (antes do update).
      if (tabela === "propostas" && acao.tipo === "select" && o.respostaNoMeio) for (const l of alvo) l.status = "aceita";
      // Corrida: a outra parte contrapropõe logo depois da leitura (a versão avança; o status continua "contraproposta").
      if (tabela === "propostas" && acao.tipo === "select" && o.contraNoMeio) for (const l of alvo) l.versao_atual = 3;
      return { data: copia, error: null };
    };
    const q = {
      select() { return q; },
      eq(c: string, v: unknown) { colunas.push(c); filtros.push((l) => l[c] === v); return q; },
      in(c: string, vs: unknown[]) { filtros.push((l) => vs.includes(l[c])); return q; },
      like(c: string, padrao: string) {
        const re = new RegExp("^" + padrao.split("%").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
        filtros.push((l) => re.test(String(l[c])));
        return q;
      },
      order() { return q; },
      limit() { return q; },
      update(valores: Linha) { acao = { tipo: "update", valores }; return q; },
      delete() { acao = { tipo: "delete" }; return q; },
      insert() { escritas.push(`insert ${tabela}`); return q; },
      async maybeSingle() { const r = executar(); return { data: (r.data as Linha[] | null)?.[0] ?? null, error: r.error }; },
      then(ok: (r: unknown) => unknown, erro?: (e: unknown) => unknown) { return Promise.resolve(executar()).then(ok, erro); },
    };
    return q;
  };
  return {
    sb: {
      auth: { async getUser() { return { data: { user: usuario ? { id: usuario } : null }, error: null }; } },
      from: consulta,
      rpc() { escritas.push("rpc"); return Promise.resolve({ data: null, error: null }); },
    },
    t,
    escritas,
    leituras,
  };
}

// O harness lê o banco em globalThis.__CC; aqui o acesso é local e tipado (o outro teste do harness tem o seu tipo).
type Banco = ReturnType<typeof banco>;
const G = globalThis as unknown as { __CC: Banco };

const { retirarContraproposta } = await import("./retirar-contraproposta-actions.ts");
const { MSG_RETIRAR_MUDOU } = await import("../propostas/retirar.ts");

test("RA-1: a moradora retira a v2 — a versão sai, a proposta volta à v1 'vista' com o prazo da v1, o cartão da v2 sai da conversa", async () => {
  G.__CC = banco(MORADORA);
  const r = await retirarContraproposta(PROP);
  assert.deepEqual(r, { ok: true, versaoAtual: 1, mensagensApagadas: ["m3"] });
  const p = G.__CC.t.propostas[0];
  assert.equal(p.status, "vista");
  assert.equal(p.versao_atual, 1);
  assert.equal(p.valida_ate, "2026-12-18T10:00:00.000Z");
  assert.deepEqual(G.__CC.t.proposta_versoes.map((v) => v.versao), [1]);
  // O que ela escreveu à mão fica (só o cartão da contraproposta sai); o cartão da v1 fica.
  assert.deepEqual(G.__CC.t.messages.map((m) => m.id), ["m1", "m2", "m-dono"]);
});

test("RA-2: o dono retira a v3 — volta à contraproposta v2 da moradora; só o cartão da v3 sai", async () => {
  G.__CC = banco(DONO, { versaoAtual: 3 });
  const r = await retirarContraproposta(PROP);
  assert.deepEqual(r, { ok: true, versaoAtual: 2, mensagensApagadas: ["m4"] });
  const p = G.__CC.t.propostas[0];
  assert.equal(p.status, "contraproposta");
  assert.equal(p.versao_atual, 2);
  assert.equal(p.valida_ate, "2026-12-19T09:00:00.000Z");
  assert.deepEqual(G.__CC.t.proposta_versoes.map((v) => v.versao), [1, 2]);
  assert.deepEqual(G.__CC.t.messages.map((m) => m.id), ["m1", "m2", "m3", "m-dono"]);
});

test("RA-3: quem não fez a contraproposta, um estranho, sem sessão ou id inválido não retiram — e nada muda", async () => {
  for (const [quem, id] of [[DONO, PROP], [ESTRANHO, PROP], [null, PROP], [MORADORA, "nao-e-uuid"]] as const) {
    G.__CC = banco(quem);
    // O estranho não vê a proposta pela sessão (RLS): no banco de teste, a leitura da sessão é a mesma; a ação recusa pela parte.
    const r = await retirarContraproposta(id);
    assert.equal(r.ok, false, `${quem} ${id}`);
    assert.deepEqual(G.__CC.escritas, [], `${quem}: nada escrito`);
    assert.equal(G.__CC.t.proposta_versoes.length, 2);
  }
});

test("RA-4: proposta já respondida (aceita/recusada) ou com o prazo vencido não se retira", async () => {
  for (const o of [{ status: "aceita" }, { status: "recusada" }, { validaAte: "2020-01-01T00:00:00Z" }]) {
    G.__CC = banco(MORADORA, o);
    const r = await retirarContraproposta(PROP);
    assert.equal(r.ok, false, JSON.stringify(o));
    assert.deepEqual(G.__CC.escritas, [], JSON.stringify(o));
  }
});

test("RA-5: a versão não sai (falha ao apagar) — a proposta volta exatamente como estava e o cartão fica", async () => {
  G.__CC = banco(MORADORA, { falharDeleteVersao: true });
  const r = await retirarContraproposta(PROP);
  assert.equal(r.ok, false);
  const p = G.__CC.t.propostas[0];
  assert.equal(p.status, "contraproposta");
  assert.equal(p.versao_atual, 2);
  assert.equal(p.valida_ate, "2099-01-01T00:00:00.000Z");
  assert.deepEqual(G.__CC.t.messages.map((m) => m.id), ["m1", "m2", "m3", "m-dono"]);
});

test("RA-7: a outra parte responde no meio (aceita) — a resposta ganha: nada é retirado, a versão e o cartão ficam", async () => {
  G.__CC = banco(MORADORA, { respostaNoMeio: true });
  const r = await retirarContraproposta(PROP);
  assert.equal(r.ok, false);
  assert.equal(G.__CC.t.propostas[0].status, "aceita");
  assert.equal(G.__CC.t.propostas[0].versao_atual, 2);
  assert.deepEqual(G.__CC.t.proposta_versoes.map((v) => v.versao), [1, 2]);
  assert.equal(G.__CC.t.messages.length, 4);
});

test("RA-8: id que não é UUID nem chega ao banco", async () => {
  G.__CC = banco(MORADORA);
  assert.equal((await retirarContraproposta("1 or 1=1")).ok, false);
  assert.deepEqual(G.__CC.leituras, []);
});

test("RA-9 (Pista 3, V2): a outra parte contrapropõe no meio — a versão avançou: nada é retirado nem apagado", async () => {
  G.__CC = banco(MORADORA, { contraNoMeio: true });
  const r = await retirarContraproposta(PROP);
  assert.deepEqual(r, { ok: false, error: MSG_RETIRAR_MUDOU });
  assert.equal(G.__CC.t.propostas[0].versao_atual, 3);
  assert.equal(G.__CC.t.propostas[0].status, "contraproposta");
  assert.deepEqual(G.__CC.t.proposta_versoes.map((v) => v.versao), [1, 2]);
  assert.equal(G.__CC.t.messages.length, 4);
  assert.ok(!G.__CC.escritas.some((e) => e.startsWith("delete")), "nada apagado");
});

test("RA-10 (Pista 3, V7): sem a versão anterior no banco — MSG_RETIRAR_MUDOU, sem update e sem apagar nada", async () => {
  G.__CC = banco(MORADORA, { semAnterior: true });
  const r = await retirarContraproposta(PROP);
  assert.deepEqual(r, { ok: false, error: MSG_RETIRAR_MUDOU });
  assert.deepEqual(G.__CC.escritas, []);
  assert.equal(G.__CC.t.propostas[0].versao_atual, 2);
  assert.equal(G.__CC.t.messages.length, 4);
});

test("RA-11: sem a versão vigente no banco — MSG_RETIRAR_MUDOU, sem update e sem apagar nada", async () => {
  G.__CC = banco(MORADORA, { semAtual: true });
  assert.deepEqual(await retirarContraproposta(PROP), { ok: false, error: MSG_RETIRAR_MUDOU });
  assert.deepEqual(G.__CC.escritas, []);
});

test("RA-6: nenhum aviso — o notify do harness lança, e a fonte da ação não chama notify, avisos nem resolverAvisos", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./retirar-contraproposta-actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\bnotify\(|resolverAvisos|avisarOutraParte|notifications/);
});
