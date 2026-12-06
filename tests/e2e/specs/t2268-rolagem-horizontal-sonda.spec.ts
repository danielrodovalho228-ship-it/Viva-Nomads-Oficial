import { test, expect } from "@playwright/test";

/*
  t2268 — Auditoria anti-IA, item 1 (PR 4354): a sonda do navegador da Pista 3, promovida a trava do PR.
  A trava de unidade lê o CSS; esta confere o que o NAVEGADOR aplica: o overflow-x calculado do html e do body é "clip"
  (nunca "hidden", que trava o WebView e solta o sticky) e, com uma sonda de 3000 px injetada na página, a página não rola
  de lado. Morde o que a leitura do CSS deixa passar: uma regra posterior que desfaz o clip, a regra presa num @media que
  não vale, ou o clip só num dos dois.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PAGINAS = ["/", "/buscar", "/para-proprietarios", "/como-funciona"];

for (const largura of [320, 390, 1280]) {
  for (const rota of PAGINAS) {
    test(`t2268: ${rota} a ${largura}px — html e body com overflow-x clip, e a sonda larga não faz rolar de lado`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto(rota);
      const r = await page.evaluate(() => {
        const sonda = document.createElement("div");
        sonda.setAttribute("data-sonda", "t2268");
        sonda.textContent = "sonda";
        sonda.style.cssText = "position:relative;width:3000px;height:1px";
        document.body.appendChild(sonda);
        const antes = window.scrollX;
        window.scrollTo(2000, window.scrollY);
        const depois = window.scrollX;
        window.scrollTo(antes, window.scrollY);
        return {
          html: getComputedStyle(document.documentElement).overflowX,
          body: getComputedStyle(document.body).overflowX,
          rolou: depois,
          larguraRolavel: document.scrollingElement!.scrollWidth - window.innerWidth,
        };
      });
      expect(r.html, "overflow-x do html").toBe("clip");
      expect(r.body, "overflow-x do body").toBe("clip");
      expect(r.rolou, "a página rolou de lado com a sonda").toBe(0);
      expect(r.larguraRolavel, "largura rolável além do ecrã").toBeLessThanOrEqual(0);
    });
  }
}
