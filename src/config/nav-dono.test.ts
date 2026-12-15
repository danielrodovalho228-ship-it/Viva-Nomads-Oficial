/* Roda: node --test src/config/nav-dono.test.ts — PROP-1 (substitui o NAV-A2): navegação do dono no computador. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ABAS_DONO, CONTA_DONO, GANHOS_DISPONIVEL, ROTAS_SO_MORADOR, abaAtivaDono, subabaAtivaDono } from "./nav-dono.ts";
import { folhas, menuDoPainel } from "./menu-painel.ts";

const rota = (href: string) => `src/app/(dashboard)${href}/page.tsx`;

test("abas do topo (snapshot): Início · Anúncios · Interessados · Contratos · Mensagens", () => {
  assert.deepEqual(
    ABAS_DONO.map((a) => [a.rotulo, a.href]),
    // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
    // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
    [["Início", "/dashboard"], ["Anúncios", "/dashboard/imoveis"], ["Interessados", "/dashboard/leads"], ["Contratos", "/dashboard/contratos"], ["Mensagens", "/dashboard/mensagens"]],
  );
  assert.deepEqual(ABAS_DONO.find((a) => a.id === "interessados")!.subabas!.map((s) => s.rotulo), ["Interessados", "Orçamentos", "Fechamento", "Pedidos na cidade", "Visitas"]);
  // ASSERÇÃO ALTERADA (Pista 4, ronda 7: a tela 7 do mockup chama-se "Recibos e documentos", e a subaba diz o nome da tela — E1421).
  assert.deepEqual(ABAS_DONO.find((a) => a.id === "contratos")!.subabas!.map((s) => s.rotulo), ["Contratos", "Ganhos", "Caução", "Recibos e documentos"]);
  assert.equal(GANHOS_DISPONIVEL, true, "E176: Contratos ganha a subaba Ganhos");
});

test("menu Conta ▾ (snapshot), com Modo morador e Sair como ações; MENUS-5: Ferramentas saíram da Conta", () => {
  assert.deepEqual(CONTA_DONO.map((i) => i.rotulo), ["Minha conta", "Modo morador", "Ajuda", "Sair"]);
  assert.deepEqual(CONTA_DONO.filter((i) => i.acao).map((i) => i.acao), ["modo-morador", "sair"]);
});

test("toda aba, subaba e item da Conta aponta para uma tela que existe (rotas antigas seguem abrindo)", () => {
  const hrefs = [...ABAS_DONO.flatMap((a) => [a.href, ...(a.subabas ?? []).map((s) => s.href.split("?")[0])]), ...CONTA_DONO.filter((i) => !i.acao).map((i) => i.href)];
  for (const h of hrefs) {
    const conta = h.startsWith("/dashboard/conta/") ? "src/app/(dashboard)/dashboard/conta/[secao]/page.tsx" : h === "/ajuda" ? "src/app/(public)/ajuda/page.tsx" : rota(h);
    assert.ok(existsSync(conta), `${h} → ${conta}`);
  }
});

test("aba ativa certa nas subrotas", () => {
  const casos: Array<[string, string | null, string | null]> = [
    ["/dashboard", "inicio", null],
    ["/dashboard/imoveis/123/editar", "anuncios", null],
    ["/dashboard/leads", "interessados", "interessados"],
    ["/dashboard/orcamentos", "interessados", "propostas"],
    ["/dashboard/propostas", "interessados", "propostas"],
    ["/dashboard/fechamento/abc", "interessados", "fechamento"],
    ["/dashboard/pedidos-cidade", "interessados", "pedidos-cidade"],
    ["/dashboard/contratos/xyz", "contratos", "contratos"],
    ["/dashboard/garantias", "contratos", "caucao"],
    ["/dashboard/recibos", "contratos", "recibos"],
    ["/dashboard/mensagens", "mensagens", null],
    ["/dashboard/conta/perfil", null, null],
  ];
  for (const [p, aba, sub] of casos) {
    assert.equal(abaAtivaDono(p)?.id ?? null, aba, p);
    assert.equal(subabaAtivaDono(p)?.id ?? null, sub, p);
  }
});

test("nenhum item de morador no modo dono; no modo morador eles continuam", () => {
  const ctx = { temImovel: true, admin: false, estadiaAtiva: true };
  const dono = folhas(menuDoPainel({ ...ctx, modo: "owner" })).map((i) => i.href ?? "");
  for (const r of ROTAS_SO_MORADOR) assert.ok(!dono.includes(r), `modo dono não mostra ${r}`);
  const morador = folhas(menuDoPainel({ ...ctx, modo: "tenant" })).map((i) => i.href ?? "");
  for (const r of ROTAS_SO_MORADOR) assert.ok(morador.includes(r), `modo morador mostra ${r}`);
  for (const a of ABAS_DONO) assert.ok(!ROTAS_SO_MORADOR.includes(a.href));
});

test("'Conferência de entrada' saiu do menu", () => {
  const todos = folhas(menuDoPainel({ temImovel: true, admin: true, estadiaAtiva: true })).map((i) => i.rotulo);
  assert.ok(!todos.includes("Conferência de entrada"));
});

test("MENUS-5: fora do /admin, todo papel navega sem barra lateral; a barra lateral só na equipe", () => {
  const s = readFileSync("src/components/layout/dashboard-shell.tsx", "utf8");
  // E1371: o papel do topo sai de contaDaCasca (no /admin, null — a trava e1371-parceiro-na-conta.test.ts executa a rotina).
  assert.match(s, /const \{ papelTopo, itensConta \} = contaDaCasca\(/);
  assert.match(s, /\{!papelTopo && <aside [^>]*data-testid="barra-lateral">/);
  // Asserção alterada (E1427, menu único): o topo de abas do computador (TopoPainel) e o avatar que abria a Conta
  // (MenuConta compacto) saíram. Fora do /admin, a faixa do menu único (sino · nome · foto · ≡) em todas as larguras, e o ≡
  // abre o mesmo painel pela direita com tudo o que a conta tem.
  assert.match(s, /<MenuUnicoDaCasca\b/);
  assert.doesNotMatch(s, /<TopoPainel\b|<MenuConta\b/);
  assert.match(s, /<SubabasPainel papel=\{papelTopo\}/);
  assert.match(s, /modo: mode === "owner" \? "owner" : "tenant"/);
  // Celular: a barra de baixo (da mesma fonte), só com os botões de trabalho.
  assert.match(s, /<MobileTabBar [^>]*comContrato=\{comContrato\}/);
});
