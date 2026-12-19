import { test, expect, type Page } from "@playwright/test";
import { hasAccount } from "../fixtures/accounts";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T2604 — cache da /buscar (§28, frente de desempenho). Com a cache quente:
 *  (a) o HTML nunca é guardado: visitante e morador recebem a /buscar com Cache-Control privado e no-store;
 *  (b) uma gravação na linha (negociação) chega na visita seguinte: o updated_at entra na chave da cache;
 *  (c) SEGURANÇA DAS LINHAS: um anúncio pausado (aqui, pela câmara) some na visita seguinte, sem esperar a cache.
 * (b) e (c) só no laboratório, num anúncio criado aqui e apagado no fim (reativar um anúncio pausado exige o documento
 * aprovado: pausar um anúncio da massa deixava-o pausado).
 */
const cartoes = (page: Page) => page.locator('[data-testid="card-resultado"]');
const cartao = (page: Page, id: string) => page.locator(`[data-testid="card-resultado"][data-id="${id}"]`);

test.describe("T2604 — cache da /buscar", () => {
  test.describe.configure({ mode: "serial" });

  test("(a) o HTML não é guardado: visitante e morador recebem no-store", async ({ request, browser }) => {
    const visitante = await request.get("/buscar");
    expect(visitante.status()).toBe(200);
    expect(visitante.headers()["cache-control"] ?? "").toMatch(/private/);
    expect(visitante.headers()["cache-control"] ?? "").toMatch(/no-store/);
    test.skip(!hasAccount("inquilino"), "Sem conta de teste do morador.");
    const ctx = await browser.newContext({ storageState: authFile("inquilino") });
    try {
      const page = await ctx.newPage();
      const r = await page.goto("/buscar");
      expect(r?.status()).toBe(200);
      const cc = (await r?.allHeaders())?.["cache-control"] ?? "";
      expect(cc).toMatch(/private/);
      expect(cc).toMatch(/no-store/);
    } finally {
      await ctx.close();
    }
  });

  test.describe("no laboratório, num anúncio criado aqui", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (cria e apaga um anúncio).");
    let donoId = "";
    let imovelId = "";

    test.beforeAll(async () => {
      const sufixo = novoSufixo();
      donoId = await criarConta({ email: `dono.cache.${sufixo}@lab.vivanomads.test`, nome: "Dono Cache Busca", role: "owner" }, novaSenha());
      imovelId = await criarImovelPronto(donoId, `Cache da busca ${sufixo} — laboratório`, { ativo: true });
    });
    test.afterAll(async () => {
      await apagarContas([donoId]);
    });

    test("(b) gravação na linha chega na visita seguinte (o updated_at entra na chave)", async ({ page, request }) => {
      // O cartão da busca não desenha o selo de negociação (só o nível): lê-se o dado que o servidor manda à página.
      const aceitas = async () => ((await (await request.get("/buscar")).text()).match(/aceita\\":true/g) ?? []).length;
      await page.goto("/buscar");
      await expect(cartao(page, imovelId)).toBeVisible({ timeout: 15_000 });
      await aceitas();
      const base = await aceitas(); // quente, com o anúncio a não negociar
      const sim = await adm().from("properties").update({ negociacao: { aceita: true, itens: [], descontos: [] } }).eq("id", imovelId);
      if (sim.error) throw new Error(sim.error.message);
      expect(await aceitas(), "a visita seguinte já traz a negociação nova").toBe(base + 1);
    });

    test("(c) SEGURANÇA DAS LINHAS: anúncio pausado pela câmara some na visita seguinte, com a cache quente", async ({ page }) => {
      await page.goto("/buscar");
      await page.goto("/buscar"); // segunda visita: a cache dos enriquecimentos está quente
      await expect(cartao(page, imovelId)).toBeVisible({ timeout: 15_000 });
      const up = await adm().from("properties").update({ status: "paused", pausa_motivo: "camera" }).eq("id", imovelId);
      if (up.error) throw new Error(`Pausa falhou: ${up.error.message}`);
      await page.goto("/buscar");
      await expect(cartoes(page).first()).toBeVisible({ timeout: 15_000 });
      await expect(cartao(page, imovelId)).toHaveCount(0);
    });
  });
});
