/*
  CC-4 (Pista 4, remordida de 15/12 no #4806, comentário 7740019278; ordem do Gerente): a 390, o título da faixa de cima
  (mu-titulo, tituloDaTelaApp) das telas da Conta é o nome do destino — o rótulo de src/lib/conta/secoes.ts, o mesmo do
  título da tela e do item do menu único — e não um nome escrito à mão em nav-mobile.ts. Configurações lê o nome da sua
  folha do menu. CC-4b decidido (coordenador, 16/12): Dados diz "Dados", como as outras secções. CC-4c: uma sub-tela
  (SUBTELAS_CONTA) diz o nome dela, não o da secção mãe.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { ALIAS_SECAO, SECOES_CONTA, itemDaSecao, subtelaDaRota } from "./secoes.ts";
import { menuUnico, type ContaDoMenu } from "../menu-unico/menu-unico.ts";
import { TITULO_CONFIGURACOES } from "../menu-unico/configuracoes.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ABAS_MORADOR, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";

test("CC-4: a faixa de cada secção da Conta diz o rótulo de secoes.ts (com e sem as abas do papel)", () => {
  // Asserção alterada (CC-4b, seguimento da casca, coordenador 16/12): antes a secção Dados ficava de fora (pendente);
  // agora entra como todas — a trava cobre mais, com a mesma igualdade exata.
  for (const s of SECOES_CONTA) {
    for (const abas of [undefined, ABAS_MORADOR, ABAS_PROPRIETARIO]) {
      assert.equal(tituloDaTelaApp(s.href, abas), s.rotulo, `${s.href}`);
      assert.equal(tituloDaTelaApp(`${s.href}/`, abas), s.rotulo, `${s.href}/`);
    }
  }
  // Os nomes escritos à mão que a Pista 4 mediu saem.
  assert.equal(tituloDaTelaApp("/dashboard/conta/seguranca"), "Segurança e verificações");
  assert.equal(tituloDaTelaApp("/dashboard/conta/ajuda"), "Ajuda");
  assert.equal(tituloDaTelaApp("/dashboard/conta/privacidade"), "Privacidade");
  assert.equal(tituloDaTelaApp("/dashboard/conta/pagamentos"), "Pagamentos");
  assert.equal(tituloDaTelaApp("/dashboard/conta/papeis"), "Como você usa a Viva");
});

test("CC-4: os endereços antigos (apelidos) dão o nome da tela que abrem", () => {
  // Asserção alterada (CC-4c, seguimento da casca, coordenador 16/12): antes, todo apelido dava o nome da secção dele,
  // e /conta/excluir dizia "Privacidade". O excluir é uma sub-tela (abre "Sair da Viva"): diz o nome dela, lido de
  // SUBTELAS_CONTA. Os outros apelidos (plano) seguem com o nome da secção que abrem. A mesma igualdade exata.
  for (const [apelido, secao] of Object.entries(ALIAS_SECAO)) {
    const subtela = subtelaDaRota(`/dashboard/conta/${apelido}`);
    assert.equal(tituloDaTelaApp(`/dashboard/conta/${apelido}`), subtela ? subtela.rotulo : itemDaSecao(secao).rotulo, apelido);
  }
  assert.equal(tituloDaTelaApp("/dashboard/conta/excluir"), "Sair da Viva");
});

test("CC-4: cada folha do grupo Conta do menu único dá o seu nome na faixa (Configurações incluída)", () => {
  const conta: ContaDoMenu = { morador: true, proprietario: true, avaliador: true, equipe: false, estadiaAtiva: true, imoveisAtivos: 1, indicacoes: true };
  const grupo = menuUnico(conta).itens.find((i) => i.id === "conta")!;
  assert.ok(grupo.filhos && grupo.filhos.length >= 5);
  for (const f of grupo.filhos!) assert.equal(tituloDaTelaApp(f.href), f.rotulo, f.href);
  assert.equal(tituloDaTelaApp("/dashboard/configuracoes"), TITULO_CONFIGURACOES);
  assert.equal(TITULO_CONFIGURACOES, "Configurações");
});

test("CC-4: os nomes vêm das fontes (sem cópias à mão em nav-mobile.ts, no menu e na tela das Configurações)", () => {
  const nav = fonteSemComentarios(readFileSync("src/lib/nav-mobile.ts", "utf8"));
  for (const nome of ["Senha e segurança", "Ajuda e contato"]) assert.ok(!nav.includes(`"${nome}"`), nome);
  assert.match(nav, /secaoDaRota\(/);
  assert.match(nav, /TITULO_CONFIGURACOES/);
  const menu = fonteSemComentarios(readFileSync("src/lib/menu-unico/menu-unico.ts", "utf8"));
  assert.match(menu, /\{ id: "configuracoes", rotulo: TITULO_CONFIGURACOES, href: D\.configuracoes \}/);
  const tela = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/configuracoes/page.tsx", "utf8"));
  assert.match(tela, /titulo=\{TITULO_CONFIGURACOES\}/);
  assert.match(tela, /metadata = \{ title: TITULO_CONFIGURACOES,/);
});

test("CC-4b: decidido — a faixa de Dados diz \"Dados\", o nome de secoes.ts", () => {
  // Asserção alterada (CC-4b, coordenador 16/12): antes, pendente de decisão, a faixa ficava "Conta". Agora o nome da
  // fonte, com a mesma igualdade exata, e mais nenhuma secção pendente.
  assert.equal(tituloDaTelaApp("/dashboard/conta/dados"), itemDaSecao("dados").rotulo);
  assert.equal(itemDaSecao("dados").rotulo, "Dados");
  assert.doesNotMatch(fonteSemComentarios(readFileSync("src/lib/nav-mobile.ts", "utf8")), /PENDENTES_CC4B/);
});
