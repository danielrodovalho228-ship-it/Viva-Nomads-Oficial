/*
  E1470 F2 — prazos e avisos dos chamados da estadia (PURO). Roda:
  node --test --experimental-strip-types src/lib/chamados-estadia/prazos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TEXTO_AJUDA_PEDIDA,
  TEXTO_PRAZO_PASSADO,
  canaisDoAvisoNovo,
  podePedirAjuda,
  prazoPassado,
} from "./prazos.ts";

const H = 3_600_000;
const ABERTO = Date.UTC(2026, 11, 12, 12);
const em = (h: number) => new Date(ABERTO + h * H);
const ordem = (x: object = {}) => ({ priority: "media" as const, openedAt: new Date(ABERTO).toISOString(), status: "aberto", ...x });

test("PZ-1: o prazo da 1ª resposta passa às 24 h (normal) e às 4 h (urgente), e só sem resposta", () => {
  assert.equal(prazoPassado(ordem(), em(23.9)), false);
  assert.equal(prazoPassado(ordem(), em(24.1)), true);
  assert.equal(prazoPassado(ordem({ priority: "urgente" }), em(3.9)), false);
  assert.equal(prazoPassado(ordem({ priority: "urgente" }), em(4.1)), true);
  assert.equal(prazoPassado(ordem({ firstResponseAt: em(30).toISOString() }), em(40)), false, "respondido: o prazo da 1ª resposta acabou");
  for (const status of ["resolvido", "encerrado"]) assert.equal(prazoPassado(ordem({ status }), em(100)), false, status);
  assert.equal(prazoPassado(ordem({ status: "em_andamento" }), em(25)), true, "em atendimento sem mensagem ainda conta");
});

test("PZ-2: com o prazo passado, cada lado pede ajuda à Viva uma vez", () => {
  const p = { ordem: ordem(), agora: em(25) };
  assert.equal(podePedirAjuda({ ...p, papel: "inquilino", jaPediram: [] }), true);
  assert.equal(podePedirAjuda({ ...p, papel: "proprietario", jaPediram: [] }), true);
  assert.equal(podePedirAjuda({ ...p, papel: "inquilino", jaPediram: ["inquilino"] }), false);
  assert.equal(podePedirAjuda({ ...p, papel: "proprietario", jaPediram: ["inquilino"] }), true);
  assert.equal(podePedirAjuda({ ordem: ordem(), agora: em(2), papel: "inquilino", jaPediram: [] }), false, "no prazo: não");
});

test("PZ-3: o aviso do chamado novo — push e sino sempre; WhatsApp só no urgente, com celular e a preferência ligada", () => {
  const dono = { telefone: "(34) 99999-1234", notifWhatsapp: true };
  assert.deepEqual(canaisDoAvisoNovo("urgente", dono), { whatsapp: true, prazoHoje: true });
  assert.deepEqual(canaisDoAvisoNovo("media", dono), { whatsapp: false, prazoHoje: false });
  assert.deepEqual(canaisDoAvisoNovo("baixa", dono), { whatsapp: false, prazoHoje: false });
  assert.equal(canaisDoAvisoNovo("urgente", { ...dono, notifWhatsapp: false }).whatsapp, false, "a preferência manda");
  assert.equal(canaisDoAvisoNovo("urgente", { ...dono, telefone: null }).whatsapp, false);
  assert.equal(canaisDoAvisoNovo("urgente", { ...dono, telefone: "123" }).whatsapp, false, "celular incompleto");
  assert.equal(canaisDoAvisoNovo("urgente", { telefone: dono.telefone, notifWhatsapp: null }).whatsapp, true, "sem preferência gravada: ligado (o padrão)");
});

test("PZ-4: os textos do prazo passado e da ajuda pedida", () => {
  assert.match(TEXTO_PRAZO_PASSADO, /^Prazo passado/);
  assert.match(TEXTO_PRAZO_PASSADO, /pedir ajuda à Viva/);
  assert.match(TEXTO_AJUDA_PEDIDA, /Viva/);
});
