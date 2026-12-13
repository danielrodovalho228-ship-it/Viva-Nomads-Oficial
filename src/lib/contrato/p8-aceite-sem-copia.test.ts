/*
  #4563, ponto 8 da ronda do coordenador (11/12): o caso raro do aceite DEPOIS da 0390 sem a cópia guardada.
  Antes, o contrato tratava-o como "anterior à regra" e levava os valores do anúncio do dia, sem aviso a ninguém.
  Decisão do Gerente: sem tocar na 0390,
    • um aceite posterior à marca da 0390 sem a cópia NÃO regista contrato;
    • a tela pede ao proprietário que aceite a candidatura outra vez;
    • cria-se um alerta no admin com o erro registado.
  A marca é uma constante única com a hora em que a 0390 entrou em produção. Momento do aceite ausente ou ilegível =
  posterior (fecha-se a porta, nunca se abre).
  Corre as acções REAIS registrarContrato e carregarFechamento sobre o banco falso (harness ./p8-harness/loader.mjs).
  Roda: node --test src/lib/contrato/p8-aceite-sem-copia.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./p8-harness/loader.mjs", import.meta.url);
const { registrarContrato } = await import("../data/actions.ts");
const { carregarFechamento } = await import("../data/fechamento-servidor.ts");
// O módulo da regra (a marca) pode ainda não existir: a prova fica vermelha teste a teste, não no import.
const regra = (await import("./aceite-sem-copia.ts").catch(() => ({}))) as Record<string, unknown>;

const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const LEAD = "33333333-0000-4000-8000-000000000003";
const IMOVEL = "44444444-0000-4000-8000-000000000004";

/** A hora em que a 0390 ficou aplicada e registada em produção (Action "Aplicar migrações em produção", job producao). */
const MARCA = "2026-12-12T02:20:45.087Z";
const depois = (ms: number) => new Date(Date.parse(MARCA) + ms).toISOString();
const PEDE_ACEITAR_DE_NOVO = /Aceite a candidatura outra vez/;

type Linha = Record<string, unknown>;
let B: ReturnType<typeof criarBanco>;
let SESSAO: ReturnType<typeof criarBanco>;

function montar(lead: Linha, extra: Record<string, Linha[]> = {}) {
  const inicial: Record<string, Linha[]> = {
    leads: [{ id: LEAD, owner_id: DONO, tenant_id: MORADOR, property_id: IMOVEL, status: "accepted", decided_by: DONO, accepted_plan: "essencial", accepted_commission_rate: 0.1, inicio_desejado: null, fim_desejado: null, ...lead }],
    properties: [{ id: IMOVEL, owner_id: DONO, title: "Apartamento de teste", monthly_price: 3000, min_period_days: 30, max_period_days: null }],
    profiles: [
      { id: DONO, full_name: "Dono", email: "dono@teste.invalid", plan: "essencial" },
      { id: MORADOR, full_name: "Morador", email: "morador@teste.invalid" },
    ],
    valores_do_aceite: [],
    contratos: [],
    contrato_blocos: [],
    avisos_daniel: [],
    ...extra,
  };
  B = criarBanco(inicial);
  // A sessão vê as MESMAS linhas (os arrays são partilhados), com o utilizador logado.
  SESSAO = criarBanco(B.banco);
  const sessao = { ...SESSAO.admin, auth: { getUser: async () => ({ data: { user: { id: DONO } } }) } };
  (globalThis as Record<string, unknown>).__p8Sessao = sessao;
  (globalThis as Record<string, unknown>).__p8Admin = B.admin;
  (globalThis as Record<string, unknown>).__p8Avisos = [];
}

const ENTRADA = (() => {
  const d = new Date(Date.now() + 10 * 86400000);
  return d.toISOString().slice(0, 10);
})();
const entrada = { leadId: LEAD, faixa: "media_estadia", prazoTotalMeses: 2, tamanhoBlocoMeses: 2, qtdOcupantes: 1, inicioISO: ENTRADA };
const erro = (r: unknown) => String((r as { error?: string }).error ?? "");
const lead = () => B.banco.leads[0];
const alertas = () => B.banco.avisos_daniel ?? [];

beforeEach(() => montar({ accepted_at: depois(60 * 60 * 1000) }));

// ─── 1. O contrato não se regista ───────────────────────────────────────────────────────────────────────────────────

test("P1 aceite depois da marca sem a cópia: registrarContrato recusa e nenhum contrato nasce", async () => {
  const r = await registrarContrato(entrada);
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.match(erro(r), PEDE_ACEITAR_DE_NOVO);
  assert.equal(B.banco.contratos.length, 0, "nenhum contrato");
  assert.equal(B.banco.contrato_blocos.length, 0, "nenhum bloco");
});

test("P1 a conferência prévia (soConferir, a que a tela corre antes do documento e da taxa) também recusa", async () => {
  const r = await registrarContrato(entrada, { soConferir: true });
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.match(erro(r), PEDE_ACEITAR_DE_NOVO);
});

test("P1 /api/contrato e /api/comissao (carregarFechamento) também recusam, com a mesma frase", async () => {
  const f = (await carregarFechamento(LEAD)) as { status?: number; error?: string };
  assert.equal(f.status, 409, JSON.stringify(f));
  assert.match(String(f.error), PEDE_ACEITAR_DE_NOVO);
});

// ─── 2. A tela pede ao proprietário que aceite outra vez ─────────────────────────────────────────────────────────────

test("P2 a frase pede o aceite outra vez e a candidatura volta a esperar a decisão do dono (pode aceitar de novo)", async () => {
  const aceitoEm = lead().accepted_at;
  const r = await registrarContrato(entrada, { soConferir: true });
  assert.equal(erro(r), regra.MSG_ACEITE_SEM_COPIA, "a frase única da regra");
  assert.equal(lead().status, "new", "a candidatura volta a 'new': o botão Aceitar reaparece");
  assert.equal(lead().accepted_at, null);
  assert.equal(lead().accepted_plan, null);
  assert.notEqual(aceitoEm, null);
});

test("P2 a tela do fecho mostra o erro da conferência prévia (o texto que vem do servidor)", async () => {
  const { readFileSync } = await import("node:fs");
  const tela = readFileSync(new URL("../../app/(dashboard)/dashboard/fechamento/closing-flow.tsx", import.meta.url), "utf8");
  assert.match(tela, /registrarContrato\(entradaDoContrato, \{ soConferir: true \}\)[\s\S]{0,200}if \(!conferido\.ok\) \{\s*setErroContrato\(conferido\.error/);
});

test("P2 com um contrato já gravado desta candidatura, a candidatura NÃO se desfaz (só recusa e alerta)", async () => {
  montar({ accepted_at: depois(1000) }, { contratos: [{ id: "c0000000-0000-4000-8000-00000000000c", lead_id: LEAD, property_id: IMOVEL, proposta_id: null }] });
  const f = (await carregarFechamento(LEAD)) as { status?: number; error?: string };
  assert.equal(f.status, 409, JSON.stringify(f));
  assert.equal(lead().status, "accepted", "não se desfaz com contrato");
  assert.equal(alertas().length, 1);
  assert.match(String(alertas()[0].corpo), /NÃO foi desfeita/, "o alerta diz que ficou por desfazer");
});

test("P2 corrida: o aceite mudou entre a leitura e o desfazer (outro accepted_at): não se desfaz o aceite de outro", async () => {
  const outro = depois(5 * 60 * 1000);
  B.antesDe("leads", "update", (b) => void (b.leads[0].accepted_at = outro));
  const r = await registrarContrato(entrada, { soConferir: true });
  assert.equal(r.ok, false);
  assert.equal(lead().status, "accepted", "o aceite novo fica");
  assert.equal(lead().accepted_at, outro);
  assert.match(String(alertas()[0].corpo), /NÃO foi desfeita/);
});

// ─── 3. O alerta no admin, com o erro registado ──────────────────────────────────────────────────────────────────────

test("P3 cria-se UM alerta no admin (avisos_daniel) com a candidatura, o momento do aceite e o erro", async () => {
  const aceitoEm = String(lead().accepted_at);
  await registrarContrato(entrada);
  assert.equal(alertas().length, 1, JSON.stringify(alertas()));
  const a = alertas()[0];
  assert.equal(a.prioridade, "P1");
  assert.match(String(a.assunto), /cópia/i);
  assert.ok(String(a.corpo).includes(LEAD), "a candidatura no alerta");
  assert.ok(String(a.corpo).includes(aceitoEm), "o momento do aceite no alerta");
  assert.match(String(a.corpo), /sem a cópia dos valores do aceite/);
  assert.match(String(a.corpo), /contrato não foi registado/);
  assert.match(String(a.corpo), /voltou a esperar a decisão do proprietário/, "o alerta diz que a candidatura se desfez");
  assert.equal(lead().status, "new");
});

test("P3 momento do aceite ilegível: o erro da leitura fica no alerta e a porta fecha", async () => {
  montar({ accepted_at: depois(1000) });
  let escritasLeads = 0;
  // Só a leitura de serviço do momento do aceite (a que pede accepted_at) falha; o resto lê como sempre.
  const original = B.admin.from;
  (globalThis as Record<string, unknown>).__p8Admin = {
    ...B.admin,
    from(t: string) {
      const q = original(t) as Record<string, unknown> & { select: (c?: string) => unknown };
      if (t !== "leads") return q;
      const sel = q.select;
      const upd = q.update as (...a: unknown[]) => unknown;
      q.update = (...a: unknown[]) => (escritasLeads++, upd(...a));
      q.select = (c?: string) => {
        if (!String(c ?? "").includes("accepted_at")) return sel(c);
        const erroLido = { data: null, error: { code: "XX000", message: "falha forçada em leads:select" } };
        const falha: Record<string, unknown> = { maybeSingle: async () => erroLido, single: async () => erroLido, then: (ok: (r: unknown) => unknown) => Promise.resolve(erroLido).then(ok) };
        for (const m of ["eq", "is", "in", "order", "limit", "not"]) falha[m] = () => falha;
        return falha;
      };
      return q;
    },
  };
  const f = (await carregarFechamento(LEAD)) as { status?: number; error?: string };
  assert.equal(f.status, 409, JSON.stringify(f));
  assert.match(String(f.error), PEDE_ACEITAR_DE_NOVO);
  assert.equal(alertas().length, 1);
  assert.match(String(alertas()[0].corpo), /falha forçada em leads:select/);
  assert.equal(lead().status, "accepted", "sem o momento lido, não se desfaz às cegas");
  assert.equal(escritasLeads, 0, "nenhuma escrita na candidatura sem o momento lido");
  assert.match(String(alertas()[0].corpo), /Momento do aceite: ilegível/);
});

// ─── A marca ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test("M1 a marca é uma constante única, com a hora da entrada da 0390 em produção", () => {
  assert.equal(regra.MARCA_0390_EM_PRODUCAO, MARCA);
});

test("M2 sem momento, momento ilegível ou na própria marca = posterior (fecha-se a porta)", () => {
  const f = regra.aceiteDepoisDaMarca as ((v: unknown) => boolean) | undefined;
  assert.equal(typeof f, "function");
  for (const v of [undefined, null, "", "lixo", 42, MARCA, depois(1)]) assert.equal(f!(v), true, String(v));
  assert.equal(f!(depois(-1)), false);
  assert.equal(f!("2026-11-30T10:00:00Z"), false);
});

test("M3 aceite sem momento (accepted_at nulo): recusa e alerta", async () => {
  montar({ accepted_at: null });
  const r = await registrarContrato(entrada);
  assert.equal(r.ok, false);
  assert.match(erro(r), PEDE_ACEITAR_DE_NOVO);
  assert.equal(B.banco.contratos.length, 0);
  assert.equal(alertas().length, 1);
});

// ─── Controlos: o que não muda ───────────────────────────────────────────────────────────────────────────────────────

test("C1 aceite ANTES da marca sem cópia: o caminho de antes (valores do anúncio), sem alerta", async () => {
  montar({ accepted_at: depois(-1000) });
  const r = await registrarContrato(entrada);
  assert.equal(r.ok, true, erro(r));
  assert.equal(B.banco.contratos.length, 1);
  assert.equal(Number(B.banco.contratos[0].aluguel_mensal), 3000);
  assert.equal(alertas().length, 0);
  assert.equal(lead().status, "accepted");
});

test("C2 aceite depois da marca COM a cópia: o contrato leva o aluguel da cópia, sem alerta", async () => {
  montar({ accepted_at: depois(1000) }, { valores_do_aceite: [{ lead_id: LEAD, aluguel_mensal: 2800, condominio: 0, contas_fixas: 0, limpeza_estadia: null }] });
  const r = await registrarContrato(entrada);
  assert.equal(r.ok, true, erro(r));
  assert.equal(Number(B.banco.contratos[0].aluguel_mensal), 2800);
  assert.equal(alertas().length, 0);
});
