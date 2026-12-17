import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirMenu, barraDeBaixo, faixa } from "../fixtures/menu-unico";

// Portão de #1483 (E217) e #1484 (E190 parte 2) (Pista C, 29/10): roda no lab-crítico deste PR.
/*
  T459 — PROP-1 (substitui o NAV-A2): navegação do dono, como no mockup painel-proprietario-desktop. Só no laboratório.
   1. Computador (1280): sem barra lateral; abas Início · Anúncios · Interessados · Contratos · Mensagens; sino;
      "Conta ▾" com Minha conta · Modo morador · Ajuda · Sair (E176); nenhum item de morador à vista.
   2. Subrotas: /dashboard/orcamentos acende "Interessados" e a subaba "Orçamentos" (E491); /dashboard/garantias acende
      "Contratos" e "Caução".
   3. Celular (390): o topo do dono não aparece; a barra de abas do NAV-A continua.
  Asserção alterada (E1427, menu único, Daniel 11/12): o topo de abas e o "Conta ▾" saíram. Em todas as larguras a
  navegação é a faixa (sino · foto · ≡) e o menu do ≡, com tudo o que a conta tem: os grupos do dono primeiro (Meus
  imóveis, Contratos e dinheiro) e o da moradia no fim, fechado. As subabas seguem dentro das páginas. A barra de baixo
  do celular fica só com os 5 botões de trabalho do dono.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.prop1.${sufixo}@lab.vivanomads.test`, nome: "Rui Navegação", role: "owner" as const };
const ids: { dono?: string } = {};
const SAIDA = "tests/laboratorio/saida";

test.describe("T459 — PROP-1: navegação do dono", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (conta nova de proprietário).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await criarImovelPronto(ids.dono, `Studio PROP-1 ${sufixo}`, { ativo: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("1–2. computador: a faixa e o menu único, sem barra lateral; os grupos do dono antes da moradia; subaba ativa nas subrotas", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("barra-lateral")).toBeHidden();
    await expect(page.getByTestId("topo-dono")).toHaveCount(0);
    await expect(faixa(page).getByTestId("sino-faixa")).toBeVisible();
    // Item 4 (nenhum item de morador à vista): com o menu fechado, nada de morador na tela; aberto, os destinos do morador
    // ficam dentro do grupo "Ferramentas do morador", fechado (E1427 atualizado).
    for (const t of ["Buscar imóveis", "Buscas salvas", "Favoritos & comparações", "Meus pedidos", "Candidaturas", "Locações", "Vistoria de entrada"]) {
      await expect(page.getByRole("link", { name: t, exact: true }).filter({ visible: true }), t).toHaveCount(0);
    }
    await page.screenshot({ path: `${SAIDA}/t459-inicio-1280.png` });
    const painel = await abrirMenu(page);
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, os grupos do dono (Meus imóveis,
    // Contratos e dinheiro) primeiro e "Minha moradia" depois, fechado. Agora a ordem do mockup: Ferramentas do morador e
    // Ferramentas do proprietário, lado a lado; o que é de morador (Meus pedidos, A minha estadia…) continua dentro de um
    // grupo FECHADO ao abrir o menu — nenhum destino de morador à vista sem pedir.
    const grupos = await painel.getByTestId("mu-lista").locator('[data-testid^="mu-grupo-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): os grupos da v3.1 na ordem da lista única — Minha moradia, Meus imóveis,
    // Contratos e dinheiro —; o que é de morador continua dentro de Minha moradia, FECHADO ao abrir o menu.
    // ASSERÇÃO ALTERADA (E1487, emenda variante A, Daniel 15/12): no modo do dono, o menu mostra os grupos dele e os
    // comuns — Minha moradia nem aparece (é do modo morador, a um toque no seletor). Antes: Minha moradia, Meus imóveis e
    // Contratos e dinheiro, com Minha moradia fechada.
    expect(grupos.slice(0, 3)).toEqual(["mu-grupo-imoveis", "mu-grupo-dinheiro", "mu-grupo-mensagens-ferramentas"]);
    await expect(painel.getByTestId("mu-grupo-moradia")).toHaveCount(0);
    await expect(painel.getByTestId("mu-seletor-proprietario")).toHaveAttribute("aria-checked", "true");
    await page.screenshot({ path: `${SAIDA}/t459-menu-1280.png` });
    await page.keyboard.press("Escape");
    await expect(painel).toBeHidden();

    await page.goto("/dashboard/orcamentos", { waitUntil: "domcontentloaded" });
    // E1427: a aba acesa do topo saiu; as subabas da página dizem a área (data-aba) e a subaba acesa.
    const subInteressados = page.getByTestId("subabas-dono");
    await expect(subInteressados).toHaveAttribute("data-aba", "interessados", { timeout: 30_000 });
    // E211 (#1460) pôs "Visitas" nas subabas de Interessados (src/config/nav-dono.test.ts já pede as cinco).
    await expect(subInteressados.locator("a")).toHaveText(["Interessados", "Orçamentos", "Fechamento", "Pedidos na cidade", "Visitas"]);
    await expect(page.getByTestId("subaba-dono-propostas")).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: `${SAIDA}/t459-interessados-1280.png` });

    await page.goto("/dashboard/garantias", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("subabas-dono")).toHaveAttribute("data-aba", "contratos", { timeout: 30_000 });
    await expect(page.getByTestId("subabas-dono").locator("a")).toHaveText(["Contratos", "Ganhos", "Caução", "Recibos e notas"]);
    await expect(page.getByTestId("subaba-dono-caucao")).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: `${SAIDA}/t459-contratos-1280.png` });
    await page.context().close();
  });

  test("3. celular: a faixa; a barra de baixo com os 5 botões de trabalho do dono (sem Conta); subabas à vista", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("topo-dono")).toHaveCount(0);
    await expect(barraDeBaixo(page)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
    // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
    // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
    await expect(barraDeBaixo(page).locator("[data-rotulo]")).toHaveText(["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"]);
    // MENUS-5: no celular as subabas também aparecem (é o caminho para Caução, Recibos, Propostas…).
    await page.goto("/dashboard/garantias", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("subabas-dono").filter({ visible: true })).toHaveCount(1, { timeout: 30_000 });
    await page.screenshot({ path: `${SAIDA}/t459-inicio-390.png` });
    await page.context().close();
  });
});
