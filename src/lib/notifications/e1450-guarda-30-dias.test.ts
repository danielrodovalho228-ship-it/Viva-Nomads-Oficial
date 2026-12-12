/*
  E1450 — a guarda do coordenador: NUNCA avisar o mesmo morador sobre o mesmo anúncio duas vezes dentro de 30 dias, nos
  DOIS canais (pedido compatível, evento pedido_imovel_novo, e busca salva, evento saved_search_match). Provada nos dois
  sentidos: avisou há 10 dias não avisa; avisou há 31 dias avisa. Harness e1450-guarda-harness/ (só as bordas trocadas;
  a fila falsa grava pela chave real e a tabela falsa recusa a chave repetida como o índice único do banco).
   G1 a regra pura (avisadoHaPouco): 10 dias barra, 31 avisa, o dia 30 ainda barra, na fila barra, descartado sem envio
      não conta, data ilegível barra (fecha a porta);
   G2 enfileirarAvisoDoAnuncio: 1.ª vez entra sem ciclo; 10 dias não entra; 31 dias entra com o ciclo do dia (a chave
      antiga já existe); os dois canais barram-se um ao outro; leitura que falha não avisa; outra pessoa ou outro
      anúncio não barram; o segundo aviso do mesmo dia não entra;
   G3 o canal das buscas salvas (avisarBuscasDoImovel real): 10 dias não avisa nem regista o par; 31 dias avisa de novo
      (o par antigo já existe); duas buscas da mesma pessoa dão UM cartão;
   G4 o cron das buscas (enviarResumosAlertaBusca real) respeita a guarda.
  O canal dos pedidos (avisarPedidosDoImovel real) prova-se em src/lib/data/e1415-aviso-pedido-servidor.test.ts (S7/S8).
  Roda: node --test src/lib/notifications/e1450-guarda-30-dias.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1450-guarda-harness/loader.mjs", import.meta.url);
// Os módulos da guarda são novos: sem eles (o código de antes), G1/G2 falham e G3/G4 correm contra o aviso de antes.
const pura = (await import("./aviso-do-anuncio.ts").catch(() => null)) as typeof import("./aviso-do-anuncio.ts") | null;
const servidor = (await import("./aviso-do-anuncio-servidor.ts").catch(() => null)) as typeof import("./aviso-do-anuncio-servidor.ts") | null;
const sem = () => assert.fail("a guarda dos 30 dias não existe");
const avisadoHaPouco = pura?.avisadoHaPouco ?? sem;
const cicloDoAviso = pura?.cicloDoAviso ?? sem;
const DIAS_SEM_REPETIR_AVISO = pura?.DIAS_SEM_REPETIR_AVISO;
const enfileirarAvisoDoAnuncio = servidor?.enfileirarAvisoDoAnuncio ?? sem;
const { avisarBuscasDoImovel, enviarResumosAlertaBusca } = await import("../data/alerta-busca-servidor.ts");

type Linha = Record<string, unknown>;
const g = globalThis as unknown as { __e1450Admin?: unknown; __e1450Imovel?: unknown; __e1450Despachos?: string[] };

const MORADOR = "a0000000-0000-4000-8000-000000000001";
const OUTRO = "a0000000-0000-4000-8000-000000000002";
const DONO = "b0000000-0000-4000-8000-000000000001";
const IMOVEL = "c0000000-0000-4000-8000-000000000001";
const OUTRO_IMOVEL = "c0000000-0000-4000-8000-000000000002";
const BUSCA = "d0000000-0000-4000-8000-000000000001";
const BUSCA2 = "d0000000-0000-4000-8000-000000000002";
const DIA = 86_400_000;

const AGORA = new Date("2026-12-12T15:00:00Z");
const ha = (dias: number, base = AGORA) => new Date(base.getTime() - dias * DIA).toISOString();

let tabelas: Record<string, Linha[]>;
let falharLeituraDaFila: boolean;

/** Linha de emails_proativos como a fila real a grava (chave sem ciclo). */
function aviso(evento: string, enviadoEm: string | null, extra: Linha = {}): Linha {
  return { usuario_id: MORADOR, evento, ref_id: IMOVEL, chave: `proativo:${evento}:${MORADOR}:${IMOVEL}`, criado_em: enviadoEm ?? ha(0), enviado_em: enviadoEm, descartado_em: null, ...extra };
}

function falsoAdmin() {
  const consulta = (tabela: string) => {
    let rows = [...(tabelas[tabela] ?? [])];
    let modo: "ler" | "atualizar" = "ler";
    let valores: Linha = {};
    let colunas: string[] | null = null;
    const projetar = (r: Linha) => (colunas ? Object.fromEntries(colunas.map((c) => [c, r[c]])) : r);
    const q: Record<string, unknown> = {
      select: (c?: string) => ((colunas = c && c !== "*" ? c.split(",").map((x) => x.trim()) : null), q),
      eq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q),
      in: (c: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[c]))), q),
      is: (c: string, v: unknown) => ((rows = rows.filter((r) => (r[c] ?? null) === v)), q),
      order: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: rows[0] ? projetar(rows[0]) : null, error: null }),
      update: (v: Linha) => ((modo = "atualizar"), (valores = v), q),
      insert: async (v: Linha) => {
        const lista = (tabelas[tabela] ??= []);
        // Os índices únicos do banco: a chave da fila (0262) e o par busca×imóvel (0137).
        if (tabela === "emails_proativos" && lista.some((r) => r.chave === v.chave)) return { error: { code: "23505" } };
        if (tabela === "alertas_busca_envios" && lista.some((r) => r.busca_id === v.busca_id && r.imovel_id === v.imovel_id)) return { error: { code: "23505" } };
        lista.push({ criado_em: new Date().toISOString(), enviado_em: null, descartado_em: null, ...v });
        return { error: null };
      },
      then: (ok: (x: unknown) => unknown) => {
        if (falharLeituraDaFila && tabela === "emails_proativos" && modo === "ler") return ok({ data: null, error: { code: "XX000", message: "falha de leitura" } });
        if (modo === "atualizar") for (const r of rows) Object.assign(r, valores);
        return ok({ data: rows.map(projetar), error: null });
      },
    };
    return q;
  };
  return { from: consulta };
}

const fila = () => tabelas.emails_proativos ?? [];

beforeEach(() => {
  tabelas = { emails_proativos: [], alertas_busca_envios: [], buscas_salvas: [] };
  falharLeituraDaFila = false;
  g.__e1450Admin = falsoAdmin();
  g.__e1450Despachos = [];
  g.__e1450Imovel = {
    id: IMOVEL, status: "active", ownerId: DONO, city: "Uberlândia", neighborhood: "Centro", monthlyPrice: 3000, condoFee: 0,
    propertyType: "Apartamento", bedrooms: 1, bathrooms: 1, maxGuests: 2, minPeriodDays: 30, amenities: [],
  };
});

// ── G1 a regra pura ──────────────────────────────────────────────────────────

test("G1 avisadoHaPouco: 10 dias barra, 31 avisa, o dia 30 ainda barra", () => {
  assert.equal(DIAS_SEM_REPETIR_AVISO, 30);
  const enviado = (dias: number) => ({ criado_em: ha(dias), enviado_em: ha(dias), descartado_em: null });
  assert.equal(avisadoHaPouco([enviado(10)], AGORA), true, "avisou há 10 dias: não avisa");
  assert.equal(avisadoHaPouco([enviado(31)], AGORA), false, "avisou há 31 dias: avisa");
  assert.equal(avisadoHaPouco([enviado(30)], AGORA), true, "há 30 dias ainda é dentro de 30 dias");
  assert.equal(avisadoHaPouco([], AGORA), false, "nunca avisou: avisa");
  assert.equal(avisadoHaPouco([enviado(31), enviado(10)], AGORA), true, "basta um recente");
});

test("G1b na fila barra; descartado sem envio não conta; data ilegível barra", () => {
  assert.equal(avisadoHaPouco([{ criado_em: ha(40), enviado_em: null, descartado_em: null }], AGORA), true, "na fila: vai sair, não se repete");
  assert.equal(avisadoHaPouco([{ criado_em: ha(2), enviado_em: null, descartado_em: ha(1) }], AGORA), false, "descartado sem envio: ninguém foi avisado");
  assert.equal(avisadoHaPouco([{ criado_em: ha(2), enviado_em: "não é data", descartado_em: null }], AGORA), true, "ilegível: fecha a porta");
  assert.equal(cicloDoAviso(AGORA), "2026-12-12");
});

// ── G2 enfileirarAvisoDoAnuncio ──────────────────────────────────────────────

const pedido = (usuarioId = MORADOR, imovelId = IMOVEL) => ({ usuarioId, evento: "pedido_imovel_novo" as const, imovelId, extra: { pedido_id: "p1" } });
const busca = (usuarioId = MORADOR) => ({ usuarioId, evento: "saved_search_match" as const, imovelId: IMOVEL, extra: { busca_id: BUSCA } });
const admin = () => g.__e1450Admin as never;

test("G2 primeira vez: entra na fila com a chave sem ciclo", async () => {
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), true);
  assert.equal(fila().length, 1);
  assert.equal(fila()[0].chave, `proativo:pedido_imovel_novo:${MORADOR}:${IMOVEL}`);
});

test("G2 pedido: avisou há 10 dias → não avisa; avisou há 31 dias → avisa (com o ciclo do dia)", async () => {
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(10))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), false);
  assert.equal(fila().length, 1, "nada novo na fila");

  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(31))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), true);
  assert.equal(fila().length, 2);
  assert.equal(fila()[1].chave, `proativo:pedido_imovel_novo:${MORADOR}:${IMOVEL}:2026-12-12`);
  assert.equal(fila()[1].enviado_em, null);
});

test("G2 busca: avisou há 10 dias → não avisa; avisou há 31 dias → avisa", async () => {
  tabelas.emails_proativos = [aviso("saved_search_match", ha(10))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), busca(), AGORA), false);
  assert.equal(fila().length, 1);

  tabelas.emails_proativos = [aviso("saved_search_match", ha(31))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), busca(), AGORA), true);
  assert.equal(fila().length, 2);
});

test("G2 os dois canais barram-se um ao outro (o mesmo morador, o mesmo anúncio)", async () => {
  tabelas.emails_proativos = [aviso("saved_search_match", ha(10))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), false, "avisado pela busca há 10 dias: o pedido não avisa");
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(10))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), busca(), AGORA), false, "avisado pelo pedido há 10 dias: a busca não avisa");
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", null)];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), busca(), AGORA), false, "o do pedido ainda na fila: a busca não junta outro");
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(31))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), busca(), AGORA), true, "há 31 dias: avisa");
});

test("G2 outra pessoa, outro anúncio ou outro evento (do dono) não barram", async () => {
  tabelas.emails_proativos = [
    aviso("pedido_imovel_novo", ha(10), { usuario_id: OUTRO, chave: "x1" }),
    aviso("pedido_imovel_novo", ha(10), { ref_id: OUTRO_IMOVEL, chave: "x2" }),
    aviso("pedido_compativel", ha(10), { chave: "x3" }),
  ];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), true);
});

test("G2 leitura da fila que falha: não avisa (fecha a porta)", async () => {
  falharLeituraDaFila = true;
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), false);
  assert.equal(fila().length, 0);
});

test("G2 o segundo aviso do mesmo dia não entra (o primeiro está na fila)", async () => {
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(31))];
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), true);
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), busca(), AGORA), false);
  assert.equal(await enfileirarAvisoDoAnuncio(admin(), pedido(), AGORA), false);
  assert.equal(fila().length, 2);
});

// ── G3 o canal das buscas salvas ─────────────────────────────────────────────

const buscaSalva = (id: string, usuario_id = MORADOR): Linha => ({ id, usuario_id, parametros: "local=Uberlândia", alerta_ativo: true });

test("G3 controlo: primeira vez, a busca salva avisa (par registado, uma linha na fila, despacho)", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA)];
  const r = await avisarBuscasDoImovel(IMOVEL);
  assert.equal(r.combinam, 1, "o anúncio combina com a busca");
  assert.equal(fila().length, 1);
  assert.equal(fila()[0].evento, "saved_search_match");
  assert.equal(tabelas.alertas_busca_envios.length, 1);
  assert.deepEqual(g.__e1450Despachos, [MORADOR]);
});

test("G3 avisado pelo PEDIDO há 10 dias: a busca salva não avisa nem regista o par", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA)];
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(10, new Date()))];
  await avisarBuscasDoImovel(IMOVEL);
  assert.equal(fila().length, 1, "nada novo na fila");
  assert.equal(tabelas.alertas_busca_envios.length, 0, "sem par: o cron não o manda depois");
  assert.deepEqual(g.__e1450Despachos, []);
});

test("G3 avisado pela BUSCA há 31 dias (o par antigo existe): avisa de novo", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA)];
  tabelas.emails_proativos = [aviso("saved_search_match", ha(31, new Date()))];
  tabelas.alertas_busca_envios = [{ busca_id: BUSCA, imovel_id: IMOVEL, criado_em: ha(31, new Date()), enviado_em: ha(31, new Date()) }];
  await avisarBuscasDoImovel(IMOVEL);
  assert.equal(fila().length, 2, "uma linha nova na fila");
  assert.match(String(fila()[1].chave), /^proativo:saved_search_match:.+:\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(g.__e1450Despachos, [MORADOR]);
});

test("G3 avisado pela BUSCA há 10 dias (o par existe): não avisa", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA)];
  tabelas.emails_proativos = [aviso("saved_search_match", ha(10, new Date()))];
  tabelas.alertas_busca_envios = [{ busca_id: BUSCA, imovel_id: IMOVEL, criado_em: ha(10, new Date()), enviado_em: ha(10, new Date()) }];
  await avisarBuscasDoImovel(IMOVEL);
  assert.equal(fila().length, 1);
  assert.deepEqual(g.__e1450Despachos, []);
});

test("G3 duas buscas da mesma pessoa que acham o anúncio: UM cartão, os dois pares registados", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA), buscaSalva(BUSCA2)];
  await avisarBuscasDoImovel(IMOVEL);
  assert.equal(fila().length, 1);
  assert.equal(tabelas.alertas_busca_envios.length, 2);
  assert.deepEqual(g.__e1450Despachos, [MORADOR]);
});

// ── G4 o cron das buscas ─────────────────────────────────────────────────────

test("G4 o cron não põe na fila o par pendente de quem foi avisado há 10 dias pelo pedido", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA)];
  tabelas.alertas_busca_envios = [{ busca_id: BUSCA, imovel_id: IMOVEL, criado_em: ha(1, new Date()), enviado_em: null }];
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", ha(10, new Date()))];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 1, "nada novo na fila");
});

test("G4 controlo: sem aviso recente, o cron põe o par pendente na fila", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA)];
  tabelas.alertas_busca_envios = [{ busca_id: BUSCA, imovel_id: IMOVEL, criado_em: ha(1, new Date()), enviado_em: null }];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 1);
  assert.equal(fila()[0].evento, "saved_search_match");
});

test("G5 (Pista 3) o cron com par pendente e aviso da busca há 40 dias (a chave antiga existe): o aviso entra com o ciclo do dia", async () => {
  // Ex.: o par de uma segunda busca da mesma pessoa ficou pendente (a fila falhou na hora). A chave sem ciclo já é do
  // aviso de há 40 dias: sem o ciclo, a inserção batia no índice único e o aviso perdia-se em silêncio, todos os dias.
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [{ busca_id: BUSCA2, imovel_id: IMOVEL, criado_em: ha(1, new Date()), enviado_em: null }];
  tabelas.emails_proativos = [aviso("saved_search_match", ha(40, new Date()))];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 2, "uma linha nova na fila");
  assert.match(String(fila()[1].chave), /^proativo:saved_search_match:.+:\d{4}-\d{2}-\d{2}$/);
  assert.equal(fila()[1].enviado_em, null);
});

test("G5b (Pista 3) o cron, no mesmo caso mas com o aviso de há 10 dias: não entra nada", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [{ busca_id: BUSCA2, imovel_id: IMOVEL, criado_em: ha(1, new Date()), enviado_em: null }];
  tabelas.emails_proativos = [aviso("saved_search_match", ha(10, new Date()))];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 1);
});

// ── G6 (V1) o par cujo aviso foi descartado fecha-se ─────────────────────────
// A varredura da Code 2 (V1): o aviso da busca descartado na fila (pessoa com os avisos desligados, ou o anúncio já
// indisponível) deixava o par pendente; o cron do dia seguinte enfileirava um aviso novo com o ciclo do dia, que se
// descartava outra vez — uma linha nova por dia, para sempre, por cada par preso. Agora o par fecha-se como o descarte do
// alerta desligado (enviado_em; cortado_em é só do interruptor, E1316).

const par = (criadoEm: string) => ({ busca_id: BUSCA2, imovel_id: IMOVEL, criado_em: criadoEm, enviado_em: null, cortado_em: null });
const descartado = (criadoEm: string, extra: Linha = {}) => aviso("saved_search_match", null, { criado_em: criadoEm, descartado_em: criadoEm, motivo_descarte: "indisponivel", ...extra });

test("G6 (V1) o cron com o aviso do par descartado: fecha o par e não enfileira nada", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [par(ha(3, new Date()))];
  tabelas.emails_proativos = [descartado(ha(2, new Date()))];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 1, "nenhuma linha nova na fila");
  const p = tabelas.alertas_busca_envios[0];
  assert.ok(p.enviado_em, "o par fecha-se (não volta ao cron)");
  assert.equal(p.cortado_em, null, "cortado_em é só do interruptor (E1316)");
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 1, "no dia seguinte também não");
});

test("G6b (V1) descarte de ANTES do par não é deste par: o aviso entra (com o ciclo do dia) e o par fica pendente", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [par(ha(1, new Date()))];
  tabelas.emails_proativos = [descartado(ha(5, new Date()))];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 2, "uma linha nova na fila");
  assert.equal(tabelas.alertas_busca_envios[0].enviado_em, null);
});

test("G6c (V1) depois do descarte há um aviso na fila: o par não se fecha e nada entra", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [par(ha(3, new Date()))];
  tabelas.emails_proativos = [descartado(ha(2, new Date())), aviso("saved_search_match", null, { chave: "proativo:x:ciclo", criado_em: ha(1, new Date()) })];
  await enviarResumosAlertaBusca();
  assert.equal(fila().length, 2);
  assert.equal(tabelas.alertas_busca_envios[0].enviado_em, null, "o aviso na fila vai sair e marca o par");
});

test("G6d (V1) leitura da fila que falha: o par não se fecha", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [par(ha(3, new Date()))];
  tabelas.emails_proativos = [descartado(ha(2, new Date()))];
  falharLeituraDaFila = true;
  await enviarResumosAlertaBusca();
  assert.equal(tabelas.alertas_busca_envios[0].enviado_em, null);
});

test("G6e (V1) o descarte de outro canal (pedido compatível) não fecha o par da busca", async () => {
  tabelas.buscas_salvas = [buscaSalva(BUSCA2)];
  tabelas.alertas_busca_envios = [par(ha(3, new Date()))];
  tabelas.emails_proativos = [aviso("pedido_imovel_novo", null, { criado_em: ha(2, new Date()), descartado_em: ha(2, new Date()) })];
  await enviarResumosAlertaBusca();
  assert.equal(tabelas.alertas_busca_envios[0].enviado_em, null);
});

test("G6f (V1) a regra pura avisoDescartadoDesde", () => {
  const f = pura?.avisoDescartadoDesde ?? sem;
  const l = (criado: string, enviado: string | null, descartado: string | null) => ({ criado_em: criado, enviado_em: enviado, descartado_em: descartado });
  assert.equal(f([l(ha(2), null, ha(2))], ha(3)), true, "descartado depois do par");
  assert.equal(f([l(ha(3), null, ha(3))], ha(3)), true, "no mesmo instante do par conta");
  assert.equal(f([l(ha(4), null, ha(4))], ha(3)), false, "descarte de antes do par");
  assert.equal(f([], ha(3)), false, "nada na fila");
  assert.equal(f([l(ha(2), null, ha(2)), l(ha(1), ha(1), null)], ha(3)), false, "um enviado depois");
  assert.equal(f([l(ha(2), null, ha(2)), l(ha(1), null, null)], ha(3)), false, "um na fila depois");
  assert.equal(f([l(ha(2), null, ha(2))], "não é data"), false, "data do par ilegível");
  assert.equal(f([l("não é data", null, ha(2))], ha(3)), false, "data da linha ilegível não conta");
  assert.equal(f([l(ha(2), null, ha(2))], null), false);
  assert.equal(f([l(ha(2), ha(2), ha(1))], ha(3)), false, "enviado conta como enviado, mesmo com descarte depois");
});
