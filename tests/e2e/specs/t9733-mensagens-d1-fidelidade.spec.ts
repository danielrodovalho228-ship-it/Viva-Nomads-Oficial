import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";
import { TEXTOS_LISTA_V29 } from "../../../src/lib/mensagens/lista-v29";

/*
  t9733 — Mensagens, §29 fatia d1 (computador). A rota do laboratório /laboratorio/prototipos/mensagens/computador-8
  mostra a lista REAL (src/components/mensagens/lista-conversas-v29.tsx, `computador`) com os dados da tela 8, dentro do
  .body do mockup do computador. A coluna é comparada com a .side do mockup
  (docs/capturas/mensagens-d1/computador-8-1280.png, ver o LEIA-ME), a 1280. Diferença tolerada: 0,5%, a mesma conta das
  outras travas. O lado direito do mockup (a pergunta que chega ao dono, tela 3) espera a Code 7 (#4612) e não entra.
  As telas 1 e 2 no computador não têm desenho próprio no mockup: só se conferem os textos e o desenho da coluna.
  Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/mensagens-d1";

async function rgba(png: Buffer | string) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

const FIXOS = [TEXTOS_LISTA_V29.titulo, "Todas", "Perguntas", "Pedidos", "Estadias"];

test.describe("t9733 — Mensagens, fatia d1 (a lista no computador) × o mockup, a 1280 (0,5%) @S29", () => {
  test("computador-8 a 1280: a coluna da lista é a .side do mockup @S29", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto("/laboratorio/prototipos/mensagens/computador-8");
    await expect(page.getByTestId("mensagens-prototipo")).toHaveAttribute("data-tela", "computador-8", { timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
    const quadro = page.getByTestId("mensagens-v29-lista");

    const linhas = (await quadro.innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
    expect(linhas.filter((l) => FIXOS.includes(l)), "os textos fixos do mockup, exatos e pela ordem").toEqual(FIXOS);
    expect(linhas, "o mockup do computador não tem a nota do fim").not.toContain(TEXTOS_LISTA_V29.notaProprietario);
    await expect(page.getByTestId("mensagens-v29-conversa").first()).toHaveAttribute("aria-current", "true");

    const real = await rgba(await quadro.screenshot({ animations: "disabled" }));
    const base = await rgba(`${PASTA}/computador-8-1280.png`);
    expect(`${real.largura}×${real.altura}`, "o tamanho da coluna é o da captura do mockup").toBe(`${base.largura}×${base.altura}`);
    const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, []);
    test.info().annotations.push({ type: "fidelidade", description: `computador-8: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
    expect(d.fracao, `computador-8: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
  });

  test("computador-1 e computador-2: a mesma coluna, a lista da moradora e o vazio, sem a nota da lista @S29", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto("/laboratorio/prototipos/mensagens/computador-1");
    const nomes = page.getByTestId("mensagens-v29-conversa").locator("b");
    await expect(nomes).toHaveText(["Paulo Mendes", "Ana Paula Ribeiro", "Roberto Alves"], { timeout: 30_000 });
    await expect(page.getByTestId("mensagens-v29-nota")).toHaveCount(0);
    expect((await page.getByTestId("mensagens-v29-lista").boundingBox())!.width).toBe(360);
    await page.goto("/laboratorio/prototipos/mensagens/computador-2");
    await expect(page.getByTestId("mensagens-v29-vazio")).toContainText(TEXTOS_LISTA_V29.vazioTitulo, { timeout: 30_000 });
    expect((await page.getByTestId("mensagens-v29-vazio").boundingBox())!.width).toBe(360);
  });

  test("abrir outra conversa muda a aberta; o filtro que a esconde abre a primeira que se vê (computador-8) @S29", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto("/laboratorio/prototipos/mensagens/computador-8");
    const conversas = page.getByTestId("mensagens-v29-conversa");
    await expect(conversas).toHaveCount(3, { timeout: 30_000 });
    await conversas.nth(1).click();
    await expect(conversas.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(conversas.nth(0)).not.toHaveAttribute("aria-current", "true");
    await page.getByTestId("mensagens-v29-filtro-perguntas").click();
    await expect(conversas).toHaveCount(1);
    await expect(conversas.first()).toHaveAttribute("aria-current", "true");
  });
});
