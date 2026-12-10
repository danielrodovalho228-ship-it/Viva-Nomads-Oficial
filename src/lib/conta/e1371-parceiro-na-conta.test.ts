/*
  E1371 — o item "Parceiro" do menu da Conta piscava nas contas de parceiro: aparecia numa página e sumia noutras. O caminho
  para o painel do parceiro tem de estar SEMPRE presente, num padrão único.

  A trava corre a rotina real da casca (contaDaCasca: papel do topo pela página + itens do menu da Conta), para uma conta de
  parceiro aprovado em todas as combinações de modo, escolha do papel, anúncio e página:
    • há exatamente UM item "Parceiro", que leva a /dashboard/parceiro;
    • ele fica sempre no mesmo lugar: logo antes de "Ajuda";
    • conta sem parceria aprovada não o vê (nem com pedido de parceria em análise).
  Roda: node --test src/lib/conta/e1371-parceiro-na-conta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contaDaCasca } from "./menu-conta-casca.ts";

const TELAS = [
  "/dashboard",
  "/dashboard/parceiro",
  "/dashboard/parceiro/avaliacao",
  "/dashboard/imoveis",
  "/dashboard/favoritos",
  "/dashboard/mensagens",
  "/dashboard/conta",
  "/dashboard/conta/perfil",
  "/dashboard/conta/ajuda",
  "/dashboard/notificacoes",
];

const combinacoes = () => {
  // Pista 3 (mutante A12): a conta da equipe também pode ter parceria aprovada — "em todo papel" inclui o admin.
  const lista: { admin: boolean; modo: "owner" | "tenant"; preferenciaParceiro: boolean; temImovel: boolean; pathname: string }[] = [];
  for (const admin of [false, true])
    for (const modo of ["owner", "tenant"] as const)
      for (const preferenciaParceiro of [true, false])
        for (const temImovel of [true, false]) for (const pathname of TELAS) lista.push({ admin, modo, preferenciaParceiro, temImovel, pathname });
  return lista;
};

test("E1371 — parceiro aprovado: o item 'Parceiro' está em todas as telas, um só, para /dashboard/parceiro, logo antes de 'Ajuda'", () => {
  for (const c of combinacoes()) {
    const { itensConta } = contaDaCasca({ parceiroAprovado: true, ...c });
    const onde = JSON.stringify(c);
    const parceiro = itensConta.filter((i) => i.rotulo === "Parceiro");
    assert.equal(parceiro.length, 1, `um item 'Parceiro' em ${onde}: ${itensConta.map((i) => i.rotulo).join(" · ")}`);
    assert.equal(parceiro[0].href, "/dashboard/parceiro", `leva ao painel do parceiro em ${onde}`);
    assert.equal(parceiro[0].acao, undefined, `é um link, não uma ação, em ${onde}`);
    const i = itensConta.findIndex((x) => x.rotulo === "Parceiro");
    assert.equal(itensConta[i + 1]?.rotulo, "Ajuda", `logo antes de 'Ajuda' em ${onde}`);
  }
});

test("E1371 — o padrão é único: numa mesma conta, o item é igual em todas as telas", () => {
  for (const modo of ["owner", "tenant"] as const)
    for (const preferenciaParceiro of [true, false])
      for (const temImovel of [true, false]) {
        const vistos = new Set(
          TELAS.map((pathname) => {
            const it = contaDaCasca({ admin: false, parceiroAprovado: true, modo, preferenciaParceiro, temImovel, pathname }).itensConta.find((x) => x.rotulo === "Parceiro");
            return JSON.stringify(it);
          })
        );
        assert.equal(vistos.size, 1, `modo ${modo}, escolhido ${preferenciaParceiro}, imóvel ${temImovel}: ${[...vistos].join(" | ")}`);
      }
});

test("E1371 — sem parceria aprovada, nada de 'Parceiro' no menu da Conta", () => {
  for (const c of combinacoes()) {
    const { itensConta } = contaDaCasca({ parceiroAprovado: false, ...c });
    assert.ok(!itensConta.some((i) => i.rotulo === "Parceiro" || i.href === "/dashboard/parceiro"), JSON.stringify(c));
  }
});

test("E1371 — os menus de hoje continuam iguais para quem não é parceiro", () => {
  const rotulos = (p: Parameters<typeof contaDaCasca>[0]) => contaDaCasca(p).itensConta.map((i) => i.rotulo);
  assert.deepEqual(rotulos({ admin: false, parceiroAprovado: false, modo: "owner", temImovel: true, pathname: "/dashboard" }), ["Minha conta", "Modo morador", "Ajuda", "Sair"]);
  assert.deepEqual(rotulos({ admin: false, parceiroAprovado: false, modo: "tenant", temImovel: true, pathname: "/dashboard" }), ["Minha conta", "Modo proprietário", "Ajuda", "Sair"]);
  assert.deepEqual(rotulos({ admin: false, parceiroAprovado: false, modo: "tenant", temImovel: false, pathname: "/dashboard" }), ["Minha conta", "Ajuda", "Sair"]);
});

test("E1371 — o papel do topo sai da mesma rotina (a casca não calcula dois papéis)", () => {
  assert.equal(contaDaCasca({ admin: false, parceiroAprovado: true, modo: "owner", temImovel: true, pathname: "/dashboard/parceiro" }).papelTopo, "parceiro");
  assert.equal(contaDaCasca({ admin: false, parceiroAprovado: true, modo: "owner", temImovel: true, pathname: "/dashboard/imoveis" }).papelTopo, "proprietario");
  assert.equal(contaDaCasca({ admin: true, parceiroAprovado: true, modo: "owner", temImovel: true, pathname: "/admin" }).papelTopo, null);
  // Como na casca de antes (naAreaAdmin): no /admin nunca há papel no topo, seja quem for.
  assert.equal(contaDaCasca({ admin: false, parceiroAprovado: true, modo: "owner", temImovel: true, pathname: "/admin/parceiros" }).papelTopo, null);
});

test("E1371 — a casca passa à rotina a parceria aprovada tal como a lê, e usa os itens que ela devolve (Pista 3, mutantes A7/A11)", () => {
  const casca = readFileSync(new URL("../../components/layout/dashboard-shell.tsx", import.meta.url), "utf8");
  const chamada = casca.match(/const \{ papelTopo, itensConta \} = contaDaCasca\(\{([^}]*)\}\)/);
  assert.ok(chamada, "a casca chama contaDaCasca e fica com papelTopo e itensConta");
  assert.match(chamada[1], /(^|[\s,])parceiroAprovado\s*,/, "parceiroAprovado vai tal como sai de useParceiroAprovado (sem valor fixo)");
  assert.doesNotMatch(casca, /itensDaConta\(/, "o menu da Conta não é recalculado fora da rotina");
});
