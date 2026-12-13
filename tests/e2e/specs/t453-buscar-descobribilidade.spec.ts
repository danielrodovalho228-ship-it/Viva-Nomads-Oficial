import { test, expect } from "@playwright/test";
import { abrirLocalEDatas } from "../fixtures/busca-folha";

/**
 * T453 — E106 (descobribilidade na /buscar), no uso real do Daniel:
 *  1. "Publicar pedido" também na linha da contagem, como ação de texto junto de "Salvar busca" e "Descrever o que
 *     procuro" (entrada SECUNDÁRIA: nenhum botão primário novo), levando a cidade da busca.
 *  2. No painel Local, o "Tempo máximo até o trabalho" aparece já ao abrir — desabilitado, com a dica "escolha um
 *     destino" — e, escolhido o destino, vira o seletor com os minutos.
 *  Em 390 e 1280 px, com prints.
 *  Reconferência pedida pelo Muse (31/10): rodada no lab-crítico sobre a main atual (capturas locais em docs/capturas/e106).
 */
const SAIDA = "tests/laboratorio/saida";

for (const [largura, altura] of [[390, 844], [1280, 800]] as const) {
  test.describe(`T453 — /buscar: pedido e tempo de trajeto à vista, a ${largura}px`, () => {
    test.beforeEach(async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: largura, height: altura });
    });

    // Asserção alterada (E1417, 13/12): a Sugestão A tirou o "Publicar pedido" da linha da contagem; o pedido é o cartão do fim da
    // lista, com a cidade da busca, e leva ao formulário. A linha da contagem continua sem primário.
    test("1. 'Publicar pedido' é o cartão do fim da lista, com a cidade (sem 2º primário na linha)", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "domcontentloaded" });
      const linha = page.getByTestId("linha-contagem");
      await expect(linha).toBeVisible({ timeout: 30_000 });
      await expect(linha.getByTestId("linha-publicar-pedido")).toHaveCount(0);
      const pedido = page.getByTestId("busca-cartao-pedido-ir");
      await expect(pedido).toHaveText("Publicar pedido");
      await expect
        .poll(async () => new URLSearchParams(((await pedido.getAttribute("href")) ?? "").split("?")[1] ?? "").get("cidade"), { timeout: 15_000 })
        .toBe("Uberlândia");
      // Um primário só na tela de cima (nenhum botão verde na linha da contagem).
      expect(await linha.locator('[data-cta="primary"]').count()).toBe(0);
      await pedido.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SAIDA}/t453-linha-pedido-${largura}.png`, fullPage: false });
      await pedido.click();
      await expect(page).toHaveURL(/\/pedidos\/novo\?.*cidade=Uberl/);
    });

    // Asserção alterada (E1397, 11/12): por ordem expressa do E1397 (a entrada da busca igual ao app real), a pergunta do
    // destino, os pontos e o "Tempo máximo até o trabalho" saem da busca: a folha "Buscar" tem só cidade, datas, orçamento
    // e moradores. O destino e o tempo continuam a valer quando chegam pela URL (links antigos e partilhados).
    test("2. a folha Buscar abre em 1 clique pela barra, só com cidade, datas, orçamento e moradores (sem o destino)", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "domcontentloaded" });
      await expect(async () => {
        await abrirLocalEDatas(page);
      }).toPass({ timeout: 60_000 });
      const folha = page.getByRole("dialog", { name: "Buscar" });
      await expect(folha.getByRole("combobox", { name: "Para onde você vai?" })).toHaveValue("Uberlândia, MG");
      await expect(folha.getByRole("group", { name: "Quando?" })).toBeVisible();
      await expect(folha.getByRole("combobox", { name: "Orçamento mensal" })).toBeVisible();
      for (const id of ["painel-pilula-local", "destino-ate", "destinos-chips", "campo-destino"]) await expect(page.getByTestId(id), id).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t453-local-tempo-${largura}.png`, fullPage: false });
    });

    // E1397 (cura do Gerente, 11/12): o contrário do teste 2. A folha acompanha a cidade da URL que chega depois de abrir,
    // mas, se a pessoa já escreveu no campo, a cidade da URL NÃO escreve por cima do que ela escreveu. Determinístico: a
    // folha abre numa /buscar sem cidade e a cidade chega depois pela URL (voltar/avançar do navegador, popstate).
    test("3. o que a pessoa escreveu na folha não é apagado pela cidade da URL que chega depois", async ({ page }) => {
      const folha = page.getByRole("dialog", { name: "Buscar" });
      const campo = folha.getByRole("combobox", { name: "Para onde você vai?" });
      const chegaCidadeNaUrl = () =>
        page.evaluate(() => {
          history.pushState(null, "", "/buscar?local=Uberl%C3%A2ndia");
          dispatchEvent(new PopStateEvent("popstate"));
        });
      const abrirSemCidade = async () => {
        await page.goto("/buscar", { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("linha-contagem")).toBeVisible({ timeout: 30_000 });
        await expect(page.getByTestId("barra-local")).toHaveAttribute("data-valor", "");
        await page.getByTestId("barra-abrir").click();
        await expect(campo).toHaveValue("");
      };

      // a) Sem a pessoa mexer: a cidade que chega pela URL entra no campo (a folha acompanha).
      await abrirSemCidade();
      await chegaCidadeNaUrl();
      await expect(page.getByTestId("barra-local")).toHaveAttribute("data-valor", "Uberlândia");
      await expect(campo).toHaveValue("Uberlândia, MG");

      // b) A pessoa já escreveu: a cidade que chega pela URL NÃO escreve por cima.
      await abrirSemCidade();
      await campo.fill("Belo");
      await chegaCidadeNaUrl();
      await expect(page.getByTestId("barra-local")).toHaveAttribute("data-valor", "Uberlândia");
      await page.waitForTimeout(500);
      await expect(campo).toHaveValue("Belo");
    });
  });
}
