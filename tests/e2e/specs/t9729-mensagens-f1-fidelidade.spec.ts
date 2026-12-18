import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";
import { TEXTOS_LISTA_V29 } from "../../../src/lib/mensagens/lista-v29";

/*
  t9729 — Mensagens, §29 fatia 1 (telas 1, 2 e 8 do mockup mensagens-sequencia-completa-celular-17-12.html). A rota do
  laboratório (/laboratorio/prototipos/mensagens/<tela>) mostra o componente REAL da lista
  (src/components/mensagens/lista-conversas-v29.tsx) com os dados de ensaio do mockup. É comparada com as capturas do
  mockup (docs/capturas/mensagens-f1, ver o LEIA-ME), a 390. Diferença tolerada: 0,5%, a mesma conta das outras travas
  de fidelidade. Nenhuma zona tapada: os dados de ensaio são os do mockup e as capas sem foto são o desenho dele.
  Os textos fixos do mockup conferem-se um a um, exatos. O computador é a última fatia (ordem do §29).
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/mensagens-f1";

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

const TEXTOS: Record<1 | 2 | 8, string[]> = {
  1: [TEXTOS_LISTA_V29.titulo, "Todas", "Perguntas", "Pedidos", "Estadias", TEXTOS_LISTA_V29.notaMorador],
  2: [TEXTOS_LISTA_V29.titulo, TEXTOS_LISTA_V29.vazioTitulo, TEXTOS_LISTA_V29.vazioTexto, TEXTOS_LISTA_V29.vazioBotao, TEXTOS_LISTA_V29.vazioNota],
  8: [TEXTOS_LISTA_V29.titulo, "Todas", "Perguntas", "Pedidos", "Estadias", TEXTOS_LISTA_V29.notaProprietario],
};

test.describe("t9729 — Mensagens, fatia 1 (telas 1, 2 e 8) × o mockup, a 390 (0,5%) @S29", () => {
  for (const tela of [1, 2, 8] as const) {
    test(`tela ${tela} a 390 @S29`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 1000 });
      await page.goto(`/laboratorio/prototipos/mensagens/${tela}`);
      await expect(page.getByTestId("mensagens-prototipo")).toHaveAttribute("data-tela", String(tela), { timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
      const quadro = page.getByTestId(tela === 2 ? "mensagens-v29-vazio" : "mensagens-v29-lista");

      const linhas = (await quadro.innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      expect(linhas.filter((l) => TEXTOS[tela].includes(l)), "os textos fixos do mockup, exatos e pela ordem").toEqual(TEXTOS[tela]);

      const real = await rgba(await quadro.screenshot({ animations: "disabled" }));
      const base = await rgba(`${PASTA}/tela${tela}-390.png`);
      expect(`${real.largura}×${real.altura}`, "o tamanho do quadro é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, []);
      test.info().annotations.push({ type: "fidelidade", description: `tela ${tela}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `tela ${tela}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }

  test("os filtros do protótipo filtram pela origem (tela 1) @S29", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto("/laboratorio/prototipos/mensagens/1");
    const nomes = page.getByTestId("mensagens-v29-conversa").locator("b");
    await expect(nomes).toHaveText(["Paulo Mendes", "Ana Paula Ribeiro", "Roberto Alves"], { timeout: 30_000 });
    await page.getByTestId("mensagens-v29-filtro-pedidos").click();
    await expect(nomes).toHaveText(["Ana Paula Ribeiro"]);
    await expect(page.getByTestId("mensagens-v29-filtro-pedidos")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("mensagens-v29-filtro-estadias").click();
    await expect(nomes).toHaveText(["Roberto Alves"]);
  });
});
