import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { hasAccount } from "../fixtures/accounts";
import { authFile } from "../fixtures/auth";

/**
 * T2604 — cache da /buscar (§28, frente de desempenho). Com a cache quente:
 *  (a) o HTML nunca é guardado: visitante e morador recebem a /buscar com Cache-Control privado e no-store;
 *  (b) SEGURANÇA DAS LINHAS: um anúncio pausado (aqui, pela câmara) some na visita seguinte, sem esperar a cache;
 *  (c) uma gravação na linha (negociação) chega na visita seguinte: o updated_at entra na chave da cache.
 * Cada caso devolve a linha ao que era, mesmo quando falha.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const temEnv = !!URL && !!SERVICE;

const cartoes = (page: Page) => page.locator('[data-testid="card-resultado"]');
const cartao = (page: Page, id: string) => page.locator(`[data-testid="card-resultado"][data-id="${id}"]`);

async function primeiroCartao(page: Page, caminho = "/buscar"): Promise<string> {
  await page.goto(caminho);
  await expect(cartoes(page).first()).toBeVisible({ timeout: 15_000 });
  const id = await cartoes(page).first().getAttribute("data-id");
  if (!id) throw new Error("O cartão não tem data-id.");
  return id;
}

test.describe("T2604 — cache da /buscar", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!temEnv, "Sem URL/chave de serviço do Supabase.");
  const adm = () => createClient(URL!, SERVICE!, { auth: { persistSession: false } });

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

  test("(b) SEGURANÇA DAS LINHAS: anúncio pausado pela câmara some na visita seguinte, com a cache quente", async ({ page }) => {
    const id = await primeiroCartao(page);
    await page.goto("/buscar"); // segunda visita: a cache dos enriquecimentos está quente
    await expect(cartao(page, id)).toBeVisible();
    const sb = adm();
    const { data: antes, error } = await sb.from("properties").select("status, pausa_motivo").eq("id", id).single();
    if (error || !antes) throw new Error(`Leitura do anúncio falhou: ${error?.message}`);
    try {
      const up = await sb.from("properties").update({ status: "paused", pausa_motivo: "camera" }).eq("id", id);
      if (up.error) throw new Error(`Pausa falhou: ${up.error.message}`);
      await page.goto("/buscar");
      await expect(cartoes(page).first()).toBeVisible({ timeout: 15_000 });
      await expect(cartao(page, id)).toHaveCount(0);
    } finally {
      await sb.from("properties").update({ status: antes.status, pausa_motivo: antes.pausa_motivo }).eq("id", id);
    }
  });

  test("(c) gravação na linha chega na visita seguinte (o updated_at entra na chave)", async ({ page }) => {
    const id = await primeiroCartao(page);
    const sb = adm();
    const { data: antes, error } = await sb.from("properties").select("negociacao").eq("id", id).single();
    if (error || !antes) throw new Error(`Leitura do anúncio falhou: ${error?.message}`);
    try {
      const nao = await sb.from("properties").update({ negociacao: { aceita: false, itens: [], descontos: [] } }).eq("id", id);
      if (nao.error) throw new Error(nao.error.message);
      await page.goto("/buscar");
      await page.goto("/buscar"); // quente, com o anúncio a não negociar
      await expect(cartao(page, id)).toBeVisible({ timeout: 15_000 });
      await expect(cartao(page, id).locator('[data-testid="cartao-negocia"]')).toHaveCount(0);
      const sim = await sb.from("properties").update({ negociacao: { aceita: true, itens: [], descontos: [] } }).eq("id", id);
      if (sim.error) throw new Error(sim.error.message);
      await page.goto("/buscar"); // a visita seguinte já mostra o selo: a gravação mudou o updated_at, logo a chave
      await expect(cartao(page, id)).toBeVisible({ timeout: 15_000 });
      await expect(cartao(page, id).locator('[data-testid="cartao-negocia"]')).toHaveCount(1);
    } finally {
      await sb.from("properties").update({ negociacao: antes.negociacao }).eq("id", id);
    }
  });
});
