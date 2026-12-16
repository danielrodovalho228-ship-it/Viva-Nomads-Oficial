/*
  CC-4 (Pista 4, remordida de 15/12 no #4806, comentário 7740019278; ordem do Gerente): a 390, o título da faixa de cima
  (mu-titulo, tituloDaTelaApp) das telas da Conta é o nome do destino — o rótulo de src/lib/conta/secoes.ts, o mesmo do
  título da tela e do item do menu único — e não um nome escrito à mão em nav-mobile.ts. Configurações lê o nome da sua
  folha do menu. CC-4b ("Dados" ou "Meus dados") NÃO está decidido: a tela /dashboard/conta/dados fica fora desta trava
  e com o título de antes, até à decisão do Gerente.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { ALIAS_SECAO, SECOES_CONTA, itemDaSecao } from "./secoes.ts";
import { menuUnico, type ContaDoMenu } from "../menu-unico/menu-unico.ts";
import { TITULO_CONFIGURACOES } from "../menu-unico/configuracoes.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ABAS_MORADOR, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";

/** CC-4b: pendente de decisão do Gerente (o mockup perfil-04 diz "Meus dados"; secoes.ts diz "Dados"). */
const PENDENTES_CC4B = ["dados"] as const;

test("CC-4: a faixa de cada secção da Conta diz o rótulo de secoes.ts (com e sem as abas do papel)", () => {
  for (const s of SECOES_CONTA) {
    if ((PENDENTES_CC4B as readonly string[]).includes(s.id)) continue;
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
  for (const [apelido, secao] of Object.entries(ALIAS_SECAO)) {
    if ((PENDENTES_CC4B as readonly string[]).includes(secao)) continue;
    assert.equal(tituloDaTelaApp(`/dashboard/conta/${apelido}`), itemDaSecao(secao).rotulo, apelido);
  }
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

test("CC-4b: pendente de decisão — a tela de Meus dados fica fora da trava, sem nome novo inventado", () => {
  assert.deepEqual([...PENDENTES_CC4B], ["dados"]);
  assert.equal(tituloDaTelaApp("/dashboard/conta/dados"), "Conta", "o título de antes, até à decisão do Gerente");
});
