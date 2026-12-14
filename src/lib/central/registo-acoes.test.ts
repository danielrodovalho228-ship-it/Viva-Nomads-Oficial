/*
  Central da equipe, fatia 0 (mockup central-equipe-sequencia-completa, tela 7, aprovado pelo Daniel em 12/12/2026): o
  registo de acções. Cada decisão da equipe fica escrita, com quem a fez e quando; não se edita nem se apaga.
  Aqui: as acções e os seus rótulos, o motivo obrigatório (devolver, recusar, marcar urgente…), a validação antes de
  gravar e a linha como a tela a escreve ("Casa 3 quartos, Tibery · por Daniel · hoje, 9h02").
  Roda: node --test src/lib/central/registo-acoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACOES_REGISTO, ALVOS_REGISTO, cursorDoRegisto, linhaDoRegisto, quandoNoRegisto, validarAcaoEquipe } from "./registo-acoes.ts";

// 12/12/2026 10h00 em Brasília (13h00 UTC).
const AGORA = new Date("2026-12-12T13:00:00Z");

test("devolver, recusar, decidir contestação, marcar urgente e fechar alerta exigem o motivo; aprovar não", () => {
  const exigem = Object.entries(ACOES_REGISTO).filter(([, a]) => a.exigeMotivo).map(([k]) => k).sort();
  assert.deepEqual(exigem, ["alerta_fechado", "anuncio_devolvido", "contestacao_decidida", "credenciamento_recusado", "documento_recusado", "item_marcado_urgente"]);
  assert.equal(ACOES_REGISTO.anuncio_aprovado.exigeMotivo, false);
});

test("os rótulos das acções do mockup", () => {
  assert.equal(ACOES_REGISTO.anuncio_aprovado.rotulo, "Anúncio aprovado");
  assert.equal(ACOES_REGISTO.documento_recusado.rotulo, "Documento recusado");
  assert.equal(ACOES_REGISTO.contestacao_decidida.rotulo, "Contestação decidida");
  assert.equal(ACOES_REGISTO.conta_marcada_teste.rotulo, "Conta marcada como teste");
  assert.equal(ACOES_REGISTO.acesso_admin.rotulo, "Acesso ao admin");
});

test("validar: acção e alvo conhecidos, rótulo do alvo, motivo quando exigido (com espaços não conta)", () => {
  const base = { acao: "anuncio_aprovado", alvoTipo: "anuncio", alvoRotulo: "Casa 3 quartos, Tibery" };
  assert.deepEqual(validarAcaoEquipe(base), { ok: true, motivo: null, alvoRotulo: "Casa 3 quartos, Tibery" });
  assert.deepEqual(validarAcaoEquipe({ ...base, acao: "apagar_tudo" }), { ok: false, erro: "acao" });
  assert.deepEqual(validarAcaoEquipe({ ...base, alvoTipo: "planeta" }), { ok: false, erro: "alvo" });
  assert.deepEqual(validarAcaoEquipe({ ...base, alvoRotulo: "   " }), { ok: false, erro: "alvo" });
  assert.deepEqual(validarAcaoEquipe({ ...base, alvoRotulo: "x".repeat(161) }), { ok: false, erro: "alvo" });
  const recusa = { acao: "documento_recusado", alvoTipo: "documento", alvoRotulo: "Matrícula do imóvel" };
  assert.deepEqual(validarAcaoEquipe(recusa), { ok: false, erro: "motivo" });
  assert.deepEqual(validarAcaoEquipe({ ...recusa, motivo: "   " }), { ok: false, erro: "motivo" });
  assert.deepEqual(validarAcaoEquipe({ ...recusa, motivo: "ok" }), { ok: false, erro: "motivo" });
  assert.deepEqual(validarAcaoEquipe({ ...recusa, motivo: "x".repeat(501) }), { ok: false, erro: "motivo" });
  assert.deepEqual(validarAcaoEquipe({ ...recusa, motivo: "  Matrícula ilegível " }), { ok: true, motivo: "Matrícula ilegível", alvoRotulo: "Matrícula do imóvel" });
  // Motivo opcional, quando dado, também passa pelo tamanho.
  assert.deepEqual(validarAcaoEquipe({ ...base, motivo: "ok" }), { ok: false, erro: "motivo" });
});

test("os alvos têm todos rótulo e são os da Central", () => {
  // ASSERÇÃO ALTERADA (Central 4e, 0405): o alvo "contrato" entra (o rasto de um contrato). Antes: sem "contrato".
  assert.deepEqual(Object.keys(ALVOS_REGISTO).sort(), ["admin", "alerta", "anuncio", "atendimento", "conta", "contestacao", "contrato", "credenciamento", "documento", "equipe"]);
});

test("quando: hoje, ontem, este ano e outro ano, no fuso de Brasília", () => {
  assert.equal(quandoNoRegisto("2026-12-12T12:02:00Z", AGORA), "hoje, 9h02");
  assert.equal(quandoNoRegisto("2026-12-12T03:30:00Z", AGORA), "hoje, 0h30");
  assert.equal(quandoNoRegisto("2026-12-12T02:59:00Z", AGORA), "ontem, 23h59");
  assert.equal(quandoNoRegisto("2026-12-11T20:20:00Z", AGORA), "ontem, 17h20");
  assert.equal(quandoNoRegisto("2026-11-03T12:12:00Z", AGORA), "3 de novembro, 9h12");
  assert.equal(quandoNoRegisto("2025-12-11T12:12:00Z", AGORA), "11 de dezembro de 2025, 9h12");
});

test("a linha da tela: acção, alvo, quem e quando; motivo registado; acesso ao admin diz quem entrou", () => {
  assert.deepEqual(
    linhaDoRegisto({ acao: "anuncio_aprovado", alvo_rotulo: "Casa 3 quartos, Tibery", autor_nome: "Daniel", motivo: null, criado_em: "2026-12-12T12:02:00Z" }, AGORA),
    { titulo: "Anúncio aprovado", detalhe: "Casa 3 quartos, Tibery · por Daniel · hoje, 9h02", motivo: null }
  );
  assert.deepEqual(
    linhaDoRegisto({ acao: "documento_recusado", alvo_rotulo: "Matrícula do imóvel", autor_nome: "Allinne", motivo: "Matrícula ilegível", criado_em: "2026-12-12T11:47:00Z" }, AGORA),
    { titulo: "Documento recusado", detalhe: "Matrícula do imóvel · por Allinne · hoje, 8h47 · motivo registado", motivo: "Matrícula ilegível" }
  );
  assert.deepEqual(
    linhaDoRegisto({ acao: "acesso_admin", alvo_rotulo: "Central da equipe", autor_nome: "Allinne", motivo: null, criado_em: "2026-12-12T11:30:00Z" }, AGORA),
    { titulo: "Acesso ao admin", detalhe: "Allinne entrou · hoje, 8h30", motivo: null }
  );
  // Acção que o código ainda não conhece (gravada por uma versão mais nova) aparece pelo código, nunca some.
  assert.equal(linhaDoRegisto({ acao: "acao_futura", alvo_rotulo: "X", autor_nome: "D", motivo: null, criado_em: "2026-12-12T12:02:00Z" }, AGORA).titulo, "acao_futura");
});

test("o cursor da página: só um inteiro positivo da URL", () => {
  assert.equal(cursorDoRegisto("120"), 120);
  for (const v of [undefined, "", "0", "-3", "1.5", "abc", "12abc", ["5"], "1".repeat(17)]) assert.equal(cursorDoRegisto(v as string | undefined), null, String(v));
});
