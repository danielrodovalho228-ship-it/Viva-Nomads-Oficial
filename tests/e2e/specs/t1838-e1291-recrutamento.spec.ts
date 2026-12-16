import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";
import { COLUNAS_PRECO, linhaDaTabela } from "../../../src/lib/vistoria/regras";
import { quadroDePreco, reaisCurtos } from "../../../src/lib/vistoria/vitrine-avaliadores";
import { chaveCidade } from "../../../src/lib/cidades";

/*
  T1838 — E1291 (ESPEC-E1291 v5): a página pública de recrutamento de avaliadores, no estado COM TABELA (o do
  laboratório), a 1440 e a 390 px.
   • R5: o quadro de Uberlândia (data-cidade="uberlandia") com o título "Valores de referência em Uberlândia" e os
     valores EM VIGOR que a tabela do laboratório tem — lidos aqui pelo cliente admin, sem semear. A tabela tem a
     carga fixa do laboratório (ORDEM-1708, scripts/lab/precos-lab.mjs): "Uberlandia" SEM acento, como na produção,
     com valores que não são os do mockup; o ecrã tem de dizer "Uberlândia" (o mapa de nomes). Outros specs semeiam
     "Uberlândia" (t315, t344) e, enquanto existem, as linhas deles são as mais novas: o esperado é relido depois da
     página e, se a tabela mudou pelo meio, a leitura repete-se (até 3 vezes).
     A falta de valores de Uberlândia em vigor, ou da linha gravada sem acento, deixa este spec VERMELHO (asserção),
     nunca o salta.
   • R10: um só botão cheio dentro de recrutamento-avaliador (a barra de navegação tem o seu "Entrar"); sem rolagem lateral.
   • Z3: o botão da faixa leva ao mesmo destino do topo e o clique segue a 390 px.
   • Z1: a linha do escudo não aparece fora de recrutamento-requisitos.
  O estado sem tabela não existe no laboratório (D-B): é provado pela trava de renderização com banco falso
  (src/lib/parceiros/e1291-recrutamento-avaliadores.render.test.ts).
*/
const PEDIR = "/dashboard/parceiro/avaliacao";

test.describe("T1838 — E1291 recrutamento de avaliadores", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (lê a tabela de preços pelo cliente admin).");

  for (const largura of [1440, 390] as const) {
    test(`T1838 — E1291: preços de Uberlândia da tabela, um botão cheio, faixa para o pedido (${largura} px)`, async ({ page }) => {
      const lerEsperado = async () => {
        const { data, error } = await adm().from("vistoria_precos").select(COLUNAS_PRECO).limit(1000);
        expect(error, "a leitura da tabela de preços no laboratório").toBeNull();
        const tabela = ((data ?? []) as Parameters<typeof linhaDaTabela>[0][]).map(linhaDaTabela).filter((l) => chaveCidade(l.cidade) === "uberlandia");
        expect(tabela.some((l) => l.cidade === "Uberlandia"), "a carga fixa do laboratório: Uberlândia gravada SEM acento, como na produção (pré-condição da t1838)").toBe(true);
        const quadro = quadroDePreco(tabela, "Uberlândia", new Date());
        expect(quadro.length, "o laboratório tem de ter pelo menos um porte de Uberlândia em vigor (pré-condição da t1838)").toBeGreaterThan(0);
        return quadro;
      };

      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      let esperado = await lerEsperado();
      for (let tentativa = 1; ; tentativa++) {
        const r = await page.goto("/parceiros/avaliadores", { waitUntil: "domcontentloaded" });
        expect(r?.status()).toBe(200);
        const depois = await lerEsperado();
        if (JSON.stringify(depois) === JSON.stringify(esperado) || tentativa === 3) {
          expect(depois, "a tabela de Uberlândia não mudou enquanto a página era lida").toEqual(esperado);
          break;
        }
        esperado = depois;
      }

      const quadro = page.getByTestId("recrutamento-precos").locator('[data-cidade="uberlandia"]');
      await expect(quadro).toBeVisible();
      await expect(quadro.getByRole("heading", { name: "Valores de referência em Uberlândia" })).toBeVisible();
      await expect(quadro.locator("[data-porte]")).toHaveCount(esperado.length);
      for (const l of esperado) {
        const linha = quadro.locator(`[data-porte="${l.porte}"]`);
        await expect(linha).toContainText(l.rotulo);
        await expect(linha).toContainText(reaisCurtos(l.valor));
      }
      await expect(page.getByTestId("recrutamento-precos")).toContainText("Você define o seu valor e o seu prazo");
      await expect(page.getByText("Uberlandia", { exact: false })).toHaveCount(0);

      const pagina = page.getByTestId("recrutamento-avaliador");
      await expect(pagina.locator('[data-cta="primary"]')).toHaveCount(1);
      const requisitos = page.getByTestId("recrutamento-requisitos");
      // Asserção alterada (varredura pública de 12/12/2026, ordem do Daniel: a verificação de identidade está em preparação e não funciona para contas reais): o requisito diz o estado real.
      await expect(requisitos).toContainText("Identidade verificada na Viva, quando a verificação estiver disponível (está em preparação).");
      expect(await pagina.evaluate((el) => {
        const req = el.querySelector('[data-testid="recrutamento-requisitos"]');
        const copia = el.cloneNode(true) as HTMLElement;
        copia.querySelector('[data-testid="recrutamento-requisitos"]')?.remove();
        return req ? (copia.textContent ?? "").includes("Identidade verificada") : true;
      })).toBe(false);

      await expect(page.getByTestId("pedir-credenciamento")).toHaveAttribute("href", PEDIR);
      const faixa = page.getByTestId("pedir-credenciamento-faixa");
      await expect(faixa).toHaveAttribute("href", PEDIR);
      await expect(page.getByTestId("recrutamento-faixa")).toContainText("Faça parte da rede de avaliadores da Viva");

      const larguraDoc = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(larguraDoc).toBeLessThanOrEqual(largura);

      if (largura === 390) {
        await faixa.click();
        await page.waitForURL((u) => u.pathname.startsWith(PEDIR) || u.pathname.startsWith("/auth"));
        expect(new URL(page.url()).pathname === PEDIR || page.url().includes(encodeURIComponent(PEDIR)) || page.url().includes(PEDIR)).toBe(true);
      }
    });
  }
});
