/*
  V4 + caminho vivo da V5 — o aviso só conta como dado quando algum canal o entregou.
  V4: definirChaveSms grava aviso_telefone_em (e conta "avisados") só se o notify entregou; sem entrega, o pedido fica
      por avisar e a próxima ligação da chave volta a tentar.
  V5 (caminho vivo: a nova medição da internet): avisosDeRemedicao marca a medição antes de avisar; se o aviso não
      saiu, desfaz a marca (só a que ele próprio pôs) e não conta o aviso, para o cron do dia seguinte tentar de novo.
  Corre o código REAL pelo harness v4-harness sobre o banco falso da casa.
  Roda: node --test src/lib/notifications/v4-aviso-so-entregue.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./v4-harness/loader.mjs", import.meta.url);
const { definirChaveSms } = await import("../data/pedidos-admin.ts");
const { avisosDeRemedicao } = await import("../internet-medida-servidor.ts");

type G = { __v4Admin?: unknown; __v4Resultado?: unknown; __v4Notify?: unknown[] };
const g = globalThis as unknown as G;
beforeEach(() => {
  g.__v4Admin = undefined;
  g.__v4Resultado = undefined;
  g.__v4Notify = [];
});

const INQ = "a0000000-0000-4000-8000-000000000001";
const DONO = "b0000000-0000-4000-8000-000000000001";
const IMOVEL = "c0000000-0000-4000-8000-000000000001";
const DIA = 86_400_000;
const daqui = (dias: number) => new Date(Date.now() + dias * DIA).toISOString();

function bancoChave() {
  const b = criarBanco({
    chaves_plataforma: [],
    pedidos_moradia: [
      { id: "p1", inquilino_id: INQ, status: "ativo", expira_em: daqui(10), aviso_telefone_em: null },
      { id: "p2", inquilino_id: INQ, status: "ativo", expira_em: daqui(20), aviso_telefone_em: null },
    ],
    telefone_verificacao: [],
    profiles: [{ id: INQ, email: "inq@teste.invalid", full_name: "Inquilino" }],
  });
  g.__v4Admin = b.admin;
  return b;
}
const avisoTelefone = (b: ReturnType<typeof criarBanco>) =>
  (b.banco.pedidos_moradia as Record<string, unknown>[]).map((p) => p.aviso_telefone_em ?? null);

test("V4a: e-mail entregue → grava aviso_telefone_em nos pedidos e conta 1 avisado", async () => {
  const b = bancoChave();
  g.__v4Resultado = { email: true, whatsapp: false };
  const r = await definirChaveSms(true);
  assert.equal(r.ok, true);
  assert.equal(r.avisados, 1);
  assert.equal(g.__v4Notify!.length, 1);
  assert.ok(avisoTelefone(b).every((v) => typeof v === "string"));
});

test("V4b: nenhum canal entregou → não grava aviso_telefone_em nem conta", async () => {
  const b = bancoChave();
  g.__v4Resultado = { email: false, whatsapp: false };
  const r = await definirChaveSms(true);
  assert.equal(r.ok, true);
  assert.equal(r.avisados, 0);
  assert.equal(g.__v4Notify!.length, 1, "tentou avisar");
  assert.deepEqual(avisoTelefone(b), [null, null]);
});

test("V4c: só o push entregou → conta como avisado (qualquer canal serve)", async () => {
  const b = bancoChave();
  g.__v4Resultado = { email: false, whatsapp: false, push: true };
  const r = await definirChaveSms(true);
  assert.equal(r.avisados, 1);
  assert.ok(avisoTelefone(b).every((v) => typeof v === "string"));
});

test("V4d: laboratório (\"demo\") conta como entregue; corte do e-mail (emailCortado) sem outro canal não conta", async () => {
  let b = bancoChave();
  g.__v4Resultado = { email: "demo", whatsapp: false };
  assert.equal((await definirChaveSms(true)).avisados, 1);
  assert.ok(avisoTelefone(b).every((v) => typeof v === "string"));
  b = bancoChave();
  g.__v4Resultado = { email: false, whatsapp: false, emailCortado: true };
  assert.equal((await definirChaveSms(true)).avisados, 0);
  assert.deepEqual(avisoTelefone(b), [null, null]);
});

test("V4e: o envio lança → nada gravado, nada contado, a ação não cai", async () => {
  const b = bancoChave();
  g.__v4Resultado = "lança";
  const r = await definirChaveSms(true);
  assert.equal(r.ok, true);
  assert.equal(r.avisados, 0);
  assert.deepEqual(avisoTelefone(b), [null, null]);
});

// ---------- V5, caminho vivo: avisosDeRemedicao ----------
const agora = new Date("2026-12-12T12:00:00Z");
const medicao = (id: string, imovel = IMOVEL, avisado: string | null = null) => ({
  id,
  property_id: imovel,
  papel: "dono",
  validada: true,
  avisado_remedir_em: avisado,
  medido_em: new Date(agora.getTime() - 170 * DIA).toISOString(),
  valido_ate: new Date(agora.getTime() + 10 * DIA).toISOString(),
  properties: { owner_id: DONO, title: "Casa", address: "Centro", city: "Lisboa" },
});
function bancoInternet(linhas: ReturnType<typeof medicao>[]) {
  return criarBanco({ internet_medicoes: linhas, profiles: [{ id: DONO, email: "dono@teste.invalid", full_name: "Dono" }] });
}
const marcas = (b: ReturnType<typeof criarBanco>) =>
  (b.banco.internet_medicoes as Record<string, unknown>[]).map((l) => l.avisado_remedir_em ?? null);

test("V5a: aviso entregue → mantém a marca e conta 1", async () => {
  const b = bancoInternet([medicao("m1")]);
  g.__v4Resultado = { email: true, whatsapp: false };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 1);
  assert.deepEqual(marcas(b), [agora.toISOString()]);
});

test("V5b: aviso não entregue → desfaz a marca e não conta (o cron de amanhã tenta de novo)", async () => {
  const b = bancoInternet([medicao("m1")]);
  g.__v4Resultado = { email: false, whatsapp: false };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 0);
  assert.equal(g.__v4Notify!.length, 1, "tentou avisar");
  assert.deepEqual(marcas(b), [null]);
});

test("V5c: o envio lança → desfaz a marca e não conta", async () => {
  const b = bancoInternet([medicao("m1")]);
  g.__v4Resultado = "lança";
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 0);
  assert.deepEqual(marcas(b), [null]);
});

test("V5d: falhou no 1.º do imóvel → a 2.ª medição do mesmo imóvel tenta de novo; entregue, as duas ficam marcadas", async () => {
  const b = bancoInternet([medicao("m1"), medicao("m2")]);
  const resultados: unknown[] = [{ email: false, whatsapp: false }, { email: true, whatsapp: false }];
  g.__v4Resultado = resultados[0];
  const orig = b.admin.from.bind(b.admin);
  let chamadas = 0;
  // troca o resultado do notify depois do 1.º envio
  (b.admin as { from: unknown }).from = (t: string) => {
    if (t === "profiles") g.__v4Resultado = resultados[Math.min(chamadas++, 1)];
    return orig(t);
  };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 1);
  assert.equal(g.__v4Notify!.length, 2);
  // ASSERÇÃO ALTERADA (Pista 3, mordida do #4634): era [null, agora] — a 1.ª medição ficava sem marca e o cron do dia
  // seguinte avisava o dono outra vez pelo mesmo imóvel. Entregue o aviso do imóvel, as duas ficam marcadas (o título já o dizia).
  assert.deepEqual(marcas(b), [agora.toISOString(), agora.toISOString()]);
});

test("V5e: desfaz só a SUA marca — se outra corrida remarcou entretanto, não apaga", async () => {
  const b = bancoInternet([medicao("m1")]);
  const outra = "2026-12-12T11:59:00.000Z";
  b.antesDe("profiles", "select", () => {
    (b.banco.internet_medicoes as Record<string, unknown>[])[0].avisado_remedir_em = outra;
  });
  g.__v4Resultado = { email: false, whatsapp: false };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 0);
  assert.deepEqual(marcas(b), [outra]);
});

test("V5g: duas medições do mesmo imóvel, aviso entregue → um aviso só; as duas ficam marcadas", async () => {
  const b = bancoInternet([medicao("m1"), medicao("m2")]);
  g.__v4Resultado = { email: true, whatsapp: false };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 1);
  assert.equal(g.__v4Notify!.length, 1);
  assert.deepEqual(marcas(b), [agora.toISOString(), agora.toISOString()]);
});

test("V5h: dois imóveis, o 1.º entregue e o 2.º não → só o 2.º perde a marca", async () => {
  const OUTRO = "c0000000-0000-4000-8000-000000000002";
  const b = bancoInternet([medicao("m1"), medicao("m2", OUTRO)]);
  const resultados: unknown[] = [{ email: true, whatsapp: false }, { email: false, whatsapp: false }];
  const orig = b.admin.from.bind(b.admin);
  let chamadas = 0;
  (b.admin as { from: unknown }).from = (t: string) => {
    if (t === "profiles") g.__v4Resultado = resultados[Math.min(chamadas++, 1)];
    return orig(t);
  };
  const r = await avisosDeRemedicao(b.admin as never, agora);
  assert.equal(r.avisosInternet, 1);
  assert.deepEqual(marcas(b), [agora.toISOString(), null]);
});

test("V5f: simular não envia nem marca", async () => {
  const b = bancoInternet([medicao("m1")]);
  const r = await avisosDeRemedicao(b.admin as never, agora, true);
  assert.equal(r.avisosInternet, 1);
  assert.equal(g.__v4Notify!.length, 0);
  assert.deepEqual(marcas(b), [null]);
});
