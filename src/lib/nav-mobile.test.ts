/*
  Barra inferior por papel (Prompt 41, item 2): morador, proprietário e parceiro aprovado com 5 abas cada; admin sem
  barra (fica fora do app). Cada aba aponta para uma rota que já existe.
  Roda: node --test src/lib/nav-mobile.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { PAGINAS_BARRA_ADMIN } from "../config/menu-admin.ts";
import {
  ABAS_POR_PAPEL,
  ROTULO_GANHOS_DONO,
  abasDoPapel,
  ehAbaRaizApp,
  papelDaBarra,
  tituloDaTelaApp,
  voltaParaAdmin,
  type PapelBarra,
} from "./nav-mobile.ts";

// MENUS-5: as mesmas abas do topo do computador (config/abas-painel.ts); "Perfil" saiu (a Conta abre no avatar).
const ROTULOS: Record<PapelBarra, string[]> = {
  morador: ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"],
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  proprietario: ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"],
  parceiro: ["Início", "Pedidos", "Agenda", "Ganhos", "Mensagens"],
};

test("barra por papel: no máximo 5 itens, na ordem do MENUS-5; morador sempre com a Estadia (E176 D1)", () => {
  assert.deepEqual(abasDoPapel("morador", { comContrato: false }).map((a) => a.label), ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"]);
  for (const abas of Object.values(ABAS_POR_PAPEL)) assert.ok(!abas.some((a) => a.label === "Perfil"));
  for (const papel of Object.keys(ROTULOS) as PapelBarra[]) {
    const abas = ABAS_POR_PAPEL[papel];
    assert.equal(abas.length, 5, papel);
    assert.deepEqual(abas.map((a) => a.label), ROTULOS[papel], papel);
    assert.ok(!abas.some((a) => a.href.startsWith("/admin")), papel);
  }
});

test("cada aba aponta para uma rota que JÁ existe (nenhuma tela nova)", () => {
  const raiz = new URL("../app/", import.meta.url);
  const pagina = (rota: string) =>
    rota === "/buscar"
      ? existsSync(new URL("(public)/buscar/page.tsx", raiz))
      : existsSync(new URL(`(dashboard)${rota}/page.tsx`, raiz));
  for (const abas of Object.values(ABAS_POR_PAPEL)) for (const a of abas) assert.ok(pagina(a.href.split("#")[0]), a.href);
  // As âncoras do parceiro existem no painel /dashboard/parceiro.
  const pedidos = readFileSync(new URL("../components/parceiros/pedidos-do-parceiro.tsx", import.meta.url), "utf8");
  const painel = readFileSync(new URL("../app/(dashboard)/dashboard/parceiro/painel-parceiro.tsx", import.meta.url), "utf8");
  assert.match(pedidos, /<Panel id="pedidos"/);
  assert.match(pedidos, /<Panel id="ganhos"/);
  assert.match(pedidos, /<Panel id="agenda"/);
  // E340: a agenda das janelas (aba Atendimento) não repete o id da seção #agenda.
  assert.doesNotMatch(painel, /<Panel id="agenda"/);
});

test("MENUS-5: Ganhos saiu da barra de baixo do dono (vira subaba de Contratos)", () => {
  assert.equal(ROTULO_GANHOS_DONO, "pago direto na sua conta");
  assert.ok(!ABAS_POR_PAPEL.proprietario.some((a) => a.label === "Ganhos"));
});

test("papel da barra: admin sem barra só nas telas /admin; parceiro só aprovado; senão o modo", () => {
  assert.equal(papelDaBarra({ admin: true, modo: "owner", parceiroAprovado: true, preferenciaParceiro: true }), null);
  assert.equal(papelDaBarra({ admin: true, modo: "owner", parceiroAprovado: false, pathname: "/admin" }), null);
  assert.equal(papelDaBarra({ admin: true, modo: "owner", parceiroAprovado: false, pathname: "/admin/documentos" }), null);
  // D-V: o admin no painel (como proprietário ou morador) tem a barra do modo ativo.
  assert.equal(papelDaBarra({ admin: true, modo: "owner", parceiroAprovado: false, pathname: "/dashboard" }), "proprietario");
  assert.equal(papelDaBarra({ admin: true, modo: "tenant", parceiroAprovado: false, pathname: "/dashboard/locacoes" }), "morador");
  assert.deepEqual(abasDoPapel(null), []);
  assert.equal(papelDaBarra({ admin: false, modo: "tenant", parceiroAprovado: false }), "morador");
  assert.equal(papelDaBarra({ admin: false, modo: "owner", parceiroAprovado: false }), "proprietario");
  // Pedido de parceria em análise (não aprovado): nunca a barra do parceiro, nem com a preferência ligada.
  assert.equal(papelDaBarra({ admin: false, modo: "tenant", parceiroAprovado: false, preferenciaParceiro: true, pathname: "/dashboard/parceiro" }), "morador");
  // PAPEL-B: parceiro escolhido como papel ativo (selo ou Conta, gravado no perfil) vale fora da área de parceiro;
  // numa área de dono ou de morador, a área da página vence (e a troca é gravada).
  assert.equal(papelDaBarra({ admin: false, modo: "owner", parceiroAprovado: true, preferenciaParceiro: true }), "parceiro");
  assert.equal(papelDaBarra({ admin: false, modo: "owner", parceiroAprovado: true, preferenciaParceiro: true, pathname: "/dashboard/imoveis" }), "proprietario");
  assert.equal(papelDaBarra({ admin: false, modo: "tenant", parceiroAprovado: true, pathname: "/dashboard/parceiro/pedidos" }), "parceiro");
  assert.equal(papelDaBarra({ admin: false, modo: "owner", parceiroAprovado: true, pathname: "/dashboard/parceiro" }), "parceiro");
  assert.equal(papelDaBarra({ admin: false, modo: "owner", parceiroAprovado: true, pathname: "/dashboard/imoveis" }), "proprietario");
});

test("títulos e aba raiz da Equipe no cabeçalho do app", () => {
  assert.equal(tituloDaTelaApp("/admin/agentes"), "Equipe");
  assert.equal(tituloDaTelaApp("/admin/documentos"), "Documentos");
  assert.equal(tituloDaTelaApp("/admin/atendimento/3"), "Atendimento");
  assert.equal(tituloDaTelaApp("/admin"), "Admin");
  assert.equal(ehAbaRaizApp("/admin"), true);
  assert.equal(ehAbaRaizApp("/admin/agentes"), false);
  assert.equal(ehAbaRaizApp("/dashboard/locacoes"), true);
  assert.equal(ehAbaRaizApp("/dashboard/parceiro"), true);
});

test("Voltar nas telas /admin/* leva ao painel /admin; o painel e o resto não", () => {
  assert.equal(voltaParaAdmin("/admin/socios"), true);
  assert.equal(voltaParaAdmin("/admin/agentes"), true);
  assert.equal(voltaParaAdmin("/admin"), false);
  assert.equal(voltaParaAdmin("/dashboard/conta"), false);
  const f = readFileSync(new URL("../components/app/app-header.tsx", import.meta.url), "utf8");
  assert.match(f, /voltaParaAdmin\(pathname\) \? router\.push\("\/admin"\)/);
});

test("Voltar do app tem alvo de toque de 44 px e a spec t14 repete o toque até hidratar", () => {
  const f = readFileSync(new URL("../components/app/app-header.tsx", import.meta.url), "utf8");
  assert.match(f, /aria-label="Voltar"[\s\S]*h-11 w-11/);
  assert.doesNotMatch(f, /h-10 w-10/);
  const spec = readFileSync(new URL("../../tests/e2e/specs/t14-app-mode.spec.ts", import.meta.url), "utf8");
  assert.match(spec, /getByRole\("button", \{ name: "Voltar" \}\)\.click\(\);\s*await expect\(page\)\.toHaveURL\(\/\\\/admin\\\/\?\$\/, \{ timeout: 5_000 \}\)/);
});

test("painel /admin lista todos os itens do menu do admin como atalhos", () => {
  // ADMIN-1: a barra do admin mora em config/menu-admin.ts (itens ainda desligados, como o Sistema, ficam fora).
  const atalhos = readFileSync(new URL("../app/(dashboard)/admin/atalhos-admin.tsx", import.meta.url), "utf8");
  const menu = PAGINAS_BARRA_ADMIN.map((i) => i.href!);
  assert.ok(menu.length >= 10);
  // A âncora de "Equipe e aprovações" é parte da tela Agentes: o atalho é o da tela.
  for (const h of new Set(menu.filter((x) => x !== "/admin").map((x) => x.split("#")[0]))) assert.ok(atalhos.includes(`href="${h}"`) || atalhos.includes(`href: "${h}"`), h);
  assert.match(atalhos, /min-h-11/);
});

test("a barra decide o papel pela regra única (admin sem barra) e desenha a barra do menu único", () => {
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12): a lista e a aba acesa passaram de mobile-tab-bar.tsx para o hook
  // partilhado com a faixa do computador (use-barra-do-papel.ts); a regra é a mesma, lida nos dois ficheiros.
  const f = readFileSync(new URL("../components/layout/mobile-tab-bar.tsx", import.meta.url), "utf8") + readFileSync(new URL("../components/layout/use-barra-do-papel.ts", import.meta.url), "utf8");
  // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): a regra única passou a ser a da CONTA
  // (papelDasAbasDaConta, em abas-painel.ts), sem o modo. Antes: papelDaBarra({ admin: user?.role === "admin", modo, … }).
  assert.match(f, /papelDasAbasDaConta\(\{ admin: user\?\.role === "admin"/);
  assert.match(f, /if \(!papel \|\| tabs\.length === 0\) return null;/);
  // Asserção alterada (E1427, menu único): a barra é a das capturas aprovadas (BarraMenuUnico): a borda de cima a separa
  // da página, como no mockup — sem a sombra flutuante — e as colunas são iguais (grid auto-cols-fr). Antes: shadow-flutuante
  // e repeat(${lista.length}, minmax(0, 1fr)).
  assert.match(f, /<BarraMenuUnico/);
  const pecas = readFileSync(new URL("../components/menu-unico/pecas.tsx", import.meta.url), "utf8");
  assert.match(pecas, /grid auto-cols-fr grid-flow-col border-t border-line bg-white/);
});

test("Central no app: botão Ativar notificações e atalhos visíveis só no app", () => {
  const f = readFileSync(new URL("../app/(dashboard)/admin/agentes/central-client.tsx", import.meta.url), "utf8");
  assert.match(f, /data-testid="atalhos-app"/);
  assert.match(f, /<AtivarNotificacoes/);
  assert.match(f, /href="\/admin\/documentos"/);
  assert.match(f, /href="\/admin\/atendimento"/);
});
