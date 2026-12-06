import { test, expect, type Page } from "@playwright/test";

/*
  T277 — Prompt 47 (P1: grade de 4 px, ícones únicos, preço com contexto), a 390 e 1280 px:
  1. Preço com contexto: o cartão da busca mostra "R$ X/mês", o total do período ("R$ Y em N meses") e a
     disponibilidade; a página do imóvel (cartão lateral no computador, rodapé fixo no celular) repete EXATAMENTE os
     mesmos textos para a mesma duração.
  2. Emoji fora da interface: home, busca e página do imóvel sem nenhum emoji no texto da tela.
  3. Margem de tela constante: 16 px no celular e 32 px no computador (contêiner da página do imóvel).
*/
const SAIDA = "tests/laboratorio/saida";
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;
const limpo = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

for (const largura of [390, 1280] as const) {
  test.describe(`T277 — ${largura} px`, () => {
    test.use({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("preço com contexto: cartão = página do imóvel (mês, período e disponibilidade)", async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
      const cartao = page.getByTestId("cartao-imovel").filter({ has: page.getByTestId("cartao-total-mes") }).first();
      await expect(cartao.getByTestId("cartao-total-mes")).toBeVisible({ timeout: 30_000 });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      // Preço e link lidos do MESMO nó de uma vez: a lista se reordena depois de hidratar e um locator preguiçoso
      // podia ler o preço de um cartão e o link de outro.
      // E899 (Daniel, 13/11): o total da estadia tem linha própria no cartão (cartao-total-estadia), fechada pelo aviso curto; antes
      // vinha na mesma linha do preço ("R$ X/mês · R$ Y em N meses"). A comparação cartão = página segue com os dois números.
      const lido = await cartao.evaluate((el) => ({
        preco: el.querySelector('[data-testid="cartao-total-mes"]')?.textContent ?? "",
        estadia: el.querySelector('[data-testid="cartao-total-estadia"]')?.textContent ?? "",
        href: el.querySelector('a[href^="/imoveis/"]')?.getAttribute("href") ?? null,
      }));
      expect(limpo(lido.preco)).toMatch(/^R\$ [\d.]+\/mês$/);
      // Asserção alterada (I3, delta da Charlie, ORDEM-DUET-2001): o cartão diz "Total por N meses: R$ X [aprox.]" = total por mês × N.
      const i3 = /^Total por (\d+) (?:mês|meses)(?: \(estadia mínima\))?: R\$ ([\d.]+(?:,\d{2})?)(?: aprox\.)?$/.exec(limpo(lido.estadia));
      expect(i3, `total do cartão: ${limpo(lido.estadia)}`).not.toBeNull();
      const num = (x: string) => Number(x.replace(/\./g, "").replace(",", "."));
      expect(num(i3![2]), "total do cartão = /mês × duração").toBe(num(limpo(lido.preco).replace(/^R\$ |\/mês$/g, "")) * Number(i3![1]));
      // A comparação com a página fica no /mês (o total do cartão já não é o resumo da estadia, que soma as limpezas únicas).
      const precoCartao = limpo(lido.preco);
      // E1778 (asserção alterada): pelo E1306 (PR 4324, texto do coordenador de 03/12) o cartão diz "Livre agora" /
      // "Livre a partir de …"; "Disponível a partir de" ficou para a página do imóvel.
      await expect(cartao.getByTestId("cartao-disponivel")).toHaveText(/^Livre (agora|a partir de \d{2}\/\d{2}(\/\d{4})?)$/);
      await page.screenshot({ path: `${SAIDA}/t277-busca-${largura}.png`, fullPage: false });

      const href = lido.href;
      expect(href).toBeTruthy();
      await page.goto(href!, { waitUntil: "domcontentloaded" });
      if (largura === 1280) {
        const lateral = page.getByTestId("cartao-lateral-preco");
        await expect(lateral).toBeVisible({ timeout: 30_000 });
        expect(limpo(await lateral.innerText())).toContain(precoCartao.replace(/\/mês$/, ""));
      } else {
        const barra = page.getByTestId("barra-fixa-imovel");
        await expect(barra).toBeVisible({ timeout: 30_000 });
        const total = limpo(await barra.getByTestId("barra-total").innerText());
        expect(total).toContain(precoCartao.replace(/\/mês$/, ""));
      }
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t277-imovel-${largura}.png`, fullPage: false });
    });

    test("interface sem emoji (home, busca e página do imóvel)", async ({ page }) => {
      test.setTimeout(120_000);
      for (const rota of ["/", "/buscar?exemplos=1", "/imoveis/ube-001"]) {
        await page.goto(rota, { waitUntil: "domcontentloaded" });
        await expect(page.locator("main").first()).toBeVisible({ timeout: 30_000 });
        const texto = await page.locator("body").innerText();
        const achado = texto.match(EMOJI);
        expect(achado, `${rota}: emoji na tela`).toBeNull();
      }
    });

    test("margem de tela constante: 16 px no celular, 80 px no computador (faixa do Fale com a Viva, E709)", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      const caixa = page.getByTestId("imovel-largura-total");
      await expect(caixa).toBeVisible({ timeout: 30_000 });
      const pad = await caixa.evaluate((el) => getComputedStyle(el).paddingLeft);
      // E709: no computador a faixa à esquerda é reservada ao "Fale com a Viva" (--faixa-flutuante = 80 px), no lugar dos 32 px.
      expect(pad).toBe(largura === 390 ? "16px" : "80px");
      await semRolagemLateral(page);
    });
  });
}
