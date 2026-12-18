/*
  E1418 F1 — os motivos do pedido (até 3, pela ordem de importância; decisão do Daniel de 12/12/2026). A lista é a
  constante MOTIVOS que já existe; a partilha vem desligada; saúde só vai aos proprietários com autorização expressa.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { MOTIVOS } from "./pedidos.ts";
import {
  MOTIVOS_POR_PEDIDO,
  PREFIRO_NAO_DIZER,
  ESCOLHA_VAZIA,
  alternarMotivo,
  escolhaCheia,
  validarMotivos,
  motivoParaOsDonos,
  textoMotivosNaRevisao,
  pedeAutorizacaoDeSaude,
} from "./motivos-pedido.ts";

test("MP-1: o limite é 3 e a lista é a constante MOTIVOS (nenhuma lista nova)", () => {
  assert.equal(MOTIVOS_POR_PEDIDO, 3);
  const r = validarMotivos({ motivos: MOTIVOS.map((m) => m.key).slice(0, 3) });
  assert.equal(r.ok, true);
  assert.equal(validarMotivos({ motivos: ["inventado"] }).ok, false);
});

test("MP-2: escolher guarda a ordem de importância; tirar mantém a ordem dos outros", () => {
  let e = ESCOLHA_VAZIA;
  e = alternarMotivo(e, "relocacao_corporativa");
  e = alternarMotivo(e, "trabalho_remoto");
  e = alternarMotivo(e, "mudanca_familiar");
  assert.deepEqual(e.motivos, ["relocacao_corporativa", "trabalho_remoto", "mudanca_familiar"]);
  assert.equal(escolhaCheia(e), true);
  e = alternarMotivo(e, "trabalho_remoto");
  assert.deepEqual(e.motivos, ["relocacao_corporativa", "mudanca_familiar"]);
  assert.equal(escolhaCheia(e), false);
});

test("MP-3: com 3, o quarto não entra (é preciso tirar um primeiro)", () => {
  let e = ESCOLHA_VAZIA;
  for (const k of ["relocacao_corporativa", "trabalho_remoto", "mudanca_familiar", "viagem_longa"]) e = alternarMotivo(e, k);
  assert.deepEqual(e.motivos, ["relocacao_corporativa", "trabalho_remoto", "mudanca_familiar"]);
  assert.equal(alternarMotivo(e, "chave-que-nao-existe"), e);
  // Também com lugar livre: uma chave fora da lista MOTIVOS nunca entra.
  assert.deepEqual(alternarMotivo(ESCOLHA_VAZIA, "chave-que-nao-existe"), ESCOLHA_VAZIA);
});

test("MP-4: 'Prefiro não dizer' é a resposta e não se mistura com os outros", () => {
  let e = alternarMotivo(alternarMotivo(ESCOLHA_VAZIA, "trabalho_remoto"), PREFIRO_NAO_DIZER);
  assert.deepEqual(e, { motivos: [], prefiroNaoDizer: true });
  e = alternarMotivo(e, "viagem_longa");
  assert.deepEqual(e, { motivos: ["viagem_longa"], prefiroNaoDizer: false });
  assert.deepEqual(alternarMotivo(alternarMotivo(ESCOLHA_VAZIA, PREFIRO_NAO_DIZER), PREFIRO_NAO_DIZER), ESCOLHA_VAZIA);
});

test("MP-5: o servidor recusa mais de 3, repetidos e lixo; motivos são opcionais", () => {
  assert.deepEqual(validarMotivos({}), { ok: true, v: { motivos: [], partilhar: false, saudeAutorizada: false } });
  const quatro = validarMotivos({ motivos: ["trabalho_remoto", "viagem_longa", "outro", "mudanca_familiar"] });
  assert.equal(quatro.ok, false);
  assert.match(quatro.ok ? "" : quatro.erro, /até 3/);
  assert.equal(validarMotivos({ motivos: ["outro", "outro"] }).ok, false);
  assert.equal(validarMotivos({ motivos: "outro" }).ok, false);
  assert.equal(validarMotivos({ motivos: "ab" }).ok, false);
});

test("MP-6: a partilha só liga com true explícito (desligada por omissão)", () => {
  for (const p of [undefined, "true", 1, "on", null]) {
    const r = validarMotivos({ motivos: ["trabalho_remoto"], partilhar: p });
    assert.equal(r.ok && r.v.partilhar, false, String(p));
  }
  const r = validarMotivos({ motivos: ["trabalho_remoto"], partilhar: true });
  assert.equal(r.ok && r.v.partilhar, true);
});

test("MP-7: os proprietários veem o primeiro motivo só se a partilha estiver ligada", () => {
  const v = { motivos: ["relocacao_corporativa", "trabalho_remoto"] as const, saudeAutorizada: false };
  assert.equal(motivoParaOsDonos({ ...v, motivos: [...v.motivos], partilhar: false }), null);
  assert.equal(motivoParaOsDonos({ ...v, motivos: [...v.motivos], partilhar: true }), "relocacao_corporativa");
  assert.equal(motivoParaOsDonos({ motivos: [], partilhar: true, saudeAutorizada: false }), null);
});

test("MP-8: saúde só com autorização expressa; sem ela, salta para o motivo seguinte", () => {
  const sem = validarMotivos({ motivos: ["tratamento_medico", "viagem_longa"], partilhar: true, autorizoSaude: "sim" });
  assert.equal(sem.ok && sem.v.saudeAutorizada, false);
  assert.equal(sem.ok && motivoParaOsDonos(sem.v), "viagem_longa");
  const so = validarMotivos({ motivos: ["tratamento_medico"], partilhar: true });
  assert.equal(so.ok && motivoParaOsDonos(so.v), null);
  const com = validarMotivos({ motivos: ["tratamento_medico", "viagem_longa"], partilhar: true, autorizoSaude: true });
  assert.equal(com.ok && com.v.saudeAutorizada, true);
  assert.equal(com.ok && motivoParaOsDonos(com.v), "tratamento_medico");
  // Autorizar sem partilhar não vale nada.
  const naoPartilha = validarMotivos({ motivos: ["tratamento_medico"], partilhar: false, autorizoSaude: true });
  assert.equal(naoPartilha.ok && naoPartilha.v.saudeAutorizada, false);
});

test("MP-9: a autorização de saúde só se pede quando há saúde e a partilha está ligada", () => {
  assert.equal(pedeAutorizacaoDeSaude(["tratamento_medico"], true), true);
  assert.equal(pedeAutorizacaoDeSaude(["tratamento_medico"], false), false);
  assert.equal(pedeAutorizacaoDeSaude(["viagem_longa"], true), false);
});

test("MP-10: a linha da revisão", () => {
  assert.equal(textoMotivosNaRevisao({ motivos: ["a", "b", "c"], partilhar: false, prefiroNaoDizer: false }), "3 escolhidos · não partilhados");
  assert.equal(textoMotivosNaRevisao({ motivos: ["a"], partilhar: true, prefiroNaoDizer: false }), "1 escolhido · partilhado");
  assert.equal(textoMotivosNaRevisao({ motivos: [], partilhar: false, prefiroNaoDizer: true }), "Prefiro não dizer");
  assert.equal(textoMotivosNaRevisao({ motivos: [], partilhar: true, prefiroNaoDizer: false }), "Nenhum escolhido");
});
