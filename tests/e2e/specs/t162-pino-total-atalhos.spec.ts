import { test, expect, type Page } from "@playwright/test";

/**
 * T162 — ordem 544b148a: pino do mapa = total do cartão (também com filtro), cada atalho de preço/categoria
 * da home leva a tantos resultados quanto anuncia, e nenhuma caixinha de comparar fica sob a barra fixa. Público, 390 e 1280 px.
 */
const brl = (t: string) => Number((t.match(/R\$\s*([\d.]+)/)?.[1] ?? "0").replace(/\./g, ""));

async function pinoIgualCartao(page: Page) {
  const pinos = page.getByTestId("pin-mapa");
  test.skip((await pinos.count()) === 0, "mapa não desenhou pinos neste ambiente");
  const ids = await pinos.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id ?? ""));
  let conferidos = 0;
  for (const id of ids) {
    const cartao = page.locator(`[data-testid="card-resultado"]:has(a[href="/imoveis/${id}"])`).first();
    if ((await cartao.count()) === 0) continue;
    // Asserção alterada (E1358, 07/12): o cartão mostra só o total da estadia ("R$ Y" + "por N meses"); o pino
    // mostra o total do MÊS. Mesma fonte: pino × N = Y (o cartão arredonda ao real).
    const total = brl(await cartao.getByTestId("cartao-preco-total").innerText());
    const meses = Number((await cartao.getByTestId("cartao-preco-rotulo").innerText()).match(/por (\d+) m[eê]s/)?.[1] ?? NaN);
    expect(meses, `meses do cartão ${id}`).toBeGreaterThan(0);
    const pino = brl(await page.locator(`[data-testid="pin-mapa"][data-id="${id}"]`).first().innerText());
    expect(Math.abs(pino * meses - total), `pino do imóvel ${id} × ${meses}`).toBeLessThanOrEqual(1);
    conferidos++;
  }
  expect(conferidos).toBeGreaterThan(0);
}

for (const largura of [390, 1280]) {
  test.describe(`T162 — pino × cartão e atalhos (${largura} px)`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("pino mostra o mesmo total do cartão, sem e com filtro", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await pinoIgualCartao(page);
      await page.goto("/buscar?preco=3500", { waitUntil: "networkidle" });
      await pinoIgualCartao(page);
    });

    test("cada atalho da home: contagem anunciada = resultados na /buscar", async ({ page }) => {
      test.setTimeout(180_000); // vários atalhos, um carregamento da /buscar cada (lab: 45 s estourava)
      await page.goto("/", { waitUntil: "networkidle" });
      const atalhos = page.locator('a[href^="/buscar?"]').filter({ hasText: /\d+ imóve/ });
      const n = await atalhos.count();
      test.skip(n === 0, "home sem atalhos com contagem");
      const alvos: { href: string; qtd: number }[] = [];
      for (let i = 0; i < n; i++) {
        const a = atalhos.nth(i);
        const qtd = Number(((await a.innerText()).match(/(\d+) imóve/) ?? [])[1]);
        alvos.push({ href: (await a.getAttribute("href"))!, qtd });
      }
      for (const { href, qtd } of alvos) {
        expect(qtd, href).toBeGreaterThan(0);
        await page.goto(href, { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("card-resultado"), href).toHaveCount(qtd, { timeout: 20_000 });
      }
    });

    test("parâmetro desconhecido é ignorado, sem chip fantasma", async ({ page }) => {
      await page.goto("/buscar?parametro_que_nao_existe=1", { waitUntil: "networkidle" });
      // E82-A: sem chips de filtro ativo — nenhuma pílula com valor e "Mais filtros" sem "(N)".
      // Asserção alterada (E1390, 10/12): as pílulas Datas/Local/Tipo/Preço/Nível/Ordenar viraram a barra (local e linha
      // de resumo) e as seções da folha "Filtros". Sem chip fantasma = barra sem local, resumo "Adicionar datas •
      // Adicionar preço", Quartos e Pets desligados e o selo do botão Filtros com data-n "0".
      await expect(page.getByTestId("barra-local")).toHaveAttribute("data-valor", "");
      // Asserção alterada (E1397, 11/12): o resumo da barra segue o app real — "·" entre as partes e "Adicionar orçamento".
      await expect(page.getByTestId("barra-resumo")).toHaveText("Adicionar datas · Adicionar orçamento");
      await expect(page.getByTestId("pilula-quartos")).toHaveAttribute("data-valor", "");
      await expect(page.getByTestId("pilula-pets")).toHaveAttribute("aria-checked", "false");
      await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "0");
      await expect(page.getByTestId("card-resultado").first()).toBeVisible();
      // Asserção alterada (E1390, 10/12): na folha, nenhuma seção (Preço, Tipo, Só na Viva com o Nível, Ordenar…) com
      // "(N)" ligado no título.
      await page.getByTestId("pilula-mais").click();
      const secoes = page.getByTestId("painel-filtros").locator('[data-testid^="secao-"][data-testid$="-abrir"]');
      await expect(secoes.first()).toBeVisible();
      for (const t of await secoes.allInnerTexts()) expect(t, `seção "${t}" sem filtro ligado`).not.toMatch(/\(\d+\)/);
    });

    test("com itens marcados, nenhuma caixinha de comparar fica sob a barra fixa", async ({ page }) => {
      // Asserção alterada (Pista 3, ORDEM-DUET-2304): a regra decidida é a E1389 — sobre a foto do cartão vivem o nível,
      // o coração e a pílula "Comparar" (excepção nomeada à regra E1358 "só o nível e o coração", aprovada pelo Daniel três
      // vezes em 10/12/2026 e provada ao vivo pelo Gerente no mesmo dia: 15/15 cartões com a pílula e a comparação a
      // funcionar). A asserção antiga da E1358 (nenhum marcar-comparar na /buscar) chocava com a pílula reposta no PR 4487
      // e deixou a t162 vermelha na main. A trava continua a apanhar o que a regra proíbe de verdade: qualquer OUTRO
      // elemento sobre a foto e a pílula fora do canto inferior esquerdo. E, como sempre, nada marcado fica sob a barra fixa.
      await page.goto("/buscar", { waitUntil: "networkidle" });
      const cartoes = page.getByTestId("cartao-imovel");
      await expect(cartoes.first()).toBeVisible();
      const nCartoes = await cartoes.count();
      expect(nCartoes, "pelo menos dois cartões para comparar").toBeGreaterThanOrEqual(2);
      // Uma pílula por cartão; sem nada marcado, a faixa "Comparar (N)" não aparece.
      await expect(page.getByTestId("marcar-comparar")).toHaveCount(nCartoes);
      await expect(page.getByTestId("barra-comparar")).toHaveCount(0);

      // Sobre a foto, só o permitido; a pílula no canto inferior esquerdo, sem chegar ao centro da foto.
      const achados = await cartoes.evaluateAll((cs) => {
        const out: string[] = [];
        const corta = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
        cs.forEach((c, i) => {
          const foto = c.querySelector('[data-testid="cartao-foto"]');
          if (!foto) return void out.push(`cartão ${i}: sem foto`);
          const f = foto.getBoundingClientRect();
          // Camada da imagem: o filho da foto que a cobre INTEIRA (o mosaico ou o marcador sem foto) — um selo novo posto
          // dentro da foto não a cobre e é apanhado. E os três permitidos: nível, coração e pílula Comparar.
          const camada = [...foto.children].filter((e) => {
            const r = e.getBoundingClientRect();
            return e.getAttribute("data-testid") !== "selos-foto" && r.width >= f.width - 1 && r.height >= f.height - 1;
          });
          const permitidos = [
            ...camada,
            c.querySelector('[data-testid="card-nivel"]'),
            c.querySelector('[data-testid="selos-foto-canto-coracao"]'), // só o espaço reservado ao coração (vazio)
            c.querySelector('[data-testid="coracao"]')?.parentElement ?? null,
            c.querySelector('[data-testid="marcar-comparar"]'),
          ].filter(Boolean) as Element[];
          // Contentores que só posicionam (sem pintar nada próprio): o próprio cartão, o link, a foto e as camadas
          // transparentes do nível e da pílula.
          const contentores = new Set<Element>([c, foto, ...[...c.querySelectorAll('[data-testid="selos-foto"], [data-testid="cartao-comparar-area"]')]]);
          c.querySelectorAll('[data-testid="cartao-comparar-area"] > *').forEach((e) => contentores.add(e));
          c.querySelectorAll(":scope > a, :scope > div").forEach((e) => e.contains(foto) && contentores.add(e));
          for (const el of c.querySelectorAll("*")) {
            if (contentores.has(el) || permitidos.some((p) => p === el || p.contains(el))) continue;
            const st = getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) continue;
            if (corta(el.getBoundingClientRect(), f)) out.push(`cartão ${i}: ${el.tagName.toLowerCase()}[${el.getAttribute("data-testid") ?? el.className}] sobre a foto`);
          }
          const pil = c.querySelector('[data-testid="pilula-comparar"]')?.getBoundingClientRect();
          const alvo = c.querySelector('[data-testid="marcar-comparar"]')?.getBoundingClientRect();
          if (!pil || !alvo) return void out.push(`cartão ${i}: sem a pílula Comparar`);
          if (pil.left < f.left - 0.5 || pil.right > f.right + 0.5 || pil.top < f.top - 0.5 || pil.bottom > f.bottom + 0.5) out.push(`cartão ${i}: pílula fora da foto`);
          if (pil.left - f.left > 16 || f.bottom - pil.bottom > 16) out.push(`cartão ${i}: pílula fora do canto inferior esquerdo`);
          if (alvo.right >= f.left + f.width / 2 || pil.top <= f.top + f.height / 2) out.push(`cartão ${i}: pílula chega ao centro da foto`);
        });
        return out;
      });
      expect(achados, "sobre a foto só nível, coração e pílula Comparar (E1389)").toEqual([]);

      // Com itens marcados (as pílulas dos dois primeiros cartões), nada de comparar fica sob a barra fixa.
      const descoberto = (loc: ReturnType<Page["getByTestId"]>) =>
        loc.evaluate((el) => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const r = el.getBoundingClientRect();
          const alvo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !!alvo && el.contains(alvo);
        });
      for (const i of [0, 1]) {
        const pilula = page.getByTestId("marcar-comparar").nth(i);
        await pilula.click();
        await expect(pilula).toHaveAttribute("aria-pressed", "true");
      }
      await expect(page.getByTestId("barra-comparar").getByTestId("comparar-abrir")).toHaveText("Comparar (2)");
      for (const i of [0, 1]) expect(await descoberto(page.getByTestId("marcar-comparar").nth(i)), `pílula ${i + 1} marcada sob a barra fixa`).toBe(true);
      expect(await descoberto(page.getByTestId("barra-comparar").getByTestId("comparar-abrir")), "Comparar (2) sob a barra fixa").toBe(true);

      // A entrada do comparativo na página do anúncio (E1358) segue descoberta. A seleção é UMA só no aparelho (E1389):
      // limpa-se antes, para os dois anúncios entrarem marcados.
      await page.getByTestId("barra-comparar").getByTestId("comparar-limpar").click();
      await expect(page.getByTestId("barra-comparar")).toHaveCount(0);
      for (const id of ["ube-001", "ube-002"]) {
        await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
        await page.getByTestId("comparar-anuncio-marcar").click();
        await expect(page.getByTestId("comparar-anuncio-marcar")).toHaveAttribute("aria-pressed", "true");
      }
      await expect(page.getByTestId("comparar-anuncio-abrir")).toBeVisible();
      expect(await descoberto(page.getByTestId("comparar-anuncio-marcar")), "marcar sob a barra fixa").toBe(true);
      expect(await descoberto(page.getByTestId("comparar-anuncio-abrir")), "Comparar (2) sob a barra fixa").toBe(true);
    });
  });
}
