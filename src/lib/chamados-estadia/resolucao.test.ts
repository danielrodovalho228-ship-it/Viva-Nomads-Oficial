/*
  E1470 F3 — resolução e equipa (regras puras).
  Roda: node --test --experimental-strip-types src/lib/chamados-estadia/resolucao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIAS_PARA_CONFIRMAR,
  TEXTO_EQUIPE_NO_CHAMADO,
  autorDaMensagem,
  equipeNoChamado,
  podeEncerrar,
  textoDoEncerramento,
  validarMotivoEncerrar,
} from "./resolucao.ts";
import { CONFIRMACAO_MORADOR_H, confirmacaoVencida, moradorPodeResponder } from "../manutencao-solucao.ts";

const H = 3_600_000;
const T0 = Date.parse("2026-12-01T12:00:00Z");
const em = (h: number) => new Date(T0 + h * H);

test("RS-1: a moradora confirma ou reabre em até 7 dias depois do 'resolvido' do proprietário", () => {
  assert.equal(DIAS_PARA_CONFIRMAR, 7);
  assert.equal(CONFIRMACAO_MORADOR_H, 7 * 24);
  const r = { priority: "media" as const, openedAt: em(-10).toISOString(), status: "resolvido", solucaoMarcadaEm: em(0).toISOString() };
  assert.ok(moradorPodeResponder(r, em(167)));
  assert.ok(!moradorPodeResponder(r, em(168)));
  assert.ok(!confirmacaoVencida(r, em(167)));
  assert.ok(confirmacaoVencida(r, em(168)));
  assert.ok(moradorPodeResponder(r, em(49)), "as 48 h antigas já não fecham a janela");
});

test("RS-2: quem abriu (a moradora) encerra o próprio chamado aberto; o proprietário não; o fechado não", () => {
  assert.ok(podeEncerrar({ status: "aberto" }, "inquilino"));
  assert.ok(podeEncerrar({ status: "em_andamento" }, "inquilino"));
  assert.ok(!podeEncerrar({ status: "aberto" }, "proprietario"));
  assert.ok(!podeEncerrar({ status: "resolvido" }, "inquilino"));
  assert.ok(!podeEncerrar({ status: "encerrado" }, "inquilino"));
});

test("RS-3: o motivo é obrigatório (5 a 500 caracteres) e não leva contato de fora", () => {
  assert.equal(validarMotivoEncerrar("").ok, false);
  assert.equal(validarMotivoEncerrar("  abc ").ok, false);
  assert.deepEqual(validarMotivoEncerrar("  Resolvi sozinha  "), { ok: true, motivo: "Resolvi sozinha" });
  assert.equal(validarMotivoEncerrar("x".repeat(501)).ok, false);
  assert.ok(validarMotivoEncerrar("x".repeat(500)).ok);
  const c = validarMotivoEncerrar("me liga no 34 99999-1234");
  assert.equal(c.ok, false);
  assert.match(!c.ok ? c.erro : "", /não são precisos nem permitidos/);
  assert.equal(textoDoEncerramento("Resolvi sozinha"), "Chamado encerrado por quem abriu. Motivo: Resolvi sozinha");
});

test("RS-4: a equipa está no chamado quando pedida ou quando o prazo passa (ou já escreveu nele)", () => {
  assert.ok(!equipeNoChamado({ ajudaPedidaPor: [], prazoPassado: false, equipeEscreveu: false }));
  assert.ok(equipeNoChamado({ ajudaPedidaPor: ["inquilino"], prazoPassado: false, equipeEscreveu: false }));
  assert.ok(equipeNoChamado({ ajudaPedidaPor: [], prazoPassado: true, equipeEscreveu: false }));
  assert.ok(equipeNoChamado({ ajudaPedidaPor: [], prazoPassado: false, equipeEscreveu: true }));
  assert.match(TEXTO_EQUIPE_NO_CHAMADO, /equipe da Viva está neste chamado/);
});

test("RS-5: cada mensagem diz o lado de quem escreveu; quem não é parte é a equipe", () => {
  const p = { uid: "u-mora", ownerId: "u-dono", tenantId: "u-mora" };
  assert.equal(autorDaMensagem("u-mora", p), "voce");
  assert.equal(autorDaMensagem("u-dono", p), "proprietario");
  assert.equal(autorDaMensagem("u-adm", p), "equipe");
  assert.equal(autorDaMensagem("u-mora", { ...p, uid: "u-dono" }), "inquilino");
  assert.equal(autorDaMensagem("u-dono", { ...p, uid: null }), "proprietario", "na Central ninguém é 'você'");
});
