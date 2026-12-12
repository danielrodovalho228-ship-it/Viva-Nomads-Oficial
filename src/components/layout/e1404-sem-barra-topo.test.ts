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

// Trava alterada (E1461, Daniel 12/12): antes, semTopoNoCelular && "max-md:hidden" (o topo do painel sumia no celular).
test("E1461: o topo do painel (logo, sino e avatar) aparece no celular em todas as telas; só some no computador com o topo de abas", () => {
  const casca = ler("./dashboard-shell.tsx");
  assert.doesNotMatch(casca, /semTopoNoCelular/);
  assert.match(casca, /cn\("web-only flex h-16 items-center justify-between gap-2 border-b border-sage-200 bg-white px-4 sm:px-8 lg:h-12 lg:justify-end print:hidden", papelTopo && "lg:hidden"\)\} data-testid="topo-celular"/);
  const topo = casca.slice(casca.indexOf('data-testid="topo-celular"'));
  assert.match(topo.slice(0, 1500), /<Logo /);
  assert.match(casca, /<Sino px=\{`\$\{prefixoPapel\(papelTopo\)\}-celular`\} \/>/);
  assert.match(casca, /<MenuConta px=\{prefixoPapel\(papelTopo\)\}/);
});

test("a barra de baixo: aba Entrar/Conta só no site (o app tem o seu cabeçalho), nomes curtos, selo dos avisos", () => {
  const barra = ler("./mobile-tab-bar.tsx");
  assert.match(barra, /abasDaBarraWeb\(papel, \{ comContrato: contrato \}, !!user\)/);
  assert.match(barra, /rotuloDaAba\(tab, lista\.length\)/);
  assert.match(barra, /useAvisos\(\)/);
});

test("a tela Conta: os atalhos do avatar e o selo na linha Notificações", () => {
  const conta = ler("../account/conta-menu.tsx");
  assert.match(conta, /atalhosDaConta\(/);
  assert.match(conta, /data-testid="conta-notificacoes-contagem"/);
});

// Trava alterada (E1461, Daniel 12/12): antes, a faixa da Busca e as barras presas encostavam no topo no celular
// (sticky top-0 md:top-18; --topo-fixo: 0rem abaixo de 768 px). Com o topo de volta, prendem-se logo abaixo dele.
test("E1461: Busca e ficha do imóvel — as faixas presas ficam abaixo do topo também no celular", () => {
  const busca = ler("../../app/(public)/buscar/search-client.tsx");
  assert.match(busca, /className=\{cn\("sticky top-18 z-30 bg-white lg:static border-b lg:border-b-0", [^)]*\)\}\s*data-testid="busca-topo-fixo"/);
  const css = ler("../../app/globals.css");
  assert.match(css, /:root \{\s*--topo-fixo: 4\.5rem;\s*\}/);
  assert.doesNotMatch(css, /--topo-fixo: 0rem/);
});

// Trava alterada (E1461, Daniel 12/12): antes, no celular a busca era a primeira coisa do herói (order-first).
test("E1461: Início — a busca vem depois do título em todas as larguras (como antes do E1404)", () => {
  const home = ler("../../app/(public)/page.tsx");
  assert.match(home, /<div className="mt-8 w-full max-w-xl">\s*<BuscaPrincipal \/>/);
  assert.doesNotMatch(home, /order-first mb-6/);
});
