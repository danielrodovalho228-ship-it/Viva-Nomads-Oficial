/* Roda: node --test src/config/abas-painel.test.ts — MENUS-5 + MORADOR-NAV: fonte única das abas por papel. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ABAS_MORADOR, ABAS_PROPRIETARIO, abaAtivaPainel, abasDoPapelPainel, itensDaConta, subabaAtivaPainel, type PapelAbas } from "./abas-painel.ts";
import { abasDoPapel } from "../lib/nav-mobile.ts";
import { ROTAS_SO_MORADOR } from "./nav-dono.ts";

const PAPEIS: PapelAbas[] = ["morador", "proprietario", "parceiro"];
const existe = (href: string) => {
  const rota = href.split("#")[0];
  if (rota === "/buscar") return existsSync("src/app/(public)/buscar/page.tsx");
  if (rota === "/ajuda") return existsSync("src/app/(public)/ajuda/page.tsx");
  if (rota.startsWith("/dashboard/conta/")) return existsSync("src/app/(dashboard)/dashboard/conta/[secao]/page.tsx");
  if (rota === "/admin") return existsSync("src/app/(dashboard)/admin/page.tsx");
  return existsSync(`src/app/(dashboard)${rota}/page.tsx`);
};

test("no máximo 5 destinos por papel, com e sem contrato", () => {
  for (const papel of PAPEIS) for (const comContrato of [true, false]) assert.ok(abasDoPapelPainel(papel, { comContrato }).length <= 5, papel);
  assert.deepEqual(abasDoPapelPainel("morador", { comContrato: true }).map((a) => a.rotulo), ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"]);
  // E176 (D1): a Estadia aparece sempre, mesmo sem estadia ativa (a tela mostra o estado vazio).
  assert.deepEqual(abasDoPapelPainel("morador", { comContrato: false }).map((a) => a.rotulo), ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"]);
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  assert.deepEqual(abasDoPapelPainel("proprietario").map((a) => a.rotulo), ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"]);
});

test("fonte única: rótulos e hrefs do topo (computador) e da barra de baixo (celular) são idênticos", () => {
  for (const papel of PAPEIS) {
    for (const comContrato of [true, false]) {
      const topo = abasDoPapelPainel(papel, { comContrato }).map((a) => [a.rotulo, a.href]);
      const barra = abasDoPapel(papel, { comContrato }).map((a) => [a.label, a.href]);
      assert.deepEqual(barra, topo, papel);
    }
  }
});

test("nenhum item de morador no modo dono, e nenhum do dono no modo morador", () => {
  const dono = ABAS_PROPRIETARIO.flatMap((a) => [a.href, ...(a.subabas ?? []).map((s) => s.href)]);
  for (const h of dono) assert.ok(!ROTAS_SO_MORADOR.includes(h), h);
  const morador = ABAS_MORADOR.flatMap((a) => [a.href, ...(a.subabas ?? []).map((s) => s.href)]);
  for (const h of ["/dashboard/imoveis", "/dashboard/leads", "/dashboard/orcamentos", "/dashboard/fechamento", "/dashboard/garantias", "/dashboard/recibos", "/dashboard/pedidos-cidade"]) {
    assert.ok(!morador.includes(h), h);
  }
});

test("a aba certa acende nas subrotas", () => {
  const m = abasDoPapelPainel("morador", { comContrato: true });
  assert.equal(abaAtivaPainel(m, "/dashboard/favoritos")?.rotulo, "Buscar");
  assert.equal(abaAtivaPainel(m, "/dashboard/buscas")?.rotulo, "Buscar");
  assert.equal(abaAtivaPainel(m, "/dashboard/candidaturas")?.rotulo, "Pedidos");
  assert.equal(abaAtivaPainel(m, "/dashboard/propostas/123")?.rotulo, "Pedidos");
  assert.equal(abaAtivaPainel(m, "/dashboard/solicitacoes")?.rotulo, "Estadia");
  assert.equal(abaAtivaPainel(m, "/dashboard/estadia/abc")?.rotulo, "Estadia");
  assert.equal(subabaAtivaPainel(m, "/dashboard/contratos/abc")?.rotulo, "Contrato");
  assert.equal(abaAtivaPainel(m, "/dashboard")?.rotulo, "Início");
  const d = abasDoPapelPainel("proprietario");
  assert.equal(abaAtivaPainel(d, "/dashboard/garantias")?.rotulo, "Contratos");
  assert.equal(abaAtivaPainel(d, "/dashboard/recibos")?.rotulo, "Contratos");
  assert.equal(abaAtivaPainel(d, "/dashboard/fechamento")?.rotulo, "Interessados");
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
  // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  assert.equal(abaAtivaPainel(d, "/dashboard/imoveis/xyz/editar")?.rotulo, "Anúncios");
  assert.equal(abaAtivaPainel(d, "/dashboard/conta"), null);
});

test("toda aba, subaba e item da Conta aponta para uma tela que existe (rotas antigas seguem abrindo)", () => {
  for (const papel of PAPEIS) {
    for (const a of abasDoPapelPainel(papel, { comContrato: true })) {
      assert.ok(existe(a.href), a.href);
      // E211: a subaba "Visitas" do dono abre a lista com ?de=dono (a tela é a mesma rota).
      for (const s of a.subabas ?? []) assert.ok(existe(s.href.split("?")[0]), s.href);
    }
    for (const i of itensDaConta(papel, { temImovel: true, admin: true }).filter((i) => !i.acao)) assert.ok(existe(i.href), i.href);
  }
});

test("Conta (avatar): Ferramentas fora; troca de modo e Sair como ações; morador puro sem nada do dono (E167)", () => {
  const dono = itensDaConta("proprietario", { temImovel: true, admin: false }).map((i) => i.rotulo);
  assert.ok(!dono.includes("Ferramentas"));
  assert.ok(dono.includes("Modo morador"));
  assert.ok(itensDaConta("morador", { temImovel: true, admin: false }).some((i) => i.acao === "modo-proprietario"));
  const puro = itensDaConta("morador", { temImovel: false, admin: false });
  assert.ok(!puro.some((i) => /anunciar|ferramentas|propriet/i.test(`${i.id} ${i.rotulo}`)), puro.map((i) => i.rotulo).join(", "));
  for (const papel of PAPEIS) assert.equal(itensDaConta(papel, { temImovel: false, admin: false }).at(-1)?.acao, "sair");
  // E176 (D2): 4 itens só — Minha conta · Modo <outro papel> · Ajuda · Sair (o admin chega ao /admin pela própria barra).
  assert.deepEqual(itensDaConta("proprietario", { temImovel: true, admin: false }).map((i) => i.rotulo), ["Minha conta", "Modo morador", "Ajuda", "Sair"]);
  assert.deepEqual(itensDaConta("morador", { temImovel: true, admin: false }).map((i) => i.rotulo), ["Minha conta", "Modo proprietário", "Ajuda", "Sair"]);
  // Conta da equipe: o "Painel admin" é a única porta do painel para o /admin (não aparece para morador nem dono).
  assert.ok(itensDaConta("morador", { temImovel: false, admin: true }).some((i) => i.href === "/admin"));
  assert.equal(itensDaConta("morador", { temImovel: false }).filter((i) => i.acao === "sair").length, 1);
});

test("E185 + E312: 'Ajuda' tem um destino só e 'Sair' aparece UMA vez no total — o do menu da Conta, em toda tela", async () => {
  const { readFileSync } = await import("node:fs");
  for (const papel of PAPEIS) {
    const itens = itensDaConta(papel, { temImovel: true });
    assert.equal(itens.find((i) => i.id === "ajuda")?.href, "/dashboard/conta/ajuda", papel);
    for (const rota of ["/dashboard", "/dashboard/conta", "/dashboard/conta/ajuda", "/dashboard/conta/ajuda?pessoa=1"]) {
      assert.equal(itensDaConta(papel, { temImovel: true, pathname: rota }).filter((i) => i.id === "sair").length, 1, `${papel} em ${rota}`);
    }
  }
  // A tela de Ajuda não repete o botão (dono e morador usam a mesma tela).
  const tela = readFileSync(new URL("../components/account/tela-ajuda.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(tela, /ajuda-sair|Sair da conta|useSair/);
});

test("E185 (resíduo 31/10) revisto pelo E464: o sino fica também nas telas da Conta; o menu lateral segue com Notificações", async () => {
  const { readFileSync } = await import("node:fs");
  const topo = readFileSync(new URL("../components/layout/topo-dono.tsx", import.meta.url), "utf8");
  assert.match(topo, /<Sino px=\{px\} notificacoes=\{p\.notificacoes\} \/>/);
  assert.doesNotMatch(topo, /secaoDaRota\(p\.pathname\) === null && <Sino/);
  assert.match(topo, /<header className="web-only hidden border-b border-line bg-white lg:block/, "o topo só existe do lg para cima");
  const casca = readFileSync(new URL("../components/account/casca-conta.tsx", import.meta.url), "utf8");
  // Asserção alterada (cura da casca da Conta, SEQ-1): a casca da Conta já não tem o menu lateral
  // (a navegação da Conta é o grupo Conta do menu único); a coluna antiga fica estacionada, com a mesma largura de antes.
  assert.doesNotMatch(casca, /conta-menu-lateral|hidden rounded-xl bg-white p-3 lg:sticky lg:top-0 lg:block/, "sem o menu lateral");
  const estacionada = readFileSync(new URL("../components/account/nav-lateral-conta.tsx", import.meta.url), "utf8");
  assert.match(estacionada, /hidden rounded-xl bg-white p-3 lg:sticky lg:top-0 lg:block/, "a coluna estacionada guarda a largura");
  const { secaoDaRota, SECOES_CONTA } = await import("../lib/conta/secoes.ts");
  assert.equal(secaoDaRota("/dashboard/conta/ajuda"), "ajuda");
  assert.equal(secaoDaRota("/dashboard/notificacoes"), "notificacoes");
  assert.equal(secaoDaRota("/dashboard"), null);
  assert.equal(SECOES_CONTA.filter((s) => s.href === "/dashboard/notificacoes").length, 1);
});
