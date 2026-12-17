import { test, expect, type Page } from "@playwright/test";

/*
  T2060 — E733 (Pista 3; autorizado pelo Gerente em 17/11) @E733 @ao-vivo-seguro
  Regra (correção #3433, medida pelo QA nas rodadas 01:30, 05:30, 07:00 e 14:15 de 09/11): em /buscar, com o contador
  "Mais filtros (1)" ou "(2)", o "Mapa" NÃO é empurrado para fora da tela — quebra para a linha seguinte se preciso,
  inteiro e tocável. "Mais filtros", "Ordenar" e "Mapa" ficam dentro da tela; a página não rola de lado. Tudo a 320,
  360, 390 e 1280 px. O anúncio diz "Ver o caminho para morar" (nunca o antigo "Ver o caminho de reserva").
  É a trava de regressão que falta para fechar o item. Visitante, só leitura.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const LARGURAS = [320, 360, 390, 1280];
// Asserção alterada (E1390, 10/12): o "Mais filtros" virou o botão redondo "Filtros" (só ícone + selo): o contador mora
// no data-n e no nome acessível ("Filtros (N ligados)"), não mais no texto.
const ESTADOS = [
  { nome: "sem filtro", query: "", n: "0", rotulo: /^Filtros$/ },
  { nome: "1 filtro", query: "&pet=1", n: "1", rotulo: /^Filtros \(1 ligado\)$/ },
  { nome: "2 filtros", query: "&pet=1&garantia=caucao", n: "2", rotulo: /^Filtros \(2 ligados\)$/ },
];

async function dentroDaTela(page: Page, testId: string, largura: number) {
  const el = page.getByTestId(testId).first();
  await expect(el, `${testId} visível`).toBeVisible();
  const caixa = await el.boundingBox();
  expect(caixa, `${testId} com caixa`).not.toBeNull();
  expect(caixa!.x, `${testId}: borda esquerda dentro da tela`).toBeGreaterThanOrEqual(0);
  expect(caixa!.x + caixa!.width, `${testId}: borda direita dentro da tela (${largura} px)`).toBeLessThanOrEqual(largura);
  // Tocável: o ponto do meio do botão é o próprio botão (ou algo dentro dele), não outra coisa por cima.
  const tocavel = await el.evaluate((n) => {
    const r = n.getBoundingClientRect();
    const alvo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!alvo && (alvo === n || n.contains(alvo));
  });
  expect(tocavel, `${testId} tocável`).toBe(true);
}

for (const largura of LARGURAS) {
  for (const estado of ESTADOS) {
    test(`T2060 — E733: a ${largura} px, ${estado.nome}, o Mapa fica dentro da tela e a busca não rola de lado @E733 @ao-vivo-seguro`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura >= 1024 ? 900 : 800 });
      const r = await page.goto(`/buscar?local=Uberl%C3%A2ndia${estado.query}`, { waitUntil: "domcontentloaded" });
      expect(r?.status()).toBe(200);
      const mais = page.getByTestId("pilula-mais").first();
      await expect(mais).toBeVisible({ timeout: 30_000 });
      // O contador vem da URL lida no cliente: espera o rótulo do estado.
      // Asserção alterada (E1390, 10/12): o contador do botão redondo "Filtros" é o data-n e o aria-label (sem texto visível).
      await expect(mais).toHaveAttribute("data-n", estado.n, { timeout: 30_000 });
      await expect(mais).toHaveAttribute("aria-label", estado.rotulo);

      await dentroDaTela(page, "pilula-mais", largura);
      // Asserção alterada (E1390, 10/12): o "Ordenar" saiu da fila (mora na folha Filtros); os vizinhos do contador na
      // fila agora são a pílula "Quartos e banheiros" e o interruptor Pets — dentro da tela e tocáveis.
      await dentroDaTela(page, "pilula-quartos", largura);
      await dentroDaTela(page, "pilula-pets", largura);
      // Asserção alterada (E1373, 09/12): abaixo do lg o mapa abre pela pílula flutuante "Mapa | N imóveis"; a pílula Mapa da fila é só do computador.
      if (largura >= 1024) await dentroDaTela(page, "pilula-mapa", largura);
      else {
        await expect(page.getByTestId("pilula-mapa")).toBeHidden();
        // Pista 3 (mordida de 0c233a960): sem imóveis ("Nenhum imóvel com estes filtros", como no laboratório com
        // pet=1) a pílula não existe (E1373: só com pelo menos 1 imóvel); com imóveis, fica dentro da tela.
        await expect(page.getByTestId("titulo-busca")).toBeVisible({ timeout: 30_000 });
        const vazia = /^Nenhum imóvel/.test((await page.getByTestId("titulo-busca").innerText()).trim());
        if (vazia) await expect(page.getByTestId("pilula-mapa-flutuante")).toHaveCount(0);
        else {
          // Asserção alterada (E1405, achado do Daniel no uso real, 11/12; trava t2393): na carga a pílula fica escondida
          // enquanto tapar o primeiro cartão e volta assim que ele passa. Rola-se o primeiro cartão para fora (como a
          // t2393 e a t2359) e só então se mede — a mesma regra: inteira, dentro da tela e tocável.
          const cartao = await page.getByTestId("card-resultado").first().boundingBox();
          if (cartao) await page.evaluate((fim) => window.scrollBy(0, Math.ceil(fim)), cartao.y + cartao.height);
          await expect(page.getByTestId("pilula-mapa-flutuante").first()).toHaveAttribute("data-escondida", "0");
          await dentroDaTela(page, "pilula-mapa-flutuante", largura);
        }
      }

      const lateral = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(lateral, `/buscar rola ${lateral} px de lado a ${largura} px`).toBeLessThanOrEqual(0);
    });
  }

  test(`T2060 — E733: a ${largura} px o anúncio diz Ver o caminho para morar @E733 @ao-vivo-seguro`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura >= 1024 ? 900 : 800 });
    const r = await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    expect(r?.status()).toBe(200);
    await expect(page.getByText("Ver o caminho para morar").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Ver o caminho de reserva")).toHaveCount(0);
  });
}
