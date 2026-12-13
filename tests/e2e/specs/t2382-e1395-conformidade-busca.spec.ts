import { test, expect, type Page } from "@playwright/test";
import { abrirFolhaFiltros, abrirSecao } from "../fixtures/busca-folha";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2382 — E1395: os resíduos de conformidade da busca contra o mockup aprovado do E1390 (MOCKUP-E1390, passo 4). Visitante.
    1. Preço: a barra segmentada "Até 2.500 | 3.500 | 5.000 | 5.000+"; o "5.000+" leva ?precomin=5000 e a lista só tem
       imóveis de 5 mil ou mais por mês. No laboratório, com um imóvel próprio de R$ 5.600 (a base comum não tem nenhum
       de 5 mil ou mais, e aí o "5.000+" fica em cinza, como manda o E42).
    2. Rodapé da folha Filtros: "Mostrar N imóveis" por cima, "Limpar tudo" por baixo, os dois com a mesma largura toda.
    3. Ordenar: Relevância, Menor preço, Maior preço, Mais recentes.
    4. "Descreva com suas palavras" não aparece na folha Filtros; a porta da página ("Descrever o que procuro") fica.
  A 390 e a 1280.
*/
async function abrirBusca(page: Page, largura: number, q = "") {
  await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  await page.goto(`/buscar${q}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("barra-busca")).toBeVisible();
  await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
}
const sufixo = novoSufixo();
const dono = { email: `dono.e1395.${sufixo}@lab.vivanomads.test`, nome: "Caio Caro", role: "owner" as const };
let donoId: string | undefined;
test.beforeAll(async () => {
  if (!NO_LABORATORIO) return;
  donoId = await criarConta(dono, novaSenha());
  await criarImovelPronto(donoId, `Casa ampla t2382 ${sufixo}`, { ativo: true, preco: 5600 });
});
test.afterAll(async () => {
  if (donoId) await apagarContas([donoId]);
});

const reais = (t: string) => Number(t.replace(/[^\d,]/g, "").split(",")[0]);

for (const largura of [390, 1280] as const) {
  test.describe(`T2382 — E1395 a ${largura} px`, () => {
    test("1. Preço segmentado com o mínimo 5.000+", async ({ page }) => {
      test.skip(!NO_LABORATORIO, "Precisa de um imóvel de 5 mil ou mais (laboratório).");
      await abrirBusca(page, largura);
      const corpo = await abrirSecao(page, "preco");
      const barra = corpo.getByTestId("barra-preco");
      await expect(barra.getByRole("radio")).toHaveText(["Até 2.500", "3.500", "5.000", "5.000+"]);
      await corpo.getByTestId("faceta-preco-min-5000").click();
      await expect(corpo.getByTestId("faceta-preco-min-5000")).toHaveAttribute("aria-checked", "true");
      await page.getByTestId("aplicar-filtros").click();
      await expect(page).toHaveURL(/[?&]precomin=5000\b/);
      await expect(page).not.toHaveURL(/[?&]preco=/);
      await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
      const precos = await page.getByTestId("cartao-preco-total").allTextContents();
      expect(precos.length).toBeGreaterThan(0);
      for (const p of precos) expect(reais(p), p).toBeGreaterThanOrEqual(5000);
    });

    test("2. Rodapé empilhado: Mostrar por cima, Limpar tudo por baixo, a toda a largura", async ({ page }) => {
      await abrirBusca(page, largura);
      await abrirFolhaFiltros(page);
      const m = (await page.getByTestId("aplicar-filtros").boundingBox())!;
      const l = (await page.getByTestId("limpar-tudo").boundingBox())!;
      expect(m.y + m.height, "Mostrar acima de Limpar tudo").toBeLessThanOrEqual(l.y);
      expect(Math.round(m.x)).toBe(Math.round(l.x));
      expect(Math.round(m.width)).toBe(Math.round(l.width));
    });

    test("3. Ordenar na ordem do mockup", async ({ page }) => {
      await abrirBusca(page, largura);
      const corpo = await abrirSecao(page, "ordenar");
      await expect(corpo.getByRole("radio")).toHaveText(["Relevância", "Menor preço", "Maior preço", "Mais recentes"]);
    });

    test("4. Descreva uma vez só: fora da folha Filtros, na página", async ({ page }) => {
      await abrirBusca(page, largura);
      // Asserção alterada (E1417, 13/12): a Sugestão A tirou "Descrever o que procuro" da página; a folha Filtros continua sem a repetir.
      await expect(page.getByTestId("abrir-descrever")).toHaveCount(0);
      const folha = await abrirFolhaFiltros(page);
      await expect(folha.getByText("Descreva com suas palavras")).toHaveCount(0);
      await expect(page.getByTestId("folha-descreva")).toHaveCount(0);
    });
  });
}
