/*
  E1425 (ordem do Gerente, 14/12/2026): no seletor de "Editar anúncio" apareciam rascunhos sem nome e sem foto. Em
  produção (leitura de 14/12) nenhum rascunho tem título vazio: 22 rascunhos de 11 donos têm o título AUTOMÁTICO
  "Rascunho de anúncio", que o assistente grava ao guardar um rascunho sem título (lib/data/actions.ts), e o seletor
  mostrava-o tal qual: linhas iguais, impossíveis de distinguir. Cura: o rascunho sem título de verdade (vazio ou o
  automático) lê-se "Rascunho sem título, começado em dd/mm/aaaa" (o dia do cadastro, em Brasília); o apoio continua a
  dizer o passo que falta. Sem a data, só "Rascunho sem título" (nunca uma data inventada).
  Roda: node --test src/lib/menu-unico/e1425-seletor-rascunho-sem-nome.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { linhasDaEscolha, type CasaDoDono } from "./escolher-casa.ts";
import { TITULO_AUTOMATICO_DO_RASCUNHO } from "../anuncio/cartao-rascunho.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

const rascunho = (c: Partial<CasaDoDono> & Pick<CasaDoDono, "id">): CasaDoDono => ({
  title: TITULO_AUTOMATICO_DO_RASCUNHO,
  status: "draft",
  mensal: null,
  foto: null,
  falta: "falta o passo das fotos",
  continuar: `/dashboard/imoveis/novo?draft=${c.id}&etapa=3`,
  ...c,
});

test("o título automático do assistente é o que o seletor reconhece", () => {
  assert.equal(TITULO_AUTOMATICO_DO_RASCUNHO, "Rascunho de anúncio");
  const acoes = fonteSemComentarios(ler("src/lib/data/actions.ts"));
  assert.match(acoes, /\|\|\s*TITULO_AUTOMATICO_DO_RASCUNHO\)\.slice\(0, 200\)/, "o rascunho guardado usa a mesma constante");
  assert.match(acoes, /\|\|\s*TITULO_AUTOMATICO_DO_RASCUNHO,/, "o rascunho criado usa a mesma constante");
});

test("rascunho com o título automático: 'Rascunho sem título, começado em dd/mm/aaaa' e o passo no apoio", () => {
  const [l] = linhasDaEscolha([rascunho({ id: "a", criado: "2026-12-10T14:00:00Z" })]);
  assert.equal(l.rotulo, "Rascunho sem título, começado em 10/12/2026");
  assert.equal(l.apoio, "Rascunho · falta o passo das fotos");
});

test("título vazio conta como sem título; a data é o dia em Brasília", () => {
  const [l] = linhasDaEscolha([rascunho({ id: "b", title: "  ", criado: "2026-12-11T02:30:00Z" })]);
  assert.equal(l.rotulo, "Rascunho sem título, começado em 10/12/2026");
});

test("sem a data do cadastro: só 'Rascunho sem título' (nunca data inventada)", () => {
  for (const criado of [undefined, null, "", "lixo", "2026-13-45"]) {
    const [l] = linhasDaEscolha([rascunho({ id: "c", criado })]);
    assert.equal(l.rotulo, "Rascunho sem título", String(criado));
  }
});

test("dois rascunhos sem título de dias diferentes deixam de ser iguais", () => {
  const ls = linhasDaEscolha([
    rascunho({ id: "d", neighborhood: "Centro", criado: "2026-12-01T15:00:00Z", falta: "falta o passo do preço" }),
    rascunho({ id: "e", neighborhood: "Tibery", criado: "2026-12-12T15:00:00Z" }),
  ]);
  assert.equal(ls.length, 2, "bairros diferentes: não são cópias (E383)");
  assert.notEqual(ls[0].rotulo, ls[1].rotulo);
});

test("rascunho com título de verdade e anúncio no ar não mudam", () => {
  const [r, a] = linhasDaEscolha([
    rascunho({ id: "f", title: "Casa em Santa Mônica", criado: "2026-12-10T14:00:00Z" }),
    { ...rascunho({ id: "g", title: TITULO_AUTOMATICO_DO_RASCUNHO, criado: "2026-12-10T14:00:00Z" }), status: "active", mensal: 3000 },
  ]);
  assert.equal(r.rotulo, "Casa em Santa Mônica");
  assert.equal(a.rotulo, TITULO_AUTOMATICO_DO_RASCUNHO, "fora do rascunho, o título é o gravado");
});

test("a página passa a data do cadastro (fonte)", () => {
  const f = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/imoveis/editar/page.tsx"));
  assert.match(f, /criado:\s*p\.createdAt\s*\?\?\s*null/);
});
