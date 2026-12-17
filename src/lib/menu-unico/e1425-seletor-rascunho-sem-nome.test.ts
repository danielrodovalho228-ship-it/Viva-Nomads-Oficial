/*
  E1425 (ordem do Gerente, 14/12/2026): no seletor de "Editar anúncio" apareciam rascunhos sem nome e sem foto. Em
  produção (leitura de 14/12) nenhum rascunho tem título vazio: 22 rascunhos de 11 donos têm o título AUTOMÁTICO
  "Rascunho de anúncio", que o assistente grava ao guardar um rascunho sem título (lib/data/actions.ts), e o seletor
  mostrava-o tal qual: linhas iguais, impossíveis de distinguir. Cura: o rascunho sem título de verdade (vazio ou o
  automático) lê-se "Rascunho sem título, criado em dd/mm/aaaa" (o dia do cadastro, em Brasília); o apoio continua a
  dizer o passo que falta. Sem a data, só "Rascunho sem título" (nunca uma data inventada).
  Decisões do Gerente (14/12/2026): "criado em", não "começado em"; e a mesma regra em todo o lado onde o rascunho
  aparece — o seletor, o cartão de Meus imóveis, o Início do dono, a entrada "Anunciar" e o e-mail do rascunho parado.
  Uma só regra (nomeDoRascunho, lib/anuncio/cartao-rascunho), ligada a cada um.
  Roda: node --test src/lib/menu-unico/e1425-seletor-rascunho-sem-nome.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { linhasDaEscolha, type CasaDoDono } from "./escolher-casa.ts";
import { TITULO_AUTOMATICO_DO_RASCUNHO, nomeDoRascunho, tituloNaLista } from "../anuncio/cartao-rascunho.ts";
import { linhaOutrosRascunhos } from "../lembretes/regras.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const fonte = (p: string) => fonteSemComentarios(ler(p));

const rascunho = (c: Partial<CasaDoDono> & Pick<CasaDoDono, "id">): CasaDoDono => ({
  title: TITULO_AUTOMATICO_DO_RASCUNHO,
  status: "draft",
  mensal: null,
  foto: null,
  falta: "falta o passo das fotos",
  continuar: `/dashboard/imoveis/novo?draft=${c.id}&etapa=3`,
  ...c,
});

test("o título automático do assistente é o que a regra reconhece", () => {
  assert.equal(TITULO_AUTOMATICO_DO_RASCUNHO, "Rascunho de anúncio");
  const acoes = fonte("src/lib/data/actions.ts");
  assert.match(acoes, /\|\|\s*TITULO_AUTOMATICO_DO_RASCUNHO\)\.slice\(0, 200\)/, "o rascunho guardado usa a mesma constante");
  assert.match(acoes, /\|\|\s*TITULO_AUTOMATICO_DO_RASCUNHO,/, "o rascunho lido usa a mesma constante");
});

test("nomeDoRascunho: 'Rascunho sem título, criado em dd/mm/aaaa' (decisão do Gerente: 'criado em')", () => {
  assert.equal(nomeDoRascunho(TITULO_AUTOMATICO_DO_RASCUNHO, "2026-12-10T14:00:00Z"), "Rascunho sem título, criado em 10/12/2026");
  assert.equal(nomeDoRascunho("  ", "2026-12-11T02:30:00Z"), "Rascunho sem título, criado em 10/12/2026", "vazio conta; o dia é o de Brasília");
  assert.equal(nomeDoRascunho(null, "2026-12-10T14:00:00Z"), "Rascunho sem título, criado em 10/12/2026");
  assert.equal(nomeDoRascunho("  Casa em Santa Mônica ", "2026-12-10T14:00:00Z"), "Casa em Santa Mônica", "título do dono fica");
});

test("nomeDoRascunho sem a data do cadastro: só 'Rascunho sem título' (nunca data inventada)", () => {
  for (const criado of [undefined, null, "", "lixo", "2026-13-45"]) assert.equal(nomeDoRascunho(TITULO_AUTOMATICO_DO_RASCUNHO, criado), "Rascunho sem título", String(criado));
});

test("tituloNaLista: a regra vale só para o rascunho; o anúncio no ar ou pausado mostra o título gravado", () => {
  assert.equal(tituloNaLista({ title: TITULO_AUTOMATICO_DO_RASCUNHO, status: "draft", createdAt: "2026-12-10T14:00:00Z" }), "Rascunho sem título, criado em 10/12/2026");
  assert.equal(tituloNaLista({ title: TITULO_AUTOMATICO_DO_RASCUNHO, status: "active", createdAt: "2026-12-10T14:00:00Z" }), TITULO_AUTOMATICO_DO_RASCUNHO);
  assert.equal(tituloNaLista({ title: "", status: "paused", createdAt: "2026-12-10T14:00:00Z" }), "Rascunho sem título", "fora do rascunho, o vazio é o de sempre");
});

test("seletor: o rótulo do rascunho sem título é o da regra; o apoio diz o passo", () => {
  const [l] = linhasDaEscolha([rascunho({ id: "a", criado: "2026-12-10T14:00:00Z" })]);
  assert.equal(l.rotulo, "Rascunho sem título, criado em 10/12/2026");
  assert.equal(l.apoio, "Rascunho · falta o passo das fotos");
});

test("seletor: dois rascunhos sem título de dias diferentes deixam de ser iguais", () => {
  const ls = linhasDaEscolha([
    rascunho({ id: "d", neighborhood: "Centro", criado: "2026-12-01T15:00:00Z", falta: "falta o passo do preço" }),
    rascunho({ id: "e", neighborhood: "Tibery", criado: "2026-12-12T15:00:00Z" }),
  ]);
  assert.equal(ls.length, 2, "bairros diferentes: não são cópias (E383)");
  assert.notEqual(ls[0].rotulo, ls[1].rotulo);
});

test("seletor: rascunho com título do dono e anúncio no ar não mudam", () => {
  const [r, a] = linhasDaEscolha([
    rascunho({ id: "f", title: "Casa em Santa Mônica", criado: "2026-12-10T14:00:00Z" }),
    { ...rascunho({ id: "g", criado: "2026-12-10T14:00:00Z" }), status: "active", mensal: 3000 },
  ]);
  assert.equal(r.rotulo, "Casa em Santa Mônica");
  assert.equal(a.rotulo, TITULO_AUTOMATICO_DO_RASCUNHO);
});

test("e-mail do rascunho parado: os outros rascunhos sem nome também não dizem 'Rascunho de anúncio'", () => {
  assert.equal(linhaOutrosRascunhos(["Studio Centro", ""]), "Você também tem 2 rascunhos parados: Studio Centro; Rascunho sem título.");
});

test("cada sítio onde o rascunho aparece usa a mesma regra (fonte)", () => {
  assert.match(fonte("src/app/(dashboard)/dashboard/imoveis/editar/page.tsx"), /criado:\s*p\.createdAt\s*\?\?\s*null/, "seletor: a página passa a data");
  assert.match(fonte("src/lib/menu-unico/escolher-casa.ts"), /nomeDoRascunho\(c\.title,\s*c\.criado\)/, "seletor: a regra");
  const meus = fonte("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.equal((meus.match(/tituloNaLista\(p\)/g) ?? []).length, 3, "Meus imóveis: o título, o link e o alt da foto");
  assert.doesNotMatch(meus, /tituloDoCartao\(p\.title\)/, "Meus imóveis: nenhum título cru");
  const acoes = fonte("src/lib/data/actions.ts");
  const ultimo = acoes.slice(acoes.indexOf("export async function getLatestDraft"), acoes.indexOf("export async function getLatestDraft") + 2500);
  assert.match(ultimo, /\.select\("id, title, created_at"\)/, "getLatestDraft lê a data");
  assert.match(ultimo, /criadoEm:\s*\(data\.created_at as string \| null\) \?\? null/, "getLatestDraft devolve a data");
  const inicio = fonte("src/app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(inicio, /titulo:\s*nomeDoRascunho\(draft\.title,\s*draft\.criadoEm\)/, "Início: a decisão do documento");
  assert.match(inicio, /nome:\s*draft \? nomeDoRascunho\(draft\.title,\s*draft\.criadoEm\) : null/, "Início: o bloco 'Continue seu anúncio'");
  // Asserção alterada (SM-4): a entrada da tela 14 está estacionada em components/anuncio/entrada-anunciar-estacionada.tsx.
  assert.match(fonte("src/components/anuncio/entrada-anunciar-estacionada.tsx"), /titulo:\s*nomeDoRascunho\(r\.title,\s*r\.criadoEm\)/, "Anunciar");
  const cron = fonte("src/app/api/cron/automacoes/route.ts");
  assert.match(cron, /titulo:\s*nomeDoRascunho\(p\.title as string \| null,\s*p\.created_at as string\)/, "e-mail: assunto, texto e a lista dos outros");
});
