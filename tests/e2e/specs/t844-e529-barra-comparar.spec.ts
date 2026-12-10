import { test, expect } from "@playwright/test";

/*
  T844 — E529 (D15, QA de cliques do morador 02/11; 3ª reprova de 06/11): a barra "Comparar (2)" não flutuava sobre os
  cartões. Asserção alterada (E1358, 07/12): a caixinha e a barra "Comparar" saíram da /buscar; a entrada do comparativo
  mora na página do anúncio, como faixa NORMAL da página (sem sticky/fixed). O que se confere agora, a 1280 e 390:
   • Asserção alterada (E1389, 10/12 — decisão do Gerente): cada cartão novo tem a pílula "Comparar" SOBRE a foto, canto
     inferior esquerdo, fora do link; desde a 1.ª marca a faixa "Comparar (N)" fica ACIMA da lista (static, sem sombra,
     "Marque mais 1" até haver 2); "Limpar" desmarca tudo; o
     destino é o /comparar com os marcados; nada cobre um cartão — todo cartão segue clicável, sem rolagem lateral;
   • na página do anúncio, a entrada "Comparar (2)" fica no fluxo (position static), descoberta.
*/
for (const largura of [1280, 390] as const) {
  test.describe(`T844 — E529 (${largura}px)`, () => {
    test.use({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("pílula Comparar sobre a foto de cada cartão, faixa acima da lista, Limpar e /comparar; nada cobre os cartões", async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
      // Asserção alterada (E1389, 10/12): achado do Daniel no uso real — a caixa "Comparar" volta a cada cartão novo e a
      // faixa "Comparar (N)" volta ACIMA da lista, faixa normal da página (o comportamento provado do E529).
      await page.evaluate(() => window.localStorage.removeItem("vivanomads-comparar"));
      await page.reload({ waitUntil: "networkidle" });
      const cartoes = page.getByTestId("card-resultado");
      await expect(cartoes.first()).toBeVisible();
      const total = await cartoes.count();
      expect(total).toBeGreaterThan(2);
      await expect(page.getByTestId("marcar-comparar")).toHaveCount(total);
      await expect(page.getByTestId("barra-comparar")).toHaveCount(0);
      const caixa = (i: number) => cartoes.nth(i).getByTestId("marcar-comparar");
      // Decisão do Gerente (10/12): a pílula fica SOBRE a foto, no canto inferior esquerdo, fora do link, com toque ≥ 44,
      // sem cruzar o nível nem o coração.
      const geo = await cartoes.nth(0).evaluate((c) => {
        const r = (s: string) => c.querySelector(s)!.getBoundingClientRect();
        const b = c.querySelector('[data-testid="marcar-comparar"]')!;
        const cruza = (a: DOMRect, z: DOMRect) => a.left < z.right && z.left < a.right && a.top < z.bottom && z.top < a.bottom;
        const foto = r('[data-testid="cartao-foto"]'), pilula = r('[data-testid="pilula-comparar"]'), alvo = b.getBoundingClientRect();
        return {
          foraDoLink: !b.closest("a"),
          naFoto: pilula.left >= foto.left && pilula.right <= foto.right && pilula.top >= foto.top && pilula.bottom <= foto.bottom,
          cantoInferiorEsquerdo: pilula.left - foto.left < foto.width / 3 && foto.bottom - pilula.bottom < foto.height / 4,
          alvo: alvo.height,
          cruzaNivel: c.querySelector('[data-testid="card-nivel"]') ? cruza(pilula, r('[data-testid="card-nivel"]')) : false,
          cruzaCoracao: cruza(pilula, r('[data-testid="coracao"]')),
        };
      });
      expect(geo).toEqual({ foraDoLink: true, naFoto: true, cantoInferiorEsquerdo: true, alvo: 44, cruzaNivel: false, cruzaCoracao: false });
      await expect(caixa(0)).toHaveText("Comparar");

      // 1.ª marca → "A comparar" e a faixa já aparece, com "Marque mais 1" e o Comparar desligado (E529 por inteiro).
      await caixa(0).click();
      await expect(caixa(0)).toHaveAttribute("aria-pressed", "true");
      await expect(caixa(0)).toHaveText("A comparar");
      // Decisão do Gerente (10/12, veredito da Pista 3): no canto inferior esquerdo, a pílula (marcada ou não) NUNCA chega
      // ao centro do cartão — nem o alvo de toque. A 1280 o cartão tem ~194 px e o centro do link é onde se clica nele.
      const passaDoCentro = await page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="cartao-imovel"]')].flatMap((c) => {
          const a = c.querySelector(":scope > a")!.getBoundingClientRect();
          const b = c.querySelector('[data-testid="marcar-comparar"]')!.getBoundingClientRect();
          const meio = a.left + a.width / 2;
          return b.right >= meio - 4 ? [`${c.closest("[data-id]")?.getAttribute("data-id") ?? "?"}: alvo até ${Math.round(b.right - a.left)} px, centro a ${Math.round(meio - a.left)} px (${c.querySelector('[data-testid="marcar-comparar"]')!.getAttribute("aria-pressed")})`] : [];
        }),
      );
      expect(passaDoCentro, "a pílula Comparar não chega ao centro do cartão").toEqual([]);
      const barra = page.getByTestId("barra-comparar");
      await expect(barra).toBeVisible();
      await expect(barra).toContainText("Marque mais 1 para comparar");
      await expect(page.getByTestId("comparar-abrir")).toHaveAttribute("aria-disabled", "true");
      await caixa(1).click();
      await expect(page.getByTestId("comparar-abrir")).toHaveText("Comparar (2)");
      // Desmarcar um tira só esse.
      await caixa(1).click();
      await expect(caixa(1)).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByTestId("comparar-abrir")).toHaveText("Comparar (1)");
      await expect(caixa(0)).toHaveAttribute("aria-pressed", "true");
      await caixa(1).click();

      // A faixa: normal da página (static, sem sombra), ACIMA da lista, sem cobrir cartão nenhum.
      const pos = await barra.evaluate((el) => {
        const cs = getComputedStyle(el);
        const grade = document.querySelector('[data-testid="grade-resultados"]')!.getBoundingClientRect();
        return { position: cs.position, sombra: cs.boxShadow, fundo: el.getBoundingClientRect().bottom, grade: grade.top };
      });
      expect(pos.position).toBe("static");
      expect(pos.sombra).toBe("none");
      expect(pos.fundo, "acima da lista").toBeLessThanOrEqual(pos.grade);

      // Asserção alterada (E1358, 07/12): todo cartão segue clicável (o link do anúncio), sem nada por cima.
      const links = page.locator('[data-testid="card-resultado"] [data-testid="cartao-imovel"] > a');
      const n = await links.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) await links.nth(i).click({ trial: true, timeout: 5_000 });
      expect(await page.evaluate((l) => document.documentElement.scrollWidth - l, largura)).toBeLessThanOrEqual(1);

      // "Limpar" desmarca tudo e a faixa some; remarcados 2, o destino é o /comparar com os dois, lado a lado.
      await page.getByTestId("comparar-limpar").click();
      await expect(barra).toHaveCount(0);
      for (let i = 0; i < total; i++) await expect(caixa(i)).toHaveAttribute("aria-pressed", "false");
      await caixa(0).click();
      await caixa(1).click();
      const ids = await Promise.all([0, 1].map((i) => cartoes.nth(i).getAttribute("data-id")));
      await page.getByTestId("comparar-abrir").click();
      await page.waitForURL(/\/comparar\?comparar=/);
      expect(new URL(page.url()).searchParams.get("comparar")).toBe(ids.join(","));
      await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);

      // E1389: a seleção é uma só — a da página do anúncio parte da mesma (Limpar antes, para a próxima parte).
      await page.goto("/buscar", { waitUntil: "domcontentloaded" });
      await page.getByTestId("comparar-limpar").click();

      // A entrada do comparativo, na página do anúncio: faixa normal (static) e descoberta.
      for (const id of ["ube-001", "ube-002"]) {
        await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
        await page.getByTestId("comparar-anuncio-marcar").click();
      }
      const entrada = page.getByTestId("comparar-anuncio");
      await expect(page.getByTestId("comparar-anuncio-abrir")).toContainText("Comparar (2)");
      expect(await entrada.evaluate((e) => getComputedStyle(e).position)).toBe("static");
      const livre = await page.getByTestId("comparar-anuncio-abrir").evaluate((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        const alvo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!alvo && el.contains(alvo);
      });
      expect(livre, "Comparar (2) descoberto").toBe(true);
      await entrada.screenshot({ path: `tests/laboratorio/saida/t844-barra-${largura}.png` });
    });
  });
}
