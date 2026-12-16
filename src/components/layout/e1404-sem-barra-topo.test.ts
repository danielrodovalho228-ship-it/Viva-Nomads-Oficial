/*
  E1404 (Daniel, 11/12): no CELULAR (< 768 px, onde mora a barra de baixo) a barra do topo sai em todas as cascas de utilizador
  — visitante, morador, proprietário e parceiro. No /admin ela fica (lá não há barra de baixo; o ☰ é a única navegação), e
  nas telas de fluxo também (sem barra de baixo, o topo é o caminho de volta). O que vivia nela muda de casa:
    • Entrar/Conta → 6.ª aba da barra de baixo ("Entrar" sem sessão; "Conta" com o selo de contagem dos avisos, o do sino);
    • com 6 abas, os nomes curtos "Chat" e "Interesse" (os títulos das telas seguem "Mensagens" e "Interessados");
    • o menu do avatar → a tela Conta (troca de modo, Parceiro, Ajuda, Painel admin), e o selo também na linha Notificações;
    • a faixa da Busca e as abas da ficha do imóvel encostam no topo (top 0 no celular).
  E1461 (Daniel, 12/12 — "no site retornar aquele menu que estava antes"): a barra do TOPO volta ao celular, como antes do
  E1404 (o logo e o menu em cima; no painel, a linha com o sino e a foto). A barra de baixo fica como o E1404 a deixou
  (6 abas, Chat, Entrar/Conta). As travas abaixo que afirmavam a ausência do topo no celular passam a afirmar a presença,
  com a mesma força, por esta decisão citada.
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
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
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

// Trava alterada (E1461, Daniel 12/12): antes, /sticky top-0 z-40 max-md:hidden / (o topo público sumia abaixo de 768 px).
test("E1461: o topo público aparece em todas as larguras, o celular incluído", () => {
  const nav = ler("./navbar.tsx");
  assert.match(nav, /<header className=\{cn\("sticky top-0 z-40 border-b bg-white transition-shadow"/);
  assert.doesNotMatch(nav, /max-md:hidden/);
});

// Asserção alterada (E1427, menu único — Daniel 11/12): o E1404 tirava o topo do painel no celular e punha a Conta na 6.ª
// aba da barra de baixo; o E1461 (12/12) repôs esse topo no celular. O menu único troca-o pela faixa curta (sino · nome ·
// foto · ≡) em TODAS as telas com sessão e tira a aba Conta: a barra fica só com os botões de trabalho. A Conta mora no ≡
// (lib/menu-unico/menu-unico.ts). O topo da equipe (topo-celular) fica só no /admin. O E1467 (12/12, painéis) repunha o
// topo-celular com sino e foto no celular: a faixa cumpre o mesmo (sino com contador e foto em todas as telas com sessão).
test("E1427: o painel tem a faixa do menu único fora do /admin (o topo da equipe fica só no /admin)", () => {
  const casca = ler("./dashboard-shell.tsx");
  assert.match(casca, /\{menuUnico \?\? <AppHeader /);
  assert.match(casca, /\{!papelTopo && \(\s*<div className="web-only flex h-16[^"]*" data-testid="topo-celular">/);
  assert.doesNotMatch(casca, /semTopoNoCelular/);
});

// Asserção alterada (E1461, Daniel 12/12 — mais recente que o E1427): sem sessão, a barra do site no celular fica como
// estava, "com Chat e Entrar" (as abas do papel + Entrar, nomes curtos). Com sessão, o E1427: só os botões de trabalho,
// sem aba Conta. No app, as abas do papel (sem Entrar).
test("E1427 + E1461: com sessão a barra é só de trabalho (sem Conta); sem sessão, no site, segue com Chat e Entrar", () => {
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12): a lista e a aba acesa passaram de mobile-tab-bar.tsx para o hook
  // partilhado com a faixa do computador (use-barra-do-papel.ts); a regra é a mesma, lida nos dois ficheiros.
  const barra = ler("./mobile-tab-bar.tsx") + ler("./use-barra-do-papel.ts");
  assert.doesNotMatch(barra, /abaDaConta|useAvisos/);
  assert.match(barra, /const tabsWeb = user \? tabs : abasDaBarraWeb\(papel, \{ comContrato: contrato \}, false\);/);
  assert.match(barra, /rotulo: rotuloDaAba\(tab, lista\.length\)/);
  assert.match(barra, /barra\(papel, tabsWeb, cn\("web-only"/);
  assert.match(barra, /barra\(papel, tabs, "vn-tabbar hidden"/);
  // Com sessão (logado=true) a função juntaria a Conta — a barra nunca a chama com sessão.
  assert.doesNotMatch(barra, /abasDaBarraWeb\([^)]*, (true|!!user)\)/);
});

test("a tela Conta: os atalhos do avatar e o selo na linha Notificações", () => {
  const conta = ler("../account/conta-menu.tsx");
  assert.match(conta, /atalhosDaConta\(/);
  assert.match(conta, /data-testid="conta-notificacoes-contagem"/);
});

// Trava alterada (E1461, Daniel 12/12): antes, a faixa da Busca e as barras presas encostavam no topo no celular
// (sticky top-0 md:top-18; --topo-fixo: 0rem abaixo de 768 px). Com o topo público de volta, prendem-se logo abaixo dele.
// Asserção alterada (E1427): com sessão a faixa do menu único fica em cima (44 px) e os filtros prendem-se debaixo dela.
test("E1461 + E1427: Busca e ficha do imóvel — as faixas presas ficam abaixo do topo (sem sessão) ou da faixa (com sessão)", () => {
  const busca = ler("../../app/(public)/buscar/search-client.tsx");
  assert.match(busca, /className=\{cn\("sticky top-18 z-30 bg-white lg:static \[html\[data-faixa\]_&\]:top-11 border-b lg:border-b-0", [^)]*\)\}\s*data-testid="busca-topo-fixo"/);
  const css = ler("../../app/globals.css");
  assert.match(css, /:root \{\s*--topo-fixo: 4\.5rem;\s*\}/);
  assert.doesNotMatch(css, /--topo-fixo: 0rem/);
  assert.match(css, /html\[data-faixa\] \{\s*--topo-fixo: 2\.75rem;/);
});

// Trava alterada (E1461, Daniel 12/12): antes, no celular a busca era a primeira coisa do herói (order-first).
test("E1461: Início — a busca vem depois do título em todas as larguras (como antes do E1404)", () => {
  const home = ler("../../app/(public)/page.tsx");
  assert.match(home, /<div className="mt-8 w-full max-w-xl">\s*<BuscaPrincipal \/>/);
  assert.doesNotMatch(home, /order-first mb-6/);
});
