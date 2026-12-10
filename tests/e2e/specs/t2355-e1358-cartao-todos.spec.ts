import { test, expect } from "@playwright/test";

/*
  T2355 — E1358 reaberto (decisão directa do Daniel, 09/12): o cartão novo em TODOS os anúncios da /buscar, seja qual
  for o número de fotos. Visitante, 390 e 1280, sobre os 15 anúncios de exemplo (8 deles com 2 fotos).
    • todo cartão com foto é o mosaico; nenhum tem faixa que rola, pontos ou setas (nem ao passar o rato);
    • com 2 fotos: 1 grande (2/3) + 1 ao lado, as duas na altura toda da área da foto;
    • com 3+: 1 grande + 2 pequenas empilhadas;
    • continua: nível e coração sobre a foto, "Anúncio de exemplo" como 1.ª linha de texto, um preço total verde;
      sem "Comparar" e sem linha de limpezas no cartão.
*/
test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — /buscar: o cartão novo nos 15 exemplos, os de 2 fotos incluídos`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
    const cartoes = page.getByTestId("grade-resultados").getByTestId("cartao-imovel");
    await expect(cartoes.first()).toBeVisible({ timeout: 25_000 });
    // Pista 3 (mordida de b3b0fb3db): com base de dados (laboratório, produção com anúncios reais) a busca mostra os
    // anúncios reais além dos 15 exemplos — conta-se os exemplos à parte e mede-se TODOS os cartões.
    const exemplos = cartoes.filter({ has: page.getByTestId("cartao-selo-exemplo") });
    await expect(exemplos).toHaveCount(15, { timeout: 25_000 });
    if (largura === 1280) await cartoes.nth(3).hover(); // as setas antigas apareciam ao passar o rato

    const medidas = await cartoes.evaluateAll((els) =>
      els.map((el) => {
        const area = el.querySelector('[data-testid="cartao-foto"]')!.getBoundingClientRect();
        const mosaico = el.querySelector<HTMLElement>('[data-testid="cartao-mosaico"]');
        const telhas = mosaico ? [...mosaico.children].map((c) => c.getBoundingClientRect()) : [];
        return {
          titulo: el.querySelector('[data-testid="cartao-titulo"]')?.textContent ?? "",
          n: mosaico?.dataset.fotosMosaico ?? null,
          // Pista 3 (lab-critico de 1e7e77caf): a foto lê-se na MESMA fotografia do DOM que o mosaico. Com duas leituras, um
          // anúncio real criado ou apagado no meio (a t2157 corre em paralelo) desalinhava os índices e dava falso vermelho.
          // Pista 3 (ORDEM-DUET-2288): a foto que não carregou (E323, "Foto indisponível" no lugar do <img>) continua a
          // ser foto do anúncio — o mosaico fica. Sem isto, o anúncio da t2157 apanhado a meio (fotos já fora do
          // armazenamento) dava falso vermelho a 1280. Reproduzido no lab: mosaico 3, três "falhou", zero <img>.
          temFoto: !!el.querySelector('[data-testid="cartao-foto"] img, [data-testid="cartao-foto"] [data-foto-estado="falhou"]'),
          area: { w: area.width, h: area.height },
          telhas: telhas.map((r) => ({ x: r.left - area.left, y: r.top - area.top, w: r.width, h: r.height })),
          carrossel: el.querySelectorAll('[data-fotos], [data-testid="cartao-pontos"], [aria-label="Próxima foto"], [aria-label="Foto anterior"]').length,
          rola: [...el.querySelectorAll<HTMLElement>("*")].some((x) => /auto|scroll/.test(getComputedStyle(x).overflowX)),
          nivel: !!el.querySelector('[data-testid="card-nivel"]'),
          coracao: !!el.querySelector('[data-testid="favorito"], button[aria-pressed]'),
          primeiraLinha: el.querySelector('[data-testid="cartao-texto"]')?.firstElementChild?.getAttribute("data-testid"),
          precos: el.querySelectorAll('[data-testid="cartao-preco-total"]').length,
          // Asserção alterada (E1389, 10/12 — decisão do Gerente): a pílula Comparar vive sobre a foto; o texto conferido é o do link.
          textoTodo: el.querySelector("a")?.textContent ?? "",
        };
      }),
    );

    const dosExemplos = medidas.filter((m) => m.primeiraLinha === "cartao-selo-exemplo");
    expect(dosExemplos.length, "os 15 exemplos").toBe(15);
    expect(dosExemplos.filter((m) => m.n === "2").length, "os 8 exemplos de 2 fotos").toBe(8);
    expect(dosExemplos.filter((m) => m.n === "3").length, "os 7 exemplos de 3+ fotos").toBe(7);
    // Cartão sem foto (marcador) não tem mosaico; todos os outros têm.
    for (const m of medidas) expect(m.n === null, `${largura} "${m.titulo}": com foto ⇔ mosaico`).toBe(!m.temFoto);
    for (const m of medidas) {
      const id = `${largura} "${m.titulo}"`;
      expect(m.carrossel, `${id}: sem carrossel, pontos ou setas`).toBe(0);
      expect(m.rola, `${id}: nada rola de lado`).toBe(false);
      // O nível é dado do anúncio (os exemplos têm; um anúncio real pode não ter).
      if (dosExemplos.includes(m)) expect(m.nivel, `${id}: nível sobre a foto`).toBe(true);
      expect(m.coracao, `${id}: coração`).toBe(true);
      if (dosExemplos.includes(m)) expect(m.primeiraLinha, `${id}: "Anúncio de exemplo" na 1.ª linha`).toBe("cartao-selo-exemplo");
      expect(m.precos, `${id}: um preço total`).toBe(1);
      expect(m.textoTodo, `${id}: sem Comparar nem limpezas`).not.toMatch(/Comparar|limpez/i);
      if (m.n === null) continue;
      const [g, ...resto] = m.telhas;
      expect(g.w / m.area.w, `${id}: a grande com 2/3 da largura`).toBeGreaterThan(0.6);
      expect(g.h, `${id}: a grande na altura toda`).toBeGreaterThan(m.area.h - 2);
      if (m.n === "1") {
        expect(resto.length, `${id}: 1 foto, uma telha`).toBe(0);
        expect(g.w, `${id}: a foto única na largura toda`).toBeGreaterThan(m.area.w - 2);
      } else if (m.n === "2") {
        expect(resto.length).toBe(1);
        expect(resto[0].x, `${id}: a 2.ª ao lado da grande`).toBeGreaterThan(g.x + g.w - 1);
        expect(resto[0].h, `${id}: a 2.ª na altura toda`).toBeGreaterThan(m.area.h - 2);
      } else {
        expect(resto.length).toBe(2);
        expect(resto[1].y, `${id}: as pequenas empilhadas`).toBeGreaterThan(resto[0].y + resto[0].h - 1);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `tests/laboratorio/saida/t2355-buscar-${largura}.png`, fullPage: false });
  });
}
