import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T2407 — E1454 fatia 4 (12/12): a isca de quem não está logado (quadros finais do mockup do celular). 390 e 1280.
 *   1. Sem sessão: no "O que tem por perto", as duas primeiras categorias abertas e o resto desfocado, fora do toque,
 *      com "Entrar para ver tudo" e o resumo do que está atrás; no calendário, os dias desfocados atrás de "Entrar para
 *      ver as datas". O preço total fica sempre à vista. Os "Entrar…" levam a /auth com a volta INTERNA para o anúncio
 *      e a secção de onde a pessoa saiu.
 *   2. Sem sessão: ao 3.º anúncio aberto, o cartão suave no fluxo da página (não é diálogo); "Agora não" cala-o e ele
 *      não volta no anúncio seguinte.
 *   3. Com sessão: nenhuma barreira, nenhum cartão.
 */
test.describe("T2407 — E1454 fatia 4: a isca para quem não está logado", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 45_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t2407.${sufixo}@lab.vivanomads.test`, nome: "Rui Isca", role: "owner" as const };
  const inq = { email: `inq.t2407.${sufixo}@lab.vivanomads.test`, nome: "Ines Isca", role: "tenant" as const };
  const ids: { dono?: string; inq?: string; imoveis: string[] } = { imoveis: [] };

  async function semear(imovel: string) {
    await adm().from("property_proximities").delete().eq("property_id", imovel);
    const l = (category: string, name: string, tipo: string, distancia_m: number, sort_order: number) => ({ property_id: imovel, category, name, tipo, origem: "osm", distancia_m, oculto: false, sort_order });
    const { error } = await adm().from("property_proximities").insert([
      l("transporte", "Parada de ônibus (lab)", "onibus", 90, 0),
      l("mercado", "Supermercado Bom Preço (lab)", "mercado", 300, 1),
      l("educacao", "Escola Estadual (lab)", "escola", 600, 2),
      l("saude", "Hospital Santa Clara (lab)", "hospital", 900, 3),
    ]);
    expect(error).toBeNull();
  }

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    for (const [i, nome] of ["Casa da isca", "Apartamento da isca", "Studio da isca", "Loft da isca"].entries()) {
      const id = await criarImovelPronto(ids.dono, `${nome} ${sufixo}`, { ativo: true, preco: 2800 + i * 100 });
      await semear(id);
      ids.imoveis.push(id);
    }
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono, ids.inq]);
  });

  async function abrir(p: Page, id: string) {
    await p.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("perto-categorias")).toBeVisible({ timeout: 30_000 });
  }

  /** Sem sessão: abre e espera a página (já hidratada) contar o anúncio neste aparelho. */
  async function abrirEContar(p: Page, id: string) {
    await abrir(p, id);
    await expect.poll(() => p.evaluate((i) => (window.localStorage.getItem("vn:anuncios-vistos") ?? "").includes(i), id), { timeout: 30_000 }).toBe(true);
  }

  const voltaPara = (id: string, secao: string) => `/auth?redirect=${encodeURIComponent(`/imoveis/${id}`)}#${secao}`;

  for (const w of [390, 1280]) {
    test(`1. a ${w} px, sem sessão: perto e calendário atrás do login, o preço total à vista, a volta interna`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      const id = ids.imoveis[0];
      await abrir(page, id);

      const perto = page.getByTestId("barreira-perto");
      await expect(perto).toBeVisible();
      const fechadoPerto = perto.getByTestId("barreira-fechado");
      await expect(fechadoPerto).toHaveAttribute("aria-hidden", "true");
      await expect(fechadoPerto).toHaveAttribute("inert", "");
      await expect(fechadoPerto).toHaveClass(/blur/);
      await expect(perto.getByTestId("barreira-entrar")).toHaveText("Entrar para ver tudo");
      await expect(perto.getByTestId("barreira-entrar")).toHaveAttribute("href", voltaPara(id, "localizacao"));
      await expect(perto.getByTestId("barreira-resumo")).toContainText("Atrás do login:");
      await expect(perto).toContainText("você volta exatamente aqui");
      // As duas primeiras categorias ficam abertas (fora da barreira); as outras duas, atrás dela.
      const contagem = await page.evaluate(() => {
        const cats = [...document.querySelectorAll("[data-testid^=perto-cat-]")];
        const fechadas = cats.filter((c) => c.closest("[data-testid=barreira-fechado]"));
        return { abertas: cats.length - fechadas.length, fechadas: fechadas.length };
      });
      expect(contagem).toEqual({ abertas: 2, fechadas: 2 });

      const cal = page.getByTestId("barreira-calendario");
      await expect(cal).toBeVisible();
      await expect(cal.getByTestId("barreira-entrar")).toHaveText("Entrar para ver as datas");
      await expect(cal.getByTestId("barreira-entrar")).toHaveAttribute("href", voltaPara(id, "disponibilidade"));
      await expect(cal.getByTestId("barreira-resumo")).toHaveText("Atrás do login: os dias livres e ocupados de cada mês. O preço total fica sempre à vista.");
      await expect(cal.getByTestId("barreira-fechado").locator("[data-dia]").first()).toBeAttached();
      await expect(page.getByTestId("calendario-mais-meses")).toHaveCount(0);

      // O preço total nunca fica atrás do login.
      const total = page.locator('[data-testid="composicao-total-mes"]:visible, [data-testid="total-mensal"]:visible').first();
      await expect(total).toBeVisible();
      await expect(page.locator("[data-testid=barreira-fechado] [data-testid=total-mensal], [data-testid=barreira-fechado] [data-testid=composicao-total-mes]")).toHaveCount(0);

      // O "Entrar…" leva ao /auth; depois de entrar, volta ao anúncio (caminho interno).
      await cal.getByTestId("barreira-entrar").click();
      await expect(page).toHaveURL(/\/auth\?redirect=%2Fimoveis%2F/);
    });
  }

  test("2. sem sessão: o cartão suave ao 3.º anúncio; 'Agora não' cala-o", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await abrirEContar(page, ids.imoveis[0]);
    await expect(page.getByTestId("cartao-suave")).toHaveCount(0);
    await abrirEContar(page, ids.imoveis[1]);
    await expect(page.getByTestId("cartao-suave")).toHaveCount(0);
    await abrirEContar(page, ids.imoveis[2]);
    const cartao = page.getByTestId("cartao-suave");
    await expect(cartao).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(cartao.getByTestId("cartao-suave-entrar")).toHaveAttribute("href", `/auth?redirect=${encodeURIComponent(`/imoveis/${ids.imoveis[2]}`)}`);
    await cartao.getByTestId("cartao-suave-fechar").click();
    await expect(cartao).toHaveCount(0);
    await abrirEContar(page, ids.imoveis[3]);
    await expect(page.getByTestId("cartao-suave")).toHaveCount(0);
  });

  test("3. com sessão: sem barreira e sem cartão", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await entrarNaPagina(page, inq.email, senha);
    for (const id of ids.imoveis.slice(0, 3)) await abrir(page, id);
    await expect(page.getByTestId("perto-categorias")).toContainText("Hospital Santa Clara (lab)");
    await expect(page.locator("[data-testid=barreira-fechado]")).toHaveCount(0);
    await expect(page.getByTestId("cartao-suave")).toHaveCount(0);
    await expect(page.locator("[data-dia]").first()).toBeVisible();
  });
});
