/*
  Pista 3 — mordida do #4634 (V5, caminho vivo: avisosDeRemedicao). O defeito:
   P3-V1 o 1.º aviso do imóvel falha e o 2.º (outra medição do mesmo imóvel) entrega: a 1.ª medição ficava SEM marca,
         e o cron do dia seguinte mandava um segundo "Meça de novo" ao dono pelo mesmo imóvel. Antes do #4634 era um
         aviso por imóvel; tem de continuar a ser: entregue o aviso do imóvel, as medições dele desta corrida ficam marcadas.
   P3-V2 se nenhuma medição do imóvel entrega, nenhuma fica marcada (o cron de amanhã tenta de novo).
  Roda: node --test src/lib/notifications/e4634-um-aviso-por-imovel-pista3.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./v4-harness/loader.mjs", import.meta.url);
const { avisosDeRemedicao } = await import("../internet-medida-servidor.ts");

type G = { __v4Admin?: unknown; __v4Resultado?: unknown; __v4Notify?: unknown[] };
const g = globalThis as unknown as G;
beforeEach(() => {
  g.__v4Admin = undefined;
  g.__v4Resultado = undefined;
  g.__v4Notify = [];
});

const DONO = "b0000000-0000-4000-8000-000000000001";
const IMOVEL = "c0000000-0000-4000-8000-000000000001";
const DIA = 86_400_000;
const agora = new Date("2026-12-12T12:00:00.000Z");
const medicao = (id: string) => ({
  id,
  property_id: IMOVEL,
  papel: "dono",
  validada: true,
  avisado_remedir_em: null,
  medido_em: new Date(agora.getTime() - 170 * DIA).toISOString(),
  valido_ate: new Date(agora.getTime() + 10 * DIA).toISOString(),
  properties: { owner_id: DONO, title: "Casa", address: "Centro", city: "Lisboa" },
});
const banco = () => criarBanco({ internet_medicoes: [medicao("m1"), medicao("m2")], profiles: [{ id: DONO, email: "dono@teste.invalid", full_name: "Dono" }] });
const marcas = (b: ReturnType<typeof criarBanco>) => (b.banco.internet_medicoes as Record<string, unknown>[]).map((l) => l.avisado_remedir_em ?? null);

/** O 1.º envio da corrida não entrega; os seguintes entregam. */
function primeiroFalha(b: ReturnType<typeof criarBanco>) {
  const orig = b.admin.from.bind(b.admin);
  let n = 0;
  (b.admin as { from: unknown }).from = (t: string) => {
    if (t === "profiles") g.__v4Resultado = n++ === 0 ? { email: false, whatsapp: false } : { email: true, whatsapp: false };
    return orig(t);
  };
}

test("P3-V1 falhou na 1.ª medição e entregou na 2.ª: um aviso só por imóvel, também no cron do dia seguinte", async () => {
  const b = banco();
  primeiroFalha(b);
  const r1 = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r1.avisosInternet, 1);
  assert.equal(g.__v4Notify!.length, 2, "tentou duas vezes na corrida");
  assert.ok(marcas(b).every((m) => typeof m === "string"), `as duas medições do imóvel avisado ficam marcadas: ${JSON.stringify(marcas(b))}`);
  g.__v4Notify = [];
  const amanha = new Date(agora.getTime() + DIA);
  const r2 = await avisosDeRemedicao(b.admin as never, amanha);
  assert.equal(r2.avisosInternet, 0, "o dono já foi avisado deste imóvel");
  assert.equal(g.__v4Notify!.length, 0);
});

test("P3-V2 nenhuma medição do imóvel entregou: nenhuma fica marcada", async () => {
  const b = banco();
  g.__v4Resultado = { email: false, whatsapp: false };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 0);
  assert.deepEqual(marcas(b), [null, null]);
});

test("P3-B1 o filtro gt do banco falso é estrito (igual não passa) e ignora o nulo", async () => {
  const b = criarBanco({ t: [{ id: "a", v: 1 }, { id: "b", v: 2 }, { id: "c", v: 3 }, { id: "d", v: null }] });
  const { data } = await (b.admin as unknown as { from: (t: string) => { select: (c: string) => { gt: (c: string, v: number) => Promise<{ data: { id: string }[] }> } } }).from("t").select("id").gt("v", 2);
  assert.deepEqual(data.map((l) => l.id), ["c"]);
});
