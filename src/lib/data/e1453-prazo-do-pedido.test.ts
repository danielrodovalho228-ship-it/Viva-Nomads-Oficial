/*
  E1453 (D-2408b) — o prazo da estadia do lado de quem PEDE não era imposto no servidor. A trava dos 30 a 180 dias do
  #4573 cobre só quem anuncia; a tela do anúncio bloqueia, mas o servidor aceitava qualquer período:
   • "Pedir para morar" (requestLead): gravava o lead com 5 dias, 400 dias ou abaixo do mínimo ou acima do máximo próprios do imóvel;
   • o calendário / Reservar (solicitarReserva): gravava a mensagem de interesse com qualquer período;
   • a geração do contrato (registrarContrato): verificava os 30 a 180, mas não o mínimo nem o máximo próprios do imóvel.
  Decisão do Gerente (dúvida 1 do PR): o máximo próprio do imóvel (max_period_days) entra nos mesmos três caminhos.
  Corre as acções REAIS com um Supabase falso que regista cada escrita (harness ./e1453-prazo-harness/loader.mjs).
  Roda: node --test src/lib/data/e1453-prazo-do-pedido.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1453-prazo-harness/loader.mjs", import.meta.url);
const { requestLead, registrarContrato } = await import("./actions.ts");
const { solicitarReserva } = await import("./reservas-actions.ts");
const { addDias } = await import("../availability.ts");

const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const IMOVEL = "44444444-0000-4000-8000-000000000004";
const LEAD = "55555555-0000-4000-8000-000000000005";
const ENTRADA = "2027-03-01"; // sempre no futuro do relógio do teste
const saida = (dias: number) => addDias(ENTRADA, dias);

type Linha = Record<string, unknown>;
interface Estado {
  usuario: string;
  imovel: Linha;
  leadExistente: Linha | null;
  janelaDoLead: Linha;
  escritas: string[]; // "tabela:operação"
}
let E: Estado;

function cliente(): unknown {
  return {
    auth: { getUser: async () => ({ data: { user: { id: E.usuario } } }) },
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }), remove: async () => ({ data: null, error: null }) }) },
    rpc: async () => ({ data: [{ email: "dono@exemplo.test", phone: null, full_name: "Dora Dona" }], error: null }),
    from(tabela: string) {
      const filtros: [string, unknown][] = [];
      let op = "select";
      let colunas = "";
      const corre = (unico: boolean) => {
        if (op !== "select") {
          E.escritas.push(`${tabela}:${op}`);
          const linha = { id: tabela === "leads" ? LEAD : "99999999-0000-4000-8000-000000000009" };
          return { data: unico ? linha : [linha], error: null, count: 1 };
        }
        const f = Object.fromEntries(filtros);
        if (tabela === "properties") return { data: unico ? { ...E.imovel } : [{ ...E.imovel }], error: null };
        if (tabela === "leads") {
          if (colunas.includes("inicio_desejado")) return { data: { ...E.janelaDoLead }, error: null };
          // #4563, ponto 8: sem a cópia do aceite, só o aceite anterior à marca da 0390 segue (o deste teste é anterior).
          if (colunas.includes("accepted_at")) return { data: { accepted_at: "2026-11-30T12:00:00Z" }, error: null };
          if (f.status === "accepted") return { data: { id: LEAD, owner_id: DONO, tenant_id: MORADOR, property_id: IMOVEL }, error: null };
          if (f.tenant_id && f.property_id) return { data: E.leadExistente, error: null };
          return { data: unico ? null : [], error: null, count: 0 };
        }
        // O CPF sintético de teste que o repositório já usa nos outros testes (não é de ninguém).
        if (tabela === "profiles") return { data: { full_name: "Mara Moradora", motivo_estadia: null, person_type: "pf", cpf: "52998224725" }, error: null };
        if (tabela === "documentos_inquilino") return { data: [{ tipo: "identidade" }, { tipo: "renda" }], error: null };
        return { data: unico ? null : [], error: null, count: 0 };
      };
      const q: Record<string, unknown> = {};
      const encadear = () => q;
      for (const m of ["order", "limit", "in", "is", "neq", "gte", "lte", "lt", "gt", "not", "or", "match", "filter", "range", "returns", "overlaps", "contains"]) q[m] = encadear;
      q.select = (c?: string) => ((colunas = String(c ?? "")), q);
      q.eq = (c: string, v: unknown) => (filtros.push([c, v]), q);
      for (const m of ["insert", "update", "upsert", "delete"]) q[m] = () => ((op = op === "select" ? m : op), q);
      q.maybeSingle = () => Promise.resolve(corre(true));
      q.single = () => Promise.resolve(corre(true));
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(corre(false)).then(ok, ko);
      return q;
    },
  };
}

beforeEach(() => {
  E = {
    usuario: MORADOR,
    imovel: { id: IMOVEL, owner_id: DONO, title: "Apartamento de teste", max_guests: 4, min_period_days: 30, monthly_price: 3000, status: "active" },
    leadExistente: null,
    janelaDoLead: { inicio_desejado: null, fim_desejado: null },
    escritas: [],
  };
  const c = cliente();
  (globalThis as Record<string, unknown>).__e1453Sessao = c;
  (globalThis as Record<string, unknown>).__e1453Admin = c;
  (globalThis as Record<string, unknown>).__e1453Avisos = [];
});

const avisos = () => ((globalThis as Record<string, unknown>).__e1453Avisos as unknown[]).length;
const pedir = (dias: number) => requestLead(IMOVEL, "x", "candidatura", undefined, ENTRADA, undefined, 1, saida(dias));
const erro = (r: unknown) => String((r as { error?: string }).error ?? "");

// ─── 1. "Pedir para morar" (requestLead) ─────────────────────────────────────────────────────────────────────────────
for (const [nome, dias, minimo, padrao] of [
  ["5 dias", 5, 30, /entre 30 e 180 dias/],
  ["400 dias", 400, 30, /entre 30 e 180 dias/],
  ["60 dias num imóvel de mínimo 90", 60, 90, /Estadia mínima de 90 dias neste imóvel/],
  ["120 dias num imóvel de máximo 90", 120, 30, /Estadia máxima de 90 dias neste imóvel/],
] as const) {
  test(`R1 Pedir para morar com ${nome}: o servidor recusa e nada se grava, nada se avisa`, async () => {
    E.imovel = { ...E.imovel, min_period_days: minimo, max_period_days: /máxima/.test(padrao.source) ? 90 : null };
    const r = await pedir(dias);
    assert.equal(r.ok, false, `recusado: ${JSON.stringify(r)}`);
    assert.match(erro(r), padrao);
    assert.match(erro(r), new RegExp(`Este período tem ${dias} dias`));
    assert.deepEqual(E.escritas, [], "nenhuma escrita: nem lead, nem conversa, nem marca");
    assert.equal(avisos(), 0, "o dono não é avisado");
  });
}

test("R2 candidatura repetida (lead ainda sem resposta) com 5 dias: o período gravado não muda", async () => {
  E.leadExistente = { id: LEAD, status: "new" };
  const r = await pedir(5);
  assert.equal(r.ok, false);
  assert.deepEqual(E.escritas, [], "nem update do lead, nem mensagem");
});

test("R3 controlo: 90 dias num imóvel de mínimo 90 grava o lead como antes", async () => {
  E.imovel = { ...E.imovel, min_period_days: 90 };
  const r = await pedir(90);
  assert.equal(r.ok, true, erro(r));
  assert.ok(E.escritas.includes("leads:insert"), JSON.stringify(E.escritas));
});

test("R4 controlo: 180 dias (o teto) e 30 dias (o piso) num imóvel sem mínimo escrito passam", async () => {
  E.imovel = { ...E.imovel, min_period_days: null };
  assert.equal((await pedir(180)).ok, true);
  assert.equal((await pedir(30)).ok, true);
});

test("R5 controlo: candidatura sem saída (período a combinar) segue como antes", async () => {
  const r = await requestLead(IMOVEL, "x", "candidatura", undefined, ENTRADA, undefined, 1, undefined);
  assert.equal(r.ok, true, erro(r));
  assert.ok(E.escritas.includes("leads:insert"));
});

// ─── 2. Calendário / Reservar (solicitarReserva) ─────────────────────────────────────────────────────────────────────
for (const [nome, dias, minimo, padrao] of [
  ["5 dias", 5, 30, /entre 30 e 180 dias/],
  ["400 dias", 400, 30, /entre 30 e 180 dias/],
  ["60 dias num imóvel de mínimo 90", 60, 90, /Estadia mínima de 90 dias neste imóvel/],
  ["120 dias num imóvel de máximo 90", 120, 30, /Estadia máxima de 90 dias neste imóvel/],
] as const) {
  test(`S1 Reservar no calendário com ${nome}: o servidor recusa antes de gravar a mensagem de interesse`, async () => {
    E.imovel = { ...E.imovel, min_period_days: minimo, max_period_days: /máxima/.test(padrao.source) ? 90 : null };
    const r = await solicitarReserva(IMOVEL, ENTRADA, saida(dias));
    assert.equal(r.ok, false, `recusado: ${JSON.stringify(r)}`);
    assert.match(erro(r), padrao);
    assert.deepEqual(E.escritas, [], "nenhuma mensagem gravada");
  });
}

test("S2 Reservar com datas que não são datas: recusa sem gravar", async () => {
  const r = await solicitarReserva(IMOVEL, "amanhã", "2027-13-40");
  assert.equal(r.ok, false);
  assert.deepEqual(E.escritas, []);
});

test("R6 controlo: 90 dias num imóvel de máximo 90 grava o lead", async () => {
  E.imovel = { ...E.imovel, max_period_days: 90 };
  assert.equal((await pedir(90)).ok, true);
  assert.ok(E.escritas.includes("leads:insert"));
});

test("S3 controlo: 90 dias num imóvel de mínimo 90 grava a mensagem como antes", async () => {
  E.imovel = { ...E.imovel, min_period_days: 90 };
  const r = await solicitarReserva(IMOVEL, ENTRADA, saida(90));
  assert.equal(r.ok, true, erro(r));
  assert.deepEqual(E.escritas, ["messages:insert"]);
});

// ─── 3. Geração do contrato (registrarContrato) ──────────────────────────────────────────────────────────────────────
const contrato = (extra: Linha) =>
  registrarContrato(
    { leadId: LEAD, faixa: "temporada", qtdOcupantes: 1, inicioISO: ENTRADA, garantia: "caucao", ...extra } as never,
    { soConferir: true },
  );

test("C1 contrato de 2 meses (60 dias) num imóvel de mínimo 90: recusado pelo mínimo do imóvel", async () => {
  E.usuario = DONO;
  E.imovel = { ...E.imovel, min_period_days: 90 };
  const r = await contrato({ prazoTotalMeses: 2 });
  assert.equal(r.ok, false, `recusado: ${JSON.stringify(r)}`);
  assert.match(erro(r), /estadia mínima deste imóvel \(90 dias\)/);
  assert.deepEqual(E.escritas, []);
});

test("C2 contrato pela janela exata da candidatura (60 dias) num imóvel de mínimo 90: recusado", async () => {
  E.usuario = DONO;
  E.imovel = { ...E.imovel, min_period_days: 90 };
  E.janelaDoLead = { inicio_desejado: ENTRADA, fim_desejado: saida(60) };
  const r = await contrato({ prazoTotalMeses: 2, prazoTotalDias: 60 });
  assert.equal(r.ok, false, `recusado: ${JSON.stringify(r)}`);
  assert.match(erro(r), /estadia mínima deste imóvel \(90 dias\)/);
});

test("C4 contrato de 4 meses (120 dias) num imóvel de máximo 90: recusado pelo máximo do imóvel", async () => {
  E.usuario = DONO;
  E.imovel = { ...E.imovel, max_period_days: 90 };
  const r = await contrato({ prazoTotalMeses: 4 });
  assert.equal(r.ok, false, `recusado: ${JSON.stringify(r)}`);
  assert.match(erro(r), /passa da estadia máxima deste imóvel \(90 dias\)/);
  assert.deepEqual(E.escritas, []);
});

test("C3b controlo: 3 meses num imóvel de mínimo 90 e máximo 90 passa a conferência inteira", async () => {
  E.usuario = DONO;
  E.imovel = { ...E.imovel, min_period_days: 90, max_period_days: 90 };
  const r = await contrato({ prazoTotalMeses: 3 });
  assert.equal(r.ok, true, erro(r));
  assert.equal((r as { conferido?: boolean }).conferido, true);
});

test("C3 controlo: 3 meses num imóvel de mínimo 90 passa a conferência inteira (soConferir)", async () => {
  E.usuario = DONO;
  E.imovel = { ...E.imovel, min_period_days: 90 };
  const r = await contrato({ prazoTotalMeses: 3 });
  assert.equal(r.ok, true, erro(r));
  assert.equal((r as { conferido?: boolean }).conferido, true, "chegou ao fim da conferência: as travas antes do prazo passaram");
});
