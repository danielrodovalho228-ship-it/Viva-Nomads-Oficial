import { test, expect, type Page } from "@playwright/test";

/**
 * T436 — E82-A + E91 + E95 (mockup BUSCA-CARD): /buscar clean, contra o print do Daniel no celular.
 *  1. Acima da lista, SÓ a linha da contagem ("N imóveis em X") com "Salvar busca" e "Descrever o que procuro".
 *  2. E1390 (busca à FF, 10/12): a barra (voltar · local e resumo · Filtros) e a linha de controles (Quartos e
 *     banheiros · Pets · guardar busca); no computador, tudo numa linha só, com o Mapa no fim.
 *  3. Local ÚNICO: o cartão "Onde você vai trabalhar ou estudar?" sai da página e mora no painel da barra (local e datas).
 *  4. "Descreva o lugar ideal" sai do topo e vira folha; nada de "Aplicar nos filtros" na página.
 *  5. A bolha "Fale com a Viva" não aparece na /buscar (não cobre conteúdo).
 *  6. Sem resultado: "Nenhum imóvel com estes filtros" e as saídas do vazio.
 *  Em 390 e 1280 px, com prints.
 */
// Asserção alterada (E1390, 10/12): a barra única e a linha de controles no lugar das pílulas Datas/Local/Tipo/Preço/Nível/Ordenar.
const ORDEM = ["barra-voltar", "barra-abrir", "pilula-mais", "pilula-quartos", "pilula-pets", "salvar-busca", "pilula-mapa"];
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [largura, altura] of [[390, 844], [1280, 800]] as const) {
  test.describe(`T436 — /buscar clean a ${largura}px`, () => {
    test.beforeEach(async ({ page }) => {
      test.setTimeout(120_000); // /buscar com mapa no servidor frio do laboratório
      await page.setViewportSize({ width: largura, height: altura });
    });

    test("1–2. uma linha de controles na ordem do mockup e, acima da lista, só a linha da contagem", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "networkidle" });
      const linha = page.getByTestId("linha-pilulas");
      await expect(linha).toBeVisible();
      // Asserção alterada (E1390, 10/12): a ordem vale na ordem do documento — barra (voltar, local e resumo, Filtros) e
      // linha de controles (Quartos e banheiros, Pets, guardar busca); abaixo do lg o Mapa é a pílula flutuante (E1373).
      const ordem = largura >= 1024 ? ORDEM : ORDEM.filter((i) => i !== "pilula-mapa");
      if (largura < 1024) await expect(page.getByTestId("pilula-mapa")).toBeHidden();
      const pilulas = linha.locator(ordem.map((i) => `[data-testid="${i}"]`).join(","));
      const ids = await pilulas.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
      expect(ids).toEqual(ordem);
      // No computador, uma linha só (os centros alinhados); no celular, duas: a barra em cima, os controles embaixo.
      const meios = await pilulas.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }));
      if (largura >= 1024) expect(Math.max(...meios) - Math.min(...meios), `centros ${meios}`).toBeLessThanOrEqual(4);
      else {
        const barra = meios.slice(0, 3), controles = meios.slice(3);
        expect(Math.max(...barra) - Math.min(...barra), `barra ${barra}`).toBeLessThanOrEqual(4);
        expect(Math.max(...controles) - Math.min(...controles), `controles ${controles}`).toBeLessThanOrEqual(4);
        expect(Math.min(...controles), "controles abaixo da barra").toBeGreaterThan(Math.max(...barra));
      }
      await expect(page.getByTestId("barra-local")).toHaveAttribute("data-valor", "Uberlândia");

      const contagem = page.getByTestId("titulo-busca");
      await expect(contagem).toHaveText(/^\d+ imóve(l|is) em Uberlândia$/);
      expect(await contagem.evaluate((el) => el.tagName)).toBe("H1");
      expect(Number.parseFloat(await contagem.evaluate((el) => getComputedStyle(el).fontSize))).toBeLessThanOrEqual(16);
      await expect(page.getByTestId("salvar-busca").filter({ visible: true })).toHaveCount(1);
      // Asserção alterada (E1417, 13/12): a Sugestão A tirou "Descrever o que procuro" de baixo da contagem (saiu o bloco inteiro).
      await expect(page.getByTestId("abrir-descrever")).toHaveCount(0);

      // Entre a linha de controles e o 1º cartão não há mais nada (banner, título grande, caixas).
      const fimControles = (await page.getByTestId("linha-contagem").boundingBox())!;
      const card = (await page.getByTestId("card-resultado").first().boundingBox())!;
      expect(card.y - (fimControles.y + fimControles.height), "lista logo abaixo da contagem").toBeLessThanOrEqual(40);
      for (const texto of ["Onde você vai trabalhar ou estudar?", "Descreva o lugar ideal", "Aplicar nos filtros"]) {
        await expect(page.getByText(texto, { exact: false }).filter({ visible: true }), texto).toHaveCount(0);
      }
      expect(await semRolagem(page)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `tests/laboratorio/saida/t436-topo-${largura}.png` });
    });

    // Asserção alterada (E1390, 10/12): o preço saiu da barra — escolhe-se na seção Preço da folha "Filtros" e o valor
    // aparece na linha de resumo da barra; a barra abre o painel de local e datas logo abaixo dela.
    test("2. a barra abre o painel logo abaixo; o preço escolhido na folha aparece no resumo da barra", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "networkidle" });
      // Asserção alterada (E1397, 11/12): a barra abre a folha "Buscar" (à FF, modal, com X) em vez do painel logo abaixo.
      await page.getByTestId("barra-abrir").click();
      const painel = page.getByRole("dialog", { name: "Buscar" });
      await expect(painel).toBeVisible();
      await page.screenshot({ path: `tests/laboratorio/saida/t436-painel-busca-${largura}.png` });
      await painel.getByRole("button", { name: "Fechar" }).click();
      await expect(painel).toBeHidden();

      await page.getByTestId("pilula-mais").click();
      await page.getByTestId("secao-preco-abrir").click();
      const opcao = page.getByTestId("secao-preco-corpo").locator('button[data-testid^="faceta-preco-"]:not([disabled])').last();
      const rotulo = (await opcao.innerText()).split("·")[0].trim();
      await opcao.click();
      await page.getByTestId("aplicar-filtros").click();
      await expect(page.getByTestId("painel-filtros")).toBeHidden();
      await expect(page).toHaveURL(/preco=/);
      await expect(page.getByTestId("barra-resumo")).toContainText(rotulo.replace(/^Até /, ""));
    });

    // Asserção alterada (E1397, 11/12): por ordem expressa do E1397, o "Perto de" (a pergunta e os pontos) sai; o local é
    // um só — a cidade em "Para onde você vai?" da folha "Buscar".
    test("3. Local único: a cidade em 'Para onde você vai?' da folha Buscar; o 'Perto de' saiu", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "networkidle" });
      await expect(page.getByTestId("campo-destino")).toHaveCount(0);
      await page.getByTestId("barra-abrir").click();
      const painel = page.getByRole("dialog", { name: "Buscar" });
      await expect(painel.getByRole("combobox", { name: "Para onde você vai?" })).toHaveValue("Uberlândia, MG");
      await expect(page.getByTestId("campo-destino")).toHaveCount(0);
      await page.screenshot({ path: `tests/laboratorio/saida/t436-painel-local-${largura}.png` });
    });

    test("4. 'Descrever o que procuro' abre a folha; 'Mais filtros' abre a folha SEM repetir a descrição", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "networkidle" });
      // Asserção alterada (E1417, 13/12): a Sugestão A tirou a porta "Descrever o que procuro" da página; nada abre a folha.
      await expect(page.getByTestId("abrir-descrever")).toHaveCount(0);
      await expect(page.getByTestId("folha-descrever")).toHaveCount(0);

      await page.getByTestId("pilula-mais").click();
      const filtros = page.getByRole("dialog", { name: "Filtros" });
      await expect(filtros).toBeVisible();
      // Asserção alterada (E1395, 11/12): o mockup aprovado do E1390 não tem a descrição no topo da folha Filtros — ela ficava duplicada
      // (folha e página). A folha não a repete; a porta é a da página, que abre a folha "Descrever o que procuro".
      await expect(filtros.getByTestId("folha-descreva")).toHaveCount(0);
      await expect(filtros.getByText("Descreva com suas palavras")).toHaveCount(0);
      await page.screenshot({ path: `tests/laboratorio/saida/t436-folha-filtros-${largura}.png` });
      await page.keyboard.press("Escape");
      await expect(filtros).toBeHidden();
      // Asserção alterada (E1417, 13/12): sem a porta da página, a descrição também não volta a abrir.
      await expect(page.getByTestId("folha-descrever")).toHaveCount(0);
    });

    test("5. sem a bolha 'Fale com a Viva' por cima dos cartões; a ajuda fica como link no fim", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await expect(page.getByTestId("card-resultado").first()).toBeVisible();
      await expect(page.getByRole("button", { name: /Fale com a Viva/ })).toHaveCount(0);
      await expect(page.getByTestId("buscar-ajuda")).toBeAttached();
    });

    test("6. sem resultado: 'Nenhum imóvel com estes filtros' e as saídas do vazio", async ({ page }) => {
      await page.goto("/buscar?local=Cidade%20Inexistente%20XYZ", { waitUntil: "networkidle" });
      await expect(page.getByTestId("titulo-busca")).toHaveText("Nenhum imóvel com estes filtros");
      await expect(page.getByTestId("complemento-busca")).toHaveCount(0);
      await expect(page.getByTestId("busca-vazia")).toBeVisible();
      // Asserção alterada (E1417, 13/12): o pedido do vazio é o cartão do topo (busca-vazia-pedido é o link dele).
      await expect(page.getByTestId("busca-vazia-cartao-pedido")).toBeVisible();
      await expect(page.getByTestId("busca-vazia-pedido")).toBeVisible();
      expect(await semRolagem(page)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `tests/laboratorio/saida/t436-vazio-${largura}.png` });
    });
  });
}
