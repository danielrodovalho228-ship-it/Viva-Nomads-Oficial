import { test, expect } from "@playwright/test";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T742 — PUBLICO-A (desenho aprovado em 24/10): o topo público continua Imóveis · Anunciar · Empresas + "Fale com a
  Viva" em texto + "Entrar" como único botão cheio, a 1280 e 390. O globo PT/EN fica atrás da chave SELETOR_IDIOMA:
  desligada (padrão), nada muda; ligada, o português vem marcado e o inglês aparece "em breve", sem poder ser escolhido.
*/
const SAIDA = "tests/laboratorio/saida";
const LIGADA = process.env.NEXT_PUBLIC_SELETOR_IDIOMA === "on";

test.describe("T742 — PUBLICO-A: topo público e o globo PT/EN atrás da chave", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  // Asserção alterada (E1404, 11/12): sem a barra do topo no celular (< 768 px), o menu ☰ vive do tablet (768–1023 px) para cima; a 390 px os mesmos destinos moram no rodapé e o Entrar na barra de baixo (T2389).
  // Antes: [1280, 390].
  for (const largura of [1280, 768] as const) {
    test(`${largura} px: 3 destinos, Fale com a Viva em texto, Entrar único botão cheio; globo só com a chave`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 768 ? 844 : 900 } });
      const p = await ctx.newPage();
      await p.goto("/", { waitUntil: "domcontentloaded" });
      const topo = p.getByTestId("topo-publico");
      if (largura === 768) await topo.getByTestId("nav-menu").click();
      const area = largura === 768 ? topo.getByTestId("nav-menu-lista") : topo;
      // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): "Parceiros" sai do menu público; entra "Para avaliadores".
      for (const nome of ["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", "Fale com a Viva"]) await expect(area.getByRole("link", { name: nome, exact: true })).toBeVisible();
      // L-072 (07/12): "Para proprietários" volta ao topo no lugar de "Anunciar" (mudança declarada); "Para parceiros" segue fora.
      for (const fora of ["Anunciar", "Para parceiros"]) await expect(area.getByRole("link", { name: fora, exact: true })).toHaveCount(0);
      await expect(area.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();

      const globo = topo.getByTestId(largura === 768 ? "seletor-idioma-celular" : "seletor-idioma");
      if (!LIGADA) {
        await expect(globo).toHaveCount(0);
      } else {
        await expect(globo).toBeVisible();
        const id = largura === 768 ? "seletor-idioma-celular" : "seletor-idioma";
        if (largura === 1280) await globo.click();
        await expect(topo.getByTestId(`${id}-pt`)).toHaveAttribute("aria-checked", "true");
        await expect(topo.getByTestId(`${id}-en`)).toHaveAttribute("aria-disabled", "true");
        await expect(topo.getByTestId(`${id}-en`)).toContainText("em breve");
      }
      await p.screenshot({ path: `${SAIDA}/t742-topo-${LIGADA ? "ligada" : "desligada"}-${largura}.png` });
      await ctx.close();
    });
  }
});
