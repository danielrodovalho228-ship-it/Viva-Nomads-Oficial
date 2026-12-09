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
  const lista: { modo: "owner" | "tenant"; preferenciaParceiro: boolean; temImovel: boolean; pathname: string }[] = [];
  for (const modo of ["owner", "tenant"] as const)
    for (const preferenciaParceiro of [true, false])
      for (const temImovel of [true, false]) for (const pathname of TELAS) lista.push({ modo, preferenciaParceiro, temImovel, pathname });
  return lista;
};

test("E1371 — parceiro aprovado: o item 'Parceiro' está em todas as telas, um só, para /dashboard/parceiro, logo antes de 'Ajuda'", () => {
  for (const c of combinacoes()) {
    const { itensConta } = contaDaCasca({ admin: false, parceiroAprovado: true, ...c });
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
    const { itensConta } = contaDaCasca({ admin: false, parceiroAprovado: false, ...c });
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
