/*
  Pista 3, mordida do #4614 (E1450). Os testes do PR deixavam vivos:
   - a leitura da guarda presa a UMA linha (limit 1): com um aviso antigo (há 40 dias) e um recente (há 10 dias) do
     mesmo anúncio, a guarda podia ler só o antigo e deixar sair um segundo aviso dentro dos 30 dias. A falsa fila do
     PR ignora o limit; aqui corre o banco falso da casa, que o respeita;
   - no envio diário, o alerta desligado depois (alerta_ativo false) — a guarda de antes do PR, que nenhum teste prendia:
     o par pendente vira descartado e nada entra na fila;
   - (cabeça 3e937091, V1) a leitura de avisoDaBuscaDescartado sem o filtro da pessoa ou do anúncio, ou presa a uma
     linha, e o fecho do par sem o filtro da busca ou do anúncio (fechava pares alheios).
  Corre o código REAL pelo harness do PR (./e1450-guarda-harness/loader.mjs) sobre src/lib/testes/banco-falso.ts.
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";

register("./e1450-guarda-harness/loader.mjs", import.meta.url);
const { avisoDaBuscaDescartado, podeAvisarDoAnuncio } = await import("./aviso-do-anuncio-servidor.ts");
const { enviarResumosAlertaBusca } = await import("../data/alerta-busca-servidor.ts");

const MORADOR = "a0000000-0000-4000-8000-000000000001";
const IMOVEL = "c0000000-0000-4000-8000-000000000001";
const BUSCA = "d0000000-0000-4000-8000-000000000001";
const OUTRO = "a0000000-0000-4000-8000-000000000002";
const IMOVEL_B = "c0000000-0000-4000-8000-000000000002";
const BUSCA_OUTRO = "d0000000-0000-4000-8000-000000000002";
const ha = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
const linha = (evento: string, enviado: string, ciclo = "") => ({
  id: globalThis.crypto.randomUUID(),
  usuario_id: MORADOR,
  evento,
  ref_id: IMOVEL,
  chave: `proativo:${evento}:${MORADOR}:${IMOVEL}${ciclo}`,
  criado_em: enviado,
  enviado_em: enviado,
  descartado_em: null,
});

test("P3-V1 a guarda lê todos os avisos do anúncio: um antigo (40 dias) não esconde um recente (10 dias)", async () => {
  const b = criarBanco({ emails_proativos: [linha("saved_search_match", ha(40)), linha("saved_search_match", ha(10), ":dia")] });
  assert.equal(await podeAvisarDoAnuncio(b.admin as never, MORADOR, IMOVEL), false);
  const so = criarBanco({ emails_proativos: [linha("saved_search_match", ha(40))] });
  assert.equal(await podeAvisarDoAnuncio(so.admin as never, MORADOR, IMOVEL), true, "controlo: só o antigo deixa avisar");
});

test("P3-B1 envio diário: a busca com o alerta desligado não entra na fila; o par pendente fica descartado", async () => {
  const b = criarBanco({
    buscas_salvas: [{ id: BUSCA, usuario_id: MORADOR, alerta_ativo: false }],
    alertas_busca_envios: [{ id: "p1", busca_id: BUSCA, imovel_id: IMOVEL, enviado_em: null }],
    emails_proativos: [],
  });
  (globalThis as Record<string, unknown>).__e1450Admin = b.admin;
  await enviarResumosAlertaBusca();
  assert.equal(b.banco.emails_proativos.length, 0);
  assert.ok(b.banco.alertas_busca_envios[0].enviado_em, "o par vira descartado (não volta todos os dias)");
});

const descartada = (usuario: string, ref: string, criado: string) => ({
  ...linha("saved_search_match", criado, ":dia"),
  usuario_id: usuario,
  ref_id: ref,
  chave: `proativo:saved_search_match:${usuario}:${ref}:${criado}`,
  enviado_em: null,
  descartado_em: criado,
});

test("P3-S1 avisoDaBuscaDescartado lê só a pessoa e o anúncio do par, e todas as linhas", async () => {
  const par = ha(20);
  // o descarte de OUTRA pessoa ou de OUTRO anúncio não fecha este par
  const alheio = criarBanco({ emails_proativos: [descartada(OUTRO, IMOVEL, ha(5)), descartada(MORADOR, IMOVEL_B, ha(5))] });
  assert.equal(await avisoDaBuscaDescartado(alheio.admin as never, MORADOR, IMOVEL, par), false);
  // um descarte seguido de um aviso enviado desde o par: não está descartado (ler só a primeira linha diria sim)
  const misto = criarBanco({ emails_proativos: [descartada(MORADOR, IMOVEL, ha(10)), linha("saved_search_match", ha(5), ":dia2")] });
  assert.equal(await avisoDaBuscaDescartado(misto.admin as never, MORADOR, IMOVEL, par), false);
  const so = criarBanco({ emails_proativos: [descartada(MORADOR, IMOVEL, ha(10))] });
  assert.equal(await avisoDaBuscaDescartado(so.admin as never, MORADOR, IMOVEL, par), true, "controlo: só o descarte fecha");
});

test("P3-C1 envio diário: o fecho do par descartado não toca noutros pares (mesma busca, outro anúncio; outra busca, mesmo anúncio)", async () => {
  const par = ha(20);
  const b = criarBanco({
    buscas_salvas: [
      { id: BUSCA, usuario_id: MORADOR, alerta_ativo: true },
      { id: BUSCA_OUTRO, usuario_id: OUTRO, alerta_ativo: true },
    ],
    alertas_busca_envios: [
      { id: "p1", busca_id: BUSCA, imovel_id: IMOVEL, criado_em: par, enviado_em: null },
      { id: "p2", busca_id: BUSCA, imovel_id: IMOVEL_B, criado_em: par, enviado_em: null },
      { id: "p3", busca_id: BUSCA_OUTRO, imovel_id: IMOVEL, criado_em: par, enviado_em: null },
    ],
    emails_proativos: [descartada(MORADOR, IMOVEL, ha(10))],
  });
  (globalThis as Record<string, unknown>).__e1450Admin = b.admin;
  await enviarResumosAlertaBusca();
  const e = Object.fromEntries((b.banco.alertas_busca_envios as { id: string; enviado_em: string | null }[]).map((x) => [x.id, x.enviado_em]));
  assert.ok(e.p1, "o par descartado fecha-se");
  assert.equal(e.p2, null, "o outro anúncio da mesma busca segue pendente");
  assert.equal(e.p3, null, "a outra busca do mesmo anúncio segue pendente");
});
