/*
  Ordem ec7988fe (item 2): Conta no modo app no padrão 3S.
  node --test (sem alias @).
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";

const menu = readFileSync(new URL("../components/account/conta-menu.tsx", import.meta.url), "utf8");
const secao = readFileSync(new URL("../app/(dashboard)/dashboard/conta/[secao]/page.tsx", import.meta.url), "utf8");

test("menu da Conta no celular: um H1 só ('Conta'), sem capa de foto (A1; Prompt 42)", () => {
  const pagina = readFileSync(new URL("../app/(dashboard)/dashboard/conta/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(menu, /<PageTitle/);
  assert.doesNotMatch(menu, /conta-cartao-usuario/);
  assert.doesNotMatch(menu, /capa=/);
  assert.match(pagina, /<div className="lg:hidden">\s*<ContaMenu \/>/);
  assert.equal((menu.match(/<h1\b/g) ?? []).length, 1);
});

test("cada item do menu tem ícone, título e descrição curta", () => {
  const itens = menu.match(/\{\s*(?:href|onClick):[^}]*\}/g) ?? [];
  // NAV-A: as oito seções (SECOES_CONTA, cada uma com descrição) e Sair; o trabalho mora na barra verde.
  // Asserção alterada (E1404, 11/12): sem a barra do topo no celular, os atalhos do avatar (troca de modo, Parceiro, Ajuda,
  // Painel admin) moram na Conta — mais dois moldes de item (o da ação e o do link), com a descrição do ATALHO (a.descricao).
  // Antes: 2 itens e /descricao: (?:"|s\.descricao)/.
  assert.equal(itens.length, 4, `esperava as seções, os atalhos (ação e link) e o Sair, achei ${itens.length}`);
  for (const it of itens) assert.match(it, /descricao: (?:"|s\.descricao|a\.descricao)/, `item sem descrição: ${it}`);
  for (const d of menu.match(/"[a-z-]+": \{ icon: \w+, descricao: "[^"]+" \}/g) ?? []) assert.match(d, /descricao: "/, d);
  // Asserção alterada (CC-4c, 16/12): secoes.ts guarda agora também as duas sub-telas de Privacidade (SUBTELAS_CONTA),
  // que não são itens do menu e não têm descrição; a regra lê só o bloco das secções (SECOES_CONTA), como antes, e prende
  // que ele não está vazio (a mesma força: toda secção com descrição).
  const fonteSecoes = readFileSync(new URL("./conta/secoes.ts", import.meta.url), "utf8");
  const blocoSecoes = fonteSecoes.slice(fonteSecoes.indexOf("export const SECOES_CONTA"), fonteSecoes.indexOf("export type SubtelaId"));
  const secoesComId = blocoSecoes.match(/\{ id: "[^}]*\}/g) ?? [];
  assert.ok(secoesComId.length >= 8, `esperava as secções da Conta, achei ${secoesComId.length}`);
  for (const d of secoesComId) assert.match(d, /descricao: "/, d);
  assert.match(menu, /\{it\.descricao &&/);
});

test("subtelas /dashboard/conta/[secao] têm o título da casca (um H1) e os endereços antigos continuam", () => {
  const casca = readFileSync(new URL("../components/account/casca-conta.tsx", import.meta.url), "utf8");
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2170, CURA-E972-casca-provisoria): o título da casca é <Titulo>, H1 na casca real e <p> só na provisória do
  // carregamento; o H1 real com data-testid="conta-h1" é provado no render (e972-casca-provisoria.render.test.ts).
  assert.match(casca, /const Titulo = provisoria \? "p" : "h1";/);
  assert.match(casca, /<Titulo [^>]*data-testid=\{tid\("conta-h1"\)\}/);
  // E69: o voltar do celular é o componente único (data-testid="conta-voltar" por padrão).
  assert.match(casca, /<VoltarCelular /);
  for (const s of ["avaliacoes", "papeis", "dados", "privacidade", "seguranca", "notificacoes", "pagamentos", "ajuda"]) {
    const propria = existsSync(new URL(`../app/(dashboard)/dashboard/conta/${s}/page.tsx`, import.meta.url));
    assert.ok(propria || new RegExp(`case "${s}"`).test(secao), s);
  }
  assert.match(secao, /ALIAS_SECAO\[bruta\]/);
  assert.match(readFileSync(new URL("./conta/secoes.ts", import.meta.url), "utf8"), /excluir: "privacidade"/);
});

test("Fechar datas: o indicador de carregamento some e a falha aparece com 'Tentar de novo'", () => {
  const cal = readFileSync(new URL("../components/property/block-calendar.tsx", import.meta.url), "utf8");
  assert.match(cal, /\.finally\(\(\) => \{[\s\S]{0,80}setCarregando\(false\)/);
  assert.match(cal, /data-testid="bloqueios-erro"/);
  assert.match(cal, /Tentar de novo/);
});
