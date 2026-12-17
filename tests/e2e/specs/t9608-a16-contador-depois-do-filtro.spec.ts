import { test, expect } from "@playwright/test";

/*
  T9608 — A16 (auditoria pública 03, 16/12): o contador da busca só aparece depois de o filtro estar aplicado; até lá, o
  carregamento. Trava: ao abrir por um atalho, o primeiro número mostrado já é o número filtrado. Um observador posto
  antes de a página carregar anota TODO texto que o título da contagem mostra; o primeiro com número tem de ser o final.
  390 e 1280; atalhos da home (atalhos-home.ts) com filtro que muda a contagem.
*/
const ATALHOS = ["/buscar?pet=1", "/buscar?quartos=3", "/buscar?preco=2500"];

for (const largura of [390, 1280] as const) {
  for (const href of ATALHOS) {
    test(`T9608 — ${href}: o primeiro número já é o filtrado (${largura} px)`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.addInitScript(() => {
        const vistos: string[] = [];
        (window as unknown as { __contagens: string[] }).__contagens = vistos;
        const anotar = () => {
          const el = document.querySelector('[data-testid="titulo-busca"]');
          const t = el?.textContent?.replace(/\s+/g, " ").trim();
          if (t && vistos[vistos.length - 1] !== t) vistos.push(t);
        };
        new MutationObserver(anotar).observe(document, { subtree: true, childList: true, characterData: true });
        document.addEventListener("DOMContentLoaded", anotar);
      });
      await page.goto(href, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("titulo-busca")).toHaveText(/^(\d+ imóve(l|is)|Nenhum imóvel)/, { timeout: 30_000 });
      await page.waitForTimeout(1500);
      const final = (await page.getByTestId("titulo-busca").innerText()).replace(/\s+/g, " ").trim();
      const vistos = await page.evaluate(() => (window as unknown as { __contagens: string[] }).__contagens);
      const comNumero = vistos.filter((t) => /^\d+ imóve|^Nenhum imóvel/.test(t));
      expect(comNumero[0], `primeiro número mostrado (${vistos.join(" → ")})`).toBe(final);
      expect(new Set(comNumero).size, `o número mudou depois de aparecer: ${vistos.join(" → ")}`).toBe(1);
    });
  }
}
