/*
  Pista 3 (mordida do #4574, mobiliado bloqueia a publicação): o servidor por COMPORTAMENTO, não pela leitura da fonte.
  fatosDosImoveis sobre o banco falso: "Ainda não" (furnished false) num rascunho dá semMobilia, "Sim" não, e o publicado
  não ganha o item; o rascunho só barra com false (nem null nem a chave vazia); o texto do item é o combinado.
  Roda: node --test src/lib/anuncio/e-mobiliado-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { fatosDosImoveis } = await import("./prontidao-servidor.ts");
const { prontidaoAnuncio } = await import("./prontidao.ts");
const { fatosDoRascunho } = await import("./fatos-do-rascunho.ts");
const { MOTIVO_SEM_MOBILIA } = await import("./mobiliado-publicar.ts");

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const imovel = (id: string, status: string, furnished: boolean | null) => ({ id, owner_id: DONO, status, title: id, city: "Cidade", furnished });

test("P3-M1: o servidor lê furnished de cada anúncio — 'Ainda não' num rascunho ou pausado barra; 'Sim' e o publicado não", async () => {
  const banco = criarBanco({
    properties: [imovel("A", "draft", false), imovel("B", "draft", true), imovel("C", "active", false), imovel("D", "paused", false), imovel("E", "draft", null)],
  });
  const f = await fatosDosImoveis(banco.admin as never, DONO);
  assert.equal(f.get("A")?.semMobilia, true, "rascunho com 'Ainda não'");
  assert.equal(f.get("B")?.semMobilia, undefined, "rascunho com 'Sim'");
  assert.equal(f.get("C")?.semMobilia, undefined, "o publicado segue no ar");
  assert.equal(f.get("D")?.semMobilia, true, "o pausado com 'Ainda não' não reativa");
  assert.equal(f.get("E")?.semMobilia, undefined, "sem resposta (null) não barra");
  const pA = prontidaoAnuncio(f.get("A")!);
  assert.ok(pA.obrigatorios.some((i) => i.key === "mobiliado" && !i.ok));
  assert.equal(prontidaoAnuncio(f.get("B")!).obrigatorios.some((i) => i.key === "mobiliado"), false);
});

test("P3-M2: pedido de um anúncio só (o Publicar) lê o furnished DELE", async () => {
  const banco = criarBanco({ properties: [imovel("A", "draft", true), imovel("B", "draft", false)] });
  assert.equal((await fatosDosImoveis(banco.admin as never, DONO, ["B"])).get("B")?.semMobilia, true);
  assert.equal((await fatosDosImoveis(banco.admin as never, DONO, ["A"])).get("A")?.semMobilia, undefined);
});

test("P3-M3: no rascunho só false barra — null ou ausente não", () => {
  const PRONTO = { fotos: 8 } as never;
  assert.equal(fatosDoRascunho({ furnished: null }, PRONTO).semMobilia, undefined);
  assert.equal(fatosDoRascunho({ furnished: undefined }, PRONTO).semMobilia, undefined);
  assert.equal(fatosDoRascunho({ furnished: 0 }, PRONTO).semMobilia, undefined);
});

test("P3-M4: o item que a Revisão e o Publicar mostram diz o que fazer", () => {
  assert.equal(MOTIVO_SEM_MOBILIA, "Mobiliar o imóvel (a Viva Nomads só publica imóvel mobiliado; o anúncio fica em rascunho)");
});
