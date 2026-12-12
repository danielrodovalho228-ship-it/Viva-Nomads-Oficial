import { test, expect, type Page } from "@playwright/test";

/*
  T2378 — E1397 (ordem directa do Daniel, 11/12): a entrada da busca no padrão do app real do Furnished Finder
  (referencia-ff-busca-inicial/-resultado/-folha). Estrutura do real; cores, língua e campos da Viva.
    (1) Home: o campo aceita a cidade; a sugestão é a cidade com a UF ("Uberlândia, MG" — só as cidades atendidas, sem
        bairros); tocar leva à /buscar com a cidade aplicada. Sem a pergunta "Onde você vai trabalhar ou estudar?".
    (2) /buscar: a barra encostada ao cabeçalho (sem o espaço vazio), a cidade em cima ("Uberlândia, MG"), o resumo
        embaixo ("Adicionar datas · Adicionar orçamento"), a seta à esquerda e os filtros à direita.
    (3) Tocar na barra abre a folha "Buscar" (com X): "Para onde você vai?" com a cidade, "Quando?", "Orçamento mensal",
        os moradores; embaixo "Buscar", "Salvar busca" e "Limpar". Ao Buscar, o resumo mostra o escolhido.
  Varredura a 390, 768 e 1280. As folhas de Quartos e banheiros e de Filtros (E1390) não mudam (t2373 guarda).
*/
const LARGURAS = [390, 768, 1280] as const;
const altura = (w: number) => (w === 390 ? 844 : w === 768 ? 1024 : 800);

async function irParaBusca(p: Page) {
  await p.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "domcontentloaded" });
  await expect(p.getByTestId("barra-busca")).toBeVisible({ timeout: 30_000 });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

test.describe("T2378 — E1397: a entrada da busca à FF", () => {
  for (const w of LARGURAS) {
    test(`(1) home a ${w}: digita, aparece "Uberlândia, MG", toca e a /buscar abre com a cidade`, async ({ page: p }) => {
      await p.setViewportSize({ width: w, height: altura(w) });
      await p.goto("/", { waitUntil: "domcontentloaded" });
      const campo = p.getByRole("combobox", { name: "Para onde você vai?" });
      await expect(campo).toBeVisible({ timeout: 30_000 });
      await campo.click();
      await campo.pressSequentially("uber", { delay: 40 });
      const opcoes = p.getByRole("listbox", { name: "Cidades" }).getByRole("option");
      await expect(opcoes).toHaveText(["Uberlândia, MG"]);
      // Só as cidades: um bairro digitado não vira sugestão.
      await campo.fill("Centro");
      await expect(p.getByRole("listbox", { name: "Cidades" }).getByRole("option")).toHaveCount(0);
      await campo.fill("Ub");
      await p.getByRole("option", { name: "Uberlândia, MG" }).click();
      await expect(p).toHaveURL(/\/buscar\?local=Uberl%C3%A2ndia$/, { timeout: 30_000 });
      await expect(p.getByTestId("barra-local")).toHaveText("Uberlândia, MG");
      await expect(p.getByText("Onde você vai trabalhar ou estudar?")).toHaveCount(0);
    });

    test(`(2) /buscar a ${w}: a barra encostada ao cabeçalho, com a cidade, o resumo, a seta e os filtros`, async ({ page: p }) => {
      await p.setViewportSize({ width: w, height: altura(w) });
      await irParaBusca(p);
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2395, decisão E1404 do Daniel, 11/12, t2389): no celular (abaixo de 768 px) a barra
      // do topo sai; por cima da barra fica só a faixa "aviso-testes" (que o E1404 mantém, t2390), ou nada; no tablet e no
      // computador o topo fica. Antes, a 390, a conta procurava um <header> visível que o E1404 tirou: o máximo de uma
      // lista vazia dava -Infinity e a folga Infinity. Agora cada largura diz primeiro se o topo existe e mede a folga até
      // ao fundo dele — ou, sem topo, até ao fundo do aviso de testes (ou ao topo da janela, sem aviso); nunca mede
      // contra uma lista vazia.
      const semTopo = w < 768;
      if (semTopo) await expect(p.getByTestId("topo-publico")).toBeHidden();
      else await expect(p.getByTestId("topo-publico")).toBeVisible();
      const folga = await p.getByTestId("barra-busca").evaluate((barra, semTopo) => {
        // O fundo do cabeçalho do site (logótipo + menu): o <header> mais baixo no topo da página. Sem topo: o fundo do
        // aviso de testes, se estiver à vista, ou a janela (0).
        const aviso = document.querySelector("[data-testid='aviso-testes']")?.getBoundingClientRect();
        const fundos = [...document.querySelectorAll("header")].map((h) => h.getBoundingClientRect()).filter((r) => r.height > 0 && r.top < 200).map((r) => r.bottom);
        if (!semTopo && fundos.length === 0) throw new Error("o topo devia existir nesta largura e não há <header> visível");
        const topo = semTopo ? (aviso && aviso.height > 0 && aviso.top < 200 ? aviso.bottom : 0) : Math.max(...fundos);
        return barra.getBoundingClientRect().top - topo;
      }, semTopo);
      expect(folga, semTopo ? "espaço vazio entre o aviso de testes (ou o topo da janela) e a barra" : "espaço vazio entre o cabeçalho e a barra").toBeLessThanOrEqual(8);
      expect(folga).toBeGreaterThanOrEqual(0);
      await expect(p.getByTestId("barra-local")).toHaveText("Uberlândia, MG");
      await expect(p.getByTestId("barra-resumo")).toHaveText("Adicionar datas · Adicionar orçamento");
      await expect(p.getByTestId("barra-voltar")).toBeVisible();
      await expect(p.getByTestId("pilula-mais")).toBeVisible();
      const [v, r, f] = await Promise.all(["barra-voltar", "barra-abrir", "pilula-mais"].map((id) => p.getByTestId(id).boundingBox()));
      expect(v!.x).toBeLessThan(r!.x);
      expect(r!.x + r!.width).toBeLessThanOrEqual(f!.x + 1);
    });

    test(`(3) folha Buscar a ${w}: os campos do FF com os da Viva, e o resumo mostra o escolhido`, async ({ page: p }) => {
      await p.setViewportSize({ width: w, height: altura(w) });
      await irParaBusca(p);
      await p.getByTestId("barra-abrir").click();
      const folha = p.getByRole("dialog", { name: "Buscar" });
      await expect(folha).toBeVisible();
      await expect(folha.getByRole("heading", { name: "Buscar" })).toBeVisible();
      await expect(folha.getByRole("button", { name: "Fechar" })).toBeVisible();
      await expect(folha.getByRole("combobox", { name: "Para onde você vai?" })).toHaveValue("Uberlândia, MG");
      await expect(folha.getByRole("group", { name: "Quando?" })).toBeVisible();
      await expect(folha.getByLabel("Entrada a partir de")).toBeVisible();
      // ASSERÇÃO ALTERADA (E1415 / M10, ORDEM-DUET-2376): o rótulo novo do grupo da duração.
      await expect(folha.getByText("Quanto tempo você quer ficar?")).toBeVisible();
      await expect(folha.getByRole("combobox", { name: "Orçamento mensal" })).toBeVisible();
      await expect(folha.getByRole("group", { name: "Moradores" })).toBeVisible();
      await expect(folha.getByRole("button", { name: "Buscar", exact: true })).toBeVisible();
      await expect(folha.getByRole("button", { name: /Salvar busca/ })).toBeVisible();
      await expect(folha.getByRole("button", { name: "Limpar", exact: true })).toBeVisible();
      // A tela da cidade antiga saiu (ELIMINAÇÃO EXPRESSA).
      await expect(p.getByText("Onde você vai trabalhar ou estudar?")).toHaveCount(0);
      await expect(p.getByText("Cidade ou bairro", { exact: true })).toHaveCount(0);

      // Escolher: 3–4 meses e até R$ 3.500 — nada muda na lista até "Buscar".
      await folha.getByTestId("pilula-datas-estadia-120").click();
      // ASSERÇÃO ALTERADA (ordem 2404, E1407; mordida da Pista 3): as opções do "Orçamento mensal" passaram a ter os dois
      // campos no valor ("max-3500", "min-5000"); escolhe-se pelo que a pessoa vê, o rótulo.
      await folha.getByRole("combobox", { name: "Orçamento mensal" }).selectOption({ label: "Até R$ 3.500" });
      await expect(p.getByTestId("barra-resumo")).toHaveText("Adicionar datas · Adicionar orçamento");
      await folha.getByRole("button", { name: "Buscar", exact: true }).click();
      await expect(folha).toHaveCount(0);
      await expect(p.getByTestId("barra-resumo")).toHaveText("3–4 meses · Até R$ 3.500");
      await expect(p).toHaveURL(/preco=3500/);

      // Limpar esvazia a folha (a cidade fica); ao Buscar, o resumo volta ao convite.
      await p.getByTestId("barra-abrir").click();
      await p.getByRole("dialog", { name: "Buscar" }).getByRole("button", { name: "Limpar", exact: true }).click();
      await expect(p.getByRole("dialog", { name: "Buscar" }).getByRole("combobox", { name: "Orçamento mensal" })).toHaveValue(""); // E1407: "Qualquer orçamento" tem o valor vazio
      await p.getByRole("dialog", { name: "Buscar" }).getByRole("button", { name: "Buscar", exact: true }).click();
      await expect(p.getByTestId("barra-resumo")).toHaveText("Adicionar datas · Adicionar orçamento");
      await expect(p.getByTestId("barra-local")).toHaveText("Uberlândia, MG");
    });
  }
});
