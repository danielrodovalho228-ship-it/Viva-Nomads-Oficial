import { test, expect } from "@playwright/test";

/*
  T2238 — E1297 perna B (RELATORIO-Z-005): a prévia de partilha de um anúncio de exemplo não pode parecer oferta real.
  Visitante, na página de um exemplo (ube-003, o caso do relatório). Decisões do coordenador (ORDEM-DUET-1760):
  o título da aba e o de partilha começam por "Anúncio de exemplo · ", a descrição de partilha por "Anúncio de exemplo. ";
  a imagem declarada responde como imagem e tem o texto alternativo do exemplo; a página fica fora do Google.
*/
const ROTAS = ["/imoveis/ube-003", "/imoveis/ube-001"] as const;

test.describe("T2238 — E1297: a prévia do anúncio de exemplo diz que é exemplo", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const rota of ROTAS) {
    test(`${rota}: título, descrição e imagem de partilha`, async ({ page, request }) => {
      test.setTimeout(90_000);
      const resp = await page.goto(rota, { waitUntil: "domcontentloaded" });
      expect(resp?.status()).toBe(200);
      const meta = async (sel: string) => (await page.locator(sel).first().getAttribute("content", { timeout: 30_000 })) ?? "";

      expect(await meta('meta[property="og:title"]')).toMatch(/^Anúncio de exemplo · /);
      await expect(page).toHaveTitle(/^Anúncio de exemplo · /);
      expect(await meta('meta[property="og:description"]')).toMatch(/^Anúncio de exemplo\. Imóvel mobiliado em /);
      expect(await meta('meta[name="twitter:title"]')).toMatch(/^Anúncio de exemplo · /);
      expect(await meta('meta[name="twitter:description"]')).toMatch(/^Anúncio de exemplo\. /);
      expect(await meta('meta[property="og:image:alt"]')).toBe("Foto ilustrativa de um anúncio de exemplo da Viva Nomads");
      expect(await meta('meta[name="robots"]')).toMatch(/noindex/);

      const imagem = await meta('meta[property="og:image"]');
      expect(imagem).toContain(`${rota}/opengraph-image`);
      const r = await request.get(new URL(imagem, page.url()).toString());
      expect(r.status()).toBe(200);
      expect(r.headers()["content-type"]).toContain("image/png");
    });
  }
});
