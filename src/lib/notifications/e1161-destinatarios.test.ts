/*
  E1161 — condição 2 do sino (os destinatários novos, um a um), executada: os chamadores REAIS, com o notify() REAL e o
  banco falso do harness e1161-harness/. Todas as pessoas com o e-mail DESLIGADO; no banco há sempre um terceiro (outra
  parte de outra visita do mesmo imóvel, outro morador do mesmo dono) que nunca pode receber nada.
   - visita cancelada: a outra parte e o autor do cancelamento (a cópia); nunca o terceiro;
   - visita expirada: as duas partes da visita; nunca o terceiro;
   - véspera da visita: as duas partes; nunca o terceiro;
   - manutenção (prazo): o dono; no vencido, também o morador da ordem; nunca o morador de outro contrato do dono.
  Com o e-mail desligado o sino aparece; nenhum e-mail sai nos eventos com interruptor e o da manutenção (decisão) sai.
  Roda: node --test src/lib/notifications/e1161-destinatarios.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { novoBanco, type BancoFalso, type Linha } from "./e1161-harness/banco.ts";

register("./e1161-harness/loader.mjs", import.meta.url);
const { avisarVisitaCancelada, expirarVisitasVencidas, vesperaDaVisitaSeFor } = await import("../visitas/avisos-servidor.ts");
const { avisarPrazoManutencao } = await import("../manutencao-avisos.ts");

const g = globalThis as unknown as { __e1161Admin?: BancoFalso; __e1161Emails?: { to: string }[]; __e1161Push?: unknown[] };

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const TERCEIRO = "e0e0e0e0-0000-4000-8000-000000000003";
const IMOVEL = "f0f0f0f0-0000-4000-8000-000000000004";
const VISITA = "90909090-0000-4000-8000-000000000005";
const OUTRA = "91919191-0000-4000-8000-000000000006";

const perfil = (id: string, email: string): Linha => ({ id, email, full_name: "Pessoa Teste", notif_email: false, notif_categorias_desligadas: null, is_teste: false, pausada_em: null });
let banco: BancoFalso;
function mundo(extra: Record<string, Linha[]>) {
  banco = novoBanco({
    profiles: [perfil(DONO, "dono@teste.invalid"), perfil(MORADOR, "morador@teste.invalid"), perfil(TERCEIRO, "terceiro@teste.invalid")],
    properties: [{ id: IMOVEL, title: "Apto Centro", owner_id: DONO, status: "active" }],
    avisos: [],
    automacoes_envios: [],
    ...extra,
  });
  g.__e1161Admin = banco;
  g.__e1161Emails = [];
  g.__e1161Push = [];
}
beforeEach(() => mundo({}));

const comSino = () => [...new Set((banco.tabelas.avisos ?? []).map((a) => a.usuario_id as string))].sort();
const comEmail = () => (g.__e1161Emails ?? []).map((e) => e.to);
const visita = (id: string, tenant: string, extra: Linha): Linha => ({ id, property_id: IMOVEL, owner_id: DONO, tenant_id: tenant, modalidade: "video", motivo_recusa: "Imprevisto", horarios: ["2026-12-10T15:00:00.000Z"], horario_confirmado: null, ...extra });

test("R10. visita cancelada pelo dono, com o e-mail desligado: sino à outra parte e ao autor; nunca ao terceiro", async () => {
  mundo({ visitas_video: [visita(VISITA, MORADOR, { status: "cancelado" }), visita(OUTRA, TERCEIRO, { status: "pedido" })] });
  await avisarVisitaCancelada(banco as never, VISITA, "dono");
  assert.deepEqual(comSino(), [DONO, MORADOR].sort(), "a outra parte e o autor; o terceiro não");
  assert.deepEqual(comEmail(), [], "outros avisos: o interruptor corta o e-mail");
});

test("R10. visita expirada, com o e-mail desligado: sino às duas partes; nunca ao terceiro", async () => {
  mundo({ visitas_video: [visita(VISITA, MORADOR, { status: "pedido", horarios: ["2026-12-01T12:00:00.000Z"] }), visita(OUTRA, TERCEIRO, { status: "pedido", horarios: ["2026-12-20T12:00:00.000Z"] })] });
  const n = await expirarVisitasVencidas(banco as never, new Date("2026-12-03T15:00:00.000Z"));
  assert.equal(n, 1, "só a visita vencida expira");
  assert.deepEqual(comSino(), [DONO, MORADOR].sort());
  assert.deepEqual(comEmail(), []);
});

test("R10. véspera da visita, com o e-mail desligado: sino às duas partes; nunca ao terceiro", async () => {
  mundo({ visitas_video: [visita(VISITA, MORADOR, { status: "confirmado", horario_confirmado: "2026-12-04T15:00:00.000Z" }), visita(OUTRA, TERCEIRO, { status: "confirmado", horario_confirmado: "2026-12-04T15:00:00.000Z" })] });
  // 03/12 15:00 UTC = 12:00 em Brasília (fora do silêncio das 22h–7h); a visita é daqui a 24 h.
  const n = await vesperaDaVisitaSeFor(banco as never, VISITA, new Date("2026-12-03T15:30:00.000Z"));
  assert.equal(n, 2, "as duas partes");
  assert.deepEqual(comSino(), [DONO, MORADOR].sort());
  assert.deepEqual(comEmail(), []);
});

test("R10. manutenção vencida, com o e-mail desligado: o dono e o morador da ordem recebem (decisão: e-mail e sino); o outro morador do dono nunca", async () => {
  mundo({
    service_orders: [
      { id: "o1", priority: "normal", status: "aberta", opened_at: "2026-11-20T12:00:00.000Z", provisoria_em: null, solucao_marcada_em: null, resolved_at: null, solucao_confirmada_em: null, reaberta_em: null, tenant_id: MORADOR, owner_id: DONO, property_id: IMOVEL, properties: { title: "Apto Centro" } },
      { id: "o2", priority: "normal", status: "aberta", opened_at: "2026-11-20T12:00:00.000Z", provisoria_em: null, solucao_marcada_em: null, resolved_at: null, solucao_confirmada_em: null, reaberta_em: null, tenant_id: TERCEIRO, owner_id: DONO, property_id: IMOVEL, properties: { title: "Apto Centro" } },
    ],
    service_order_eventos: [],
  });
  const ok = await avisarPrazoManutencao(banco as never, "o1", "vencido", new Date("2026-12-03T15:00:00.000Z"));
  assert.equal(ok, true);
  assert.deepEqual(comSino(), [DONO, MORADOR].sort());
  assert.deepEqual(comEmail().sort(), ["dono@teste.invalid", "morador@teste.invalid"], "decisão: o e-mail chega mesmo desligado");
});
