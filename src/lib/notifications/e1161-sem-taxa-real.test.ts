/*
  E1161 — fecho da Pista 3 (mordida do PR 4323, mutante N14). R9 (condição 1) sobre o chamador REAL: a rotina do contrato
  sem taxa (avisarContratosSemTaxa) grava a âncora no sino ANTES do notify() e o notify() grava o seu sino com a MESMA
  refId — o dono fica com UM aviso, com o e-mail ligado e desligado (decisão: o e-mail sai nos dois). A trava irmã em
  e1161-notify.test.ts refaz a sequência à mão; esta corre o código da rotina, que é onde a refId pode faltar.
  Roda: node --test src/lib/notifications/e1161-sem-taxa-real.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { novoBanco, type BancoFalso } from "./e1161-harness/banco.ts";

register("./e1161-harness/loader.mjs", import.meta.url);
const { avisarContratosSemTaxa } = await import("../data/contratos-sem-taxa-servidor.ts");

const g = globalThis as unknown as { __e1161Admin?: BancoFalso; __e1161Emails?: { to: string }[]; __e1161Push?: unknown[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000011";
const CONTRATO = "c0c0c0c0-0000-4000-8000-000000000012";
const LEAD = "e0e0e0e0-0000-4000-8000-000000000013";
const PROPOSTA = "f0f0f0f0-0000-4000-8000-000000000014";
const IMOVEL = "a0a0a0a0-0000-4000-8000-000000000015";
const AGORA = new Date("2026-12-03T15:00:00.000Z");

function mundo(notif_email: boolean | null): BancoFalso {
  const banco = novoBanco({
    profiles: [{ id: DONO, email: "dono@teste.invalid", full_name: "Dono Teste", notif_email, notif_categorias_desligadas: null, is_teste: false, pausada_em: null }],
    contratos: [{ id: CONTRATO, lead_id: LEAD, proposta_id: PROPOSTA, created_at: "2026-12-03T12:00:00.000Z", property_id: IMOVEL, status: "ativo" }],
    cobrancas_fechamento: [],
    propostas: [{ id: PROPOSTA, numero: "ORC-1" }],
    leads: [{ id: LEAD, owner_id: DONO }],
    properties: [{ id: IMOVEL, title: "Apto Centro" }],
    avisos: [],
  });
  g.__e1161Admin = banco;
  g.__e1161Emails = [];
  g.__e1161Push = [];
  return banco;
}

test("R9 (fecho N14). a rotina real do contrato sem taxa dá UM sino ao dono (âncora + notify com a mesma refId)", async () => {
  for (const valor of [true, false, null]) {
    const banco = mundo(valor);
    const r = await avisarContratosSemTaxa(banco as never, AGORA);
    assert.equal(r.avisados, 1, `notif_email=${valor}: a rotina avisa o contrato`);
    const sinos = (banco.tabelas.avisos ?? []).filter((a) => a.usuario_id === DONO && a.evento === "contrato_sem_taxa");
    assert.equal(sinos.length, 1, `notif_email=${valor}: um sino só (a âncora e o notify juntam-se pela refId)`);
    assert.equal(sinos[0].ref_id, CONTRATO, "o sino é o do contrato");
    assert.deepEqual((g.__e1161Emails ?? []).map((e) => e.to), ["dono@teste.invalid"], `notif_email=${valor}: decisão, o e-mail sai`);
    // A segunda passagem da rotina não repete nada.
    const r2 = await avisarContratosSemTaxa(banco as never, AGORA);
    assert.equal(r2.avisados, 0);
    assert.equal((banco.tabelas.avisos ?? []).filter((a) => a.evento === "contrato_sem_taxa").length, 1);
  }
});
