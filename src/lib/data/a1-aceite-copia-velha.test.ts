/*
  #4563, achado A1 da Pista 3 (menor): a cópia do aceite (valores_do_aceite, 0390) gravava-se ANTES da mudança condicional
  da candidatura para "accepted". Se essa mudança falhasse, a candidatura ficava "new" com uma cópia que a 0390 não deixa
  trocar nem apagar (só select e insert); o dono mudava o preço e o aceite seguinte ficava com a cópia VELHA.
  A cura: a cópia grava-se depois de a candidatura mudar; se a cópia falhar, o aceite desfaz-se (condicional) e não avisa.
  Corre a acção REAL com o Supabase falso (harness ./a1-aceite-harness/loader.mjs).
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./a1-aceite-harness/loader.mjs", import.meta.url);
const { aceitarCandidatura } = await import("./leads-actions.ts");

const DONO = "11111111-0000-4000-8000-000000000001";
const MORADOR = "22222222-0000-4000-8000-000000000002";
const LEAD = "33333333-0000-4000-8000-000000000003";
const IMOVEL = "44444444-0000-4000-8000-000000000004";

type Linha = Record<string, unknown>;
interface Estado {
  lead: Linha;
  imovel: Linha;
  copias: Linha[];
  falhaUpdateLead: number; // quantas mudanças da candidatura para "accepted" ainda falham
  falhaCopia: boolean;
  ordem: string[];
}
let E: Estado;

/** Supabase falso, só com o que a acção usa: leads, properties, valores_do_aceite e profiles. */
function cliente(): unknown {
  return {
    auth: { getUser: async () => ({ data: { user: { id: DONO } } }) },
    from(tabela: string) {
      const filtros: [string, unknown][] = [];
      let op: "select" | "update" | "upsert" = "select";
      let valores: Linha = {};
      let opcoesUpsert: { ignoreDuplicates?: boolean } = {};
      const casa = (l: Linha) => filtros.every(([c, v]) => l[c] === v);
      const corre = () => {
        if (tabela === "leads") {
          if (op === "update") {
            const aceitar = valores.status === "accepted";
            E.ordem.push(aceitar ? "lead:accepted" : `lead:${String(valores.status)}`);
            if (aceitar && E.falhaUpdateLead > 0) {
              E.falhaUpdateLead--;
              return { data: null, error: { message: "falha forçada", code: "XX000" } };
            }
            if (!casa(E.lead)) return { data: [], error: null };
            Object.assign(E.lead, valores);
            return { data: [{ id: E.lead.id }], error: null };
          }
          return { data: casa(E.lead) ? { ...E.lead } : null, error: null };
        }
        if (tabela === "properties") return { data: casa(E.imovel) ? { ...E.imovel } : null, error: null };
        if (tabela === "valores_do_aceite") {
          if (op === "upsert") {
            E.ordem.push("copia");
            if (E.falhaCopia) return { data: null, error: { message: "falha forçada da cópia" } };
            const ja = E.copias.find((c) => c.lead_id === valores.lead_id);
            if (ja && opcoesUpsert.ignoreDuplicates) return { data: null, error: null };
            if (ja) return { data: null, error: { message: "permission denied for table valores_do_aceite", code: "42501" } };
            E.copias.push({ ...valores });
            return { data: null, error: null };
          }
          return { data: E.copias.find(casa) ?? null, error: null };
        }
        if (tabela === "profiles") return { data: { email: "morador@exemplo.invalid", full_name: "Morador" }, error: null };
        return { data: null, error: null };
      };
      const q = {
        select() { return q; },
        eq(c: string, v: unknown) { filtros.push([c, v]); return q; },
        update(v: Linha) { op = "update"; valores = v; return q; },
        upsert(v: Linha, o: { ignoreDuplicates?: boolean }) { op = "upsert"; valores = v; opcoesUpsert = o ?? {}; return Promise.resolve(corre()); },
        maybeSingle() { return Promise.resolve(corre()); },
        then(ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) { return Promise.resolve(corre()).then(ok, ko); },
      };
      return q;
    },
  };
}

beforeEach(() => {
  E = {
    lead: { id: LEAD, owner_id: DONO, tenant_id: MORADOR, status: "new", property_id: IMOVEL, inicio_desejado: null },
    imovel: { id: IMOVEL, monthly_price: 3000, condo_fee: 400, utilities_mode: "fixo", utilities_estimate: 150, limpeza_estadia: null },
    copias: [],
    falhaUpdateLead: 0,
    falhaCopia: false,
    ordem: [],
  };
  const c = cliente();
  (globalThis as Record<string, unknown>).__a1Sessao = c;
  (globalThis as Record<string, unknown>).__a1Admin = c;
  (globalThis as Record<string, unknown>).__a1Avisos = [];
});

test("A1 o aceite que falha não deixa cópia: o dono muda o preço e o aceite seguinte leva o preço novo", async () => {
  E.falhaUpdateLead = 1;
  const r1 = await aceitarCandidatura(LEAD);
  assert.equal(r1.ok, false, "o primeiro aceite falha");
  assert.equal(E.lead.status, "new");
  assert.equal(E.copias.length, 0, "nenhuma cópia fica de um aceite que falhou");

  E.imovel.monthly_price = 3600; // o dono muda o preço antes de aceitar de novo
  const r2 = await aceitarCandidatura(LEAD);
  assert.equal(r2.ok, true);
  assert.equal(E.lead.status, "accepted");
  assert.equal(E.copias.length, 1);
  assert.equal(Number(E.copias[0].aluguel_mensal), 3600, "a cópia é a do aceite que valeu, não a do que falhou");
});

test("A1 a cópia grava-se depois de a candidatura mudar para aceite", async () => {
  const r = await aceitarCandidatura(LEAD);
  assert.equal(r.ok, true);
  assert.deepEqual(E.ordem, ["lead:accepted", "copia"]);
  assert.equal(((globalThis as Record<string, unknown>).__a1Avisos as unknown[]).length, 1, "avisa o morador uma vez");
});

test("A1 sem a cópia gravada, o aceite desfaz-se (condicional) e o morador não é avisado", async () => {
  E.falhaCopia = true;
  const r = await aceitarCandidatura(LEAD);
  assert.equal(r.ok, false);
  assert.equal(E.lead.status, "new", "a candidatura volta a nova");
  for (const c of ["accepted_at", "decided_by", "accepted_plan", "accepted_commission_rate", "accepted_commission_origem", "accepted_commission_faixa"])
    assert.equal(E.lead[c], null, `${c} limpo`);
  assert.equal(((globalThis as Record<string, unknown>).__a1Avisos as unknown[]).length, 0, "nenhum aviso");
  assert.deepEqual(E.ordem, ["lead:accepted", "copia", "lead:new"]);

  // Depois, o aceite volta a poder correr e leva a cópia do momento.
  E.falhaCopia = false;
  E.imovel.monthly_price = 3200;
  const r2 = await aceitarCandidatura(LEAD);
  assert.equal(r2.ok, true);
  assert.equal(Number(E.copias[0].aluguel_mensal), 3200);
});

test("A1 dois cliques: só o que mudou a candidatura grava a cópia e avisa", async () => {
  const [a, b] = await Promise.all([aceitarCandidatura(LEAD), aceitarCandidatura(LEAD)]);
  assert.equal([a, b].filter((r) => r.ok).length, 1);
  assert.equal(E.copias.length, 1);
  assert.equal(((globalThis as Record<string, unknown>).__a1Avisos as unknown[]).length, 1);
});

test("A1 o desfazer só toca no aceite desta chamada: aceite, com o mesmo accepted_at", async () => {
  const { readFileSync } = await import("node:fs");
  const f = readFileSync(new URL("./leads-actions.ts", import.meta.url), "utf8");
  const i = f.indexOf("if (!(await guardarCopiaDoAceite(admin, leadId, lead.property_id as string))) {");
  assert.ok(i > 0);
  const bloco = f.slice(i, f.indexOf("return { ok: false", i));
  assert.match(bloco, /status: "new"/);
  assert.match(bloco, /\.eq\("id", leadId\)/);
  assert.match(bloco, /\.eq\("status", "accepted"\)/);
  assert.match(bloco, /\.eq\("accepted_at", aceitoEm\)/);
  assert.match(f, /accepted_at: aceitoEm,/, "o aceite grava o mesmo instante que o desfazer procura");
});
