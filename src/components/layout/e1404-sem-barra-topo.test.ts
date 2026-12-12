/*
  E1404 (Daniel, 11/12): no CELULAR (< 768 px, onde mora a barra de baixo) a barra do topo sai em todas as cascas de utilizador
  — visitante, morador, proprietário e parceiro. No /admin ela fica (lá não há barra de baixo; o ☰ é a única navegação), e
  nas telas de fluxo também (sem barra de baixo, o topo é o caminho de volta). O que vivia nela muda de casa:
    • Entrar/Conta → 6.ª aba da barra de baixo ("Entrar" sem sessão; "Conta" com o selo de contagem dos avisos, o do sino);
    • com 6 abas, os nomes curtos "Chat" e "Interesse" (os títulos das telas seguem "Mensagens" e "Interessados");
    • o menu do avatar → a tela Conta (troca de modo, Parceiro, Ajuda, Painel admin), e o selo também na linha Notificações;
    • a faixa da Busca e as abas da ficha do imóvel encostam no topo (top 0 no celular).
  `npm test`.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { abaDaConta, abasDaBarraWeb, rotuloDaAba } from "../../lib/nav-mobile.ts";
import { itensDaConta } from "../../config/abas-painel.ts";
import { atalhosDaConta } from "../../lib/conta/atalhos-da-conta.ts";

const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("a aba nova: Entrar sem sessão, Conta (com o selo dos avisos) com sessão", () => {
  const entrar = abaDaConta(false);
  assert.equal(entrar.label, "Entrar");
  assert.equal(entrar.href, "/auth");
  assert.equal(entrar.badge, undefined);
  const conta = abaDaConta(true);
  assert.equal(conta.label, "Conta");
  assert.equal(conta.href, "/dashboard/conta");
  assert.equal(conta.badge, "avisos");
  // As telas da Conta (Notificações e Avaliações moram nela) acendem a aba.
  for (const r of ["/dashboard/notificacoes", "/dashboard/avaliacoes"]) assert.ok(conta.ativoEm?.includes(r), r);
});

test("a barra do site no celular tem 6 abas em todos os papéis, a última é Entrar/Conta", () => {
  for (const papel of ["morador", "proprietario", "parceiro"] as const) {
    for (const logado of [false, true]) {
      const abas = abasDaBarraWeb(papel, { comContrato: false }, logado);
      assert.equal(abas.length, 6, `${papel} ${logado}`);
      assert.equal(abas[5].label, logado ? "Conta" : "Entrar");
    }
  }
});

test("com mais de 5 abas, os nomes curtos: Chat e Interesse; com 5, os nomes de sempre", () => {
  const dono = abasDaBarraWeb("proprietario", { comContrato: false }, true);
  const rotulos = dono.map((a) => rotuloDaAba(a, dono.length));
  assert.deepEqual(rotulos, ["Início", "Anúncios", "Interesse", "Contratos", "Chat", "Conta"]);
  const morador = abasDaBarraWeb("morador", { comContrato: false }, true);
  assert.deepEqual(morador.map((a) => rotuloDaAba(a, morador.length)), ["Início", "Buscar", "Pedidos", "Chat", "Estadia", "Conta"]);
  // O nome acessível e o título da tela não mudam.
  const msg = dono.find((a) => a.href === "/dashboard/mensagens")!;
  assert.equal(rotuloDaAba(msg, 5), "Mensagens");
  assert.equal(msg.label, "Mensagens");
  assert.equal(rotuloDaAba(dono.find((a) => a.href === "/dashboard/leads")!, 5), "Interessados");
});

test("a tela Conta absorve o menu do avatar: troca de modo, Parceiro, Ajuda e Painel admin (sem repetir Minha conta e Sair)", () => {
  const dono = atalhosDaConta(itensDaConta("proprietario", { temImovel: true, parceiro: true, admin: true }));
  assert.deepEqual(dono.map((i) => i.id), ["modo-morador", "parceiro", "ajuda", "admin"]);
  const morador = atalhosDaConta(itensDaConta("morador", { temImovel: true }));
  assert.deepEqual(morador.map((i) => i.id), ["modo-proprietario", "ajuda"]);
  // Morador puro, sem equipe: só a Ajuda (nada do dono, E167; nada da equipe).
  assert.deepEqual(atalhosDaConta(itensDaConta("morador", { temImovel: false })).map((i) => i.id), ["ajuda"]);
});

test("o topo público some abaixo de 768 px (fica no tablet e no computador)", () => {
  const nav = ler("./navbar.tsx");
  assert.match(nav, /<header className=\{cn\("sticky top-0 z-40 max-md:hidden /);
});

// Asserção alterada (E1427, menu único — Daniel 11/12): o E1404 tirava o topo do painel no celular e punha a Conta na 6.ª
// aba da barra de baixo. O menu único traz de volta a faixa curta (sino · nome · foto · ≡) em TODAS as telas com sessão e
// tira a aba Conta: a barra fica só com os botões de trabalho. A Conta mora no ≡ (lib/menu-unico/menu-unico.ts).
test("E1427: o painel tem a faixa do menu único fora do /admin (o topo da equipe fica só no /admin)", () => {
  const casca = ler("./dashboard-shell.tsx");
  assert.match(casca, /\{menuUnico \?\? <AppHeader /);
  assert.match(casca, /\{!papelTopo && \(\s*<div className="web-only flex h-16[^"]*" data-testid="topo-celular">/);
  assert.doesNotMatch(casca, /semTopoNoCelular/);
});

test("E1427: a barra de baixo é só de trabalho — sem aba Entrar/Conta, a mesma no site e no app", () => {
  const barra = ler("./mobile-tab-bar.tsx");
  assert.doesNotMatch(barra, /abasDaBarraWeb|abaDaConta|useAvisos/);
  assert.match(barra, /barra\(papel, tabs, cn\("web-only"/);
  assert.match(barra, /barra\(papel, tabs, "vn-tabbar hidden"/);
});

test("a tela Conta: os atalhos do avatar e o selo na linha Notificações", () => {
  const conta = ler("../account/conta-menu.tsx");
  assert.match(conta, /atalhosDaConta\(/);
  assert.match(conta, /data-testid="conta-notificacoes-contagem"/);
});

test("Busca e ficha do imóvel: as faixas presas encostam no topo no celular sem sessão; com sessão, debaixo da faixa", () => {
  const busca = ler("../../app/(public)/buscar/search-client.tsx");
  // Asserção alterada (E1405, 11/12): a faixa ganhou a borda de baixo, que só se vê quando presa (cn + data-presa); o lugar
  // (sticky top-0 no celular, md:top-18 no tablet, lg:static) é o mesmo. Asserção alterada (E1427): com sessão a faixa do
  // menu único fica em cima (44 px) e os filtros prendem-se debaixo dela.
  assert.match(busca, /className=\{cn\("sticky top-0 z-30 bg-white md:top-18 lg:static \[html\[data-faixa\]_&\]:top-11 border-b lg:border-b-0", [^)]*\)\}\s*data-testid="busca-topo-fixo"/);
  const css = ler("../../app/globals.css");
  assert.match(css, /@media \(max-width: 767\.98px\) \{\s*:root \{\s*--topo-fixo: 0rem;/);
  assert.match(css, /html\[data-faixa\] \{\s*--topo-fixo: 2\.75rem;/);
});

test("Início: no celular a busca é a primeira coisa do herói; no computador, depois do título", () => {
  const home = ler("../../app/(public)/page.tsx");
  assert.match(home, /<div className="order-first mb-6 w-full max-w-xl md:order-none md:mb-0 md:mt-8">\s*<BuscaPrincipal \/>/);
});
