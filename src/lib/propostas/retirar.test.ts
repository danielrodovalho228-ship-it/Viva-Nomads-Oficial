/*
  Retirar a contraproposta (decisão do Gerente sobre a dúvida do #4602, mockup 12): quem fez a contraproposta retira-a
  enquanto a outra parte não respondeu; a proposta volta ao estado de ANTES dela (a rodada anterior, o status e o
  prazo de então). Regra pura. Roda: node --test --experimental-strip-types src/lib/propostas/retirar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoAntesDaContraproposta, inicioDoCartaoDaContraproposta, MSG_RETIRAR_NAO_PODE, MSG_RETIRAR_EXPIROU, MSG_RETIRAR_MUDOU } from "./retirar.ts";

const AGORA = new Date("2026-12-12T12:00:00Z");
const base = {
  status: "contraproposta" as const,
  versaoAtual: 2,
  quem: "tenant" as const,
  autorUltimaVersao: "tenant" as const,
  vistoEm: "2026-12-11T10:30:00Z",
  validadeDias: 7,
  validaAte: "2026-12-19T12:00:00Z",
  criadaEmAnterior: "2026-12-11T10:00:00Z",
  agora: AGORA,
};

test("RT-1: a moradora retira a v2 — volta à v1 do dono, 'vista' (ela já a tinha aberto) e o prazo da v1", () => {
  assert.deepEqual(estadoAntesDaContraproposta(base), { ok: true, status: "vista", versaoAtual: 1, validaAte: "2026-12-18T10:00:00.000Z" });
});

test("RT-2: v1 nunca aberta volta 'enviada'; retirar a v3 volta à contraproposta v2", () => {
  const r1 = estadoAntesDaContraproposta({ ...base, vistoEm: null });
  assert.equal(r1.ok && r1.status, "enviada");
  const r3 = estadoAntesDaContraproposta({ ...base, versaoAtual: 3, quem: "owner", autorUltimaVersao: "owner" });
  assert.ok(r3.ok);
  assert.equal(r3.ok && r3.status, "contraproposta");
  assert.equal(r3.ok && r3.versaoAtual, 2);
});

test("RT-3: só quem fez a última contraproposta, só em 'contraproposta', nunca a 1.ª versão", () => {
  assert.deepEqual(estadoAntesDaContraproposta({ ...base, quem: "owner" }), { ok: false, erro: MSG_RETIRAR_NAO_PODE });
  for (const status of ["enviada", "vista", "aceita", "recusada", "expirada", "em_contrato", "contrato_assinado"] as const)
    assert.deepEqual(estadoAntesDaContraproposta({ ...base, status }), { ok: false, erro: MSG_RETIRAR_NAO_PODE }, status);
  assert.deepEqual(estadoAntesDaContraproposta({ ...base, versaoAtual: 1 }), { ok: false, erro: MSG_RETIRAR_NAO_PODE });
});

test("RT-4: com o prazo da contraproposta vencido (ainda sem o carimbo de expirada) não se retira", () => {
  assert.deepEqual(estadoAntesDaContraproposta({ ...base, validaAte: "2026-12-12T11:59:59Z" }), { ok: false, erro: MSG_RETIRAR_EXPIROU });
});

test("RT-5: o início do cartão que a contraproposta deixou na conversa (o mesmo texto que o envio grava)", () => {
  assert.equal(inicioDoCartaoDaContraproposta("ORC-2026-0087", 2), "Contraproposta ORC-2026-0087 (versão 2).");
});

test("RT-6 (Pista 3, V7): sem a rodada anterior (ou com a data dela ilegível) — 'a proposta mudou', nunca um erro", () => {
  for (const criadaEmAnterior of [null, "", "não é data"])
    assert.deepEqual(estadoAntesDaContraproposta({ ...base, criadaEmAnterior }), { ok: false, erro: MSG_RETIRAR_MUDOU }, String(criadaEmAnterior));
});
