import { test, expect } from "@playwright/test";
import { CLASSES, escutarImagens, varrerPagina, type Classe } from "../fixtures/varredura-pagina";

/*
  T732 — conformidade visual da BUSCA (passada final, 30/10), a 1280 e 390:
   - a 390, "R$ 0 de taxa para você" fica numa linha própria, sem o "·" solto no começo da linha (antes, quebrava
     a linha começando pelo separador); a 1280, segue na linha da contagem com o "·";
   - a varredura do protocolo (seis classes) limpa.
*/
const SAIDA = "tests/laboratorio/saida";

test.describe("T732 — conformidade da busca", () => {
  for (const largura of [1280, 390] as const) {
    test(`${largura} px: complemento da contagem sem separador solto; varredura limpa`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      const p = await ctx.newPage();
      const respostas = escutarImagens(p);
      await p.goto("/buscar", { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1417, 13/12): a Sugestão A tirou o complemento da taxa da busca (fica no resumo do anúncio); a linha da
      // contagem fica só com a contagem, sem separador solto em largura nenhuma.
      await expect(p.getByTestId("titulo-busca")).toBeVisible({ timeout: 30_000 });
      await expect(p.getByTestId("complemento-busca")).toHaveCount(0);
      expect((await p.getByTestId("linha-contagem").innerText()).trim()).not.toMatch(/^·|·$/);
      await p.screenshot({ path: `${SAIDA}/t732-busca-${largura}.png` });
      await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const achados = await varrerPagina(p, respostas);
      for (const k of Object.keys(CLASSES) as Classe[]) expect.soft(achados[k], `busca ${largura} — ${CLASSES[k]}`).toEqual([]);
      await ctx.close();
    });
  }
});
