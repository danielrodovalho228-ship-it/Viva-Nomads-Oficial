import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { authFile } from "../fixtures/auth";
import { account, hasAccount } from "../fixtures/accounts";
import { abrirGrupo, abrirMenu, barraDoPapel, faixa, painelDoMenu, reporModoProprietario, seletorDeModo, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t9622 — §44 (fecho do menu, frente (a)) com as contas de teste: um teste por regra e a cura da troca silenciosa.
  Regra 1: sem modo guardado, a primeira entrada segue a intenção do cadastro (vence a atividade).
  Regra 3: o modo Proprietário guardado numa conta sem imóvel cai para Morador, com um aviso, uma vez.
  Regra 4: a conta de um papel só não vê a pílula do seletor.
  Troca silenciosa: no modo Morador, abrir uma ferramenta partilhada (Simulador) não muda o modo.
  As regras 1 e 3 mexem no perfil da própria conta pela API (a mesma escrita que o seletor faz, com a sessão dela) e
  repõem-no no fim, mesmo se o teste falhar.
*/

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const temApi = !!URL && !!ANON;

async function logado(papel: "inquilino" | "proprietario"): Promise<{ sb: SupabaseClient; id: string }> {
  const sb = createClient(URL!, ANON!, { auth: { persistSession: false } });
  const a = account(papel);
  const { data, error } = await sb.auth.signInWithPassword({ email: a.email, password: a.senha });
  if (error || !data.user) throw new Error(`Login da conta de teste falhou: ${error?.message}`);
  return { sb, id: data.user.id };
}

/** Abre o Início e espera a barra assentar no papel esperado (o perfil é lido depois da 1ª pintura). */
async function barraAssentaEm(page: Page, papel: "morador" | "proprietario"): Promise<void> {
  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
  await expect(barraDoPapel(page)).toHaveAttribute("data-papel", papel, { timeout: 30_000 });
}

test.describe("t9622 — §44 regra 4 (conta só de morador) @E44", () => {
  test.use({ storageState: authFile("inquilino") });
  test("um papel só: sem pílula, sem 'Você está como'", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await abrirMenu(page);
    await expect(seletorDeModo(page)).toHaveAttribute("data-pilula", "nao");
    await expect(painelDoMenu(page).getByRole("radiogroup")).toHaveCount(0);
    await expect(painelDoMenu(page).getByText("Você está como")).toHaveCount(0);
  });
});

test.describe("t9622 — §44 regra 3 (proprietário guardado sem imóvel) @E44", () => {
  test.skip(!temApi || !hasAccount("inquilino"), "Sem NEXT_PUBLIC_SUPABASE_URL/ANON_KEY ou conta de teste.");
  test.use({ storageState: authFile("inquilino") });
  test("cai para Morador com o aviso, e o aviso não volta", async ({ page }) => {
    const { sb, id } = await logado("inquilino");
    const imoveis = await sb.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", id);
    test.skip((imoveis.count ?? 0) > 0, "A conta de teste do morador tem imóvel: não serve para esta regra.");
    try {
      const { error } = await sb.from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", id);
      expect(error, "gravar o modo guardado sem o papel").toBeNull();
      await barraAssentaEm(page, "morador");
      await expect(page.getByTestId("aviso-modo-sem-papel")).toBeVisible({ timeout: 30_000 });
      await page.getByTestId("aviso-modo-sem-papel-ok").click();
      // A queda ficou gravada: o perfil guarda Morador e o aviso não volta.
      await expect
        .poll(async () => (await sb.from("profiles").select("preferred_mode").eq("id", id).single()).data?.preferred_mode, { timeout: 15_000 })
        .toBe("tenant");
      await barraAssentaEm(page, "morador");
      await page.waitForTimeout(3_000);
      await expect(page.getByTestId("aviso-modo-sem-papel")).toHaveCount(0);
    } finally {
      await sb.from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", id);
    }
  });
});

test.describe("t9622 — §44 regra 1 e troca silenciosa (proprietário) @E44", () => {
  test.use({ storageState: authFile("proprietario") });
  test.afterEach(async ({ page }) => {
    await reporModoProprietario(page);
  });

  test("troca silenciosa: no modo Morador, o Simulador (ferramenta partilhada) abre sem mudar o modo", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await trocarPapelPeloMenu(page, "morador");
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });
    await abrirMenu(page);
    const grupo = await abrirGrupo(page, "mensagens-ferramentas");
    await grupo.locator('[data-href="/dashboard/simulador"]').first().click();
    await expect(page).toHaveURL(/\/dashboard\/simulador/, { timeout: 30_000 });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador");
    await page.waitForTimeout(2_000);
    await expect(barraDoPapel(page), "o modo não mudou sozinho").toHaveAttribute("data-papel", "morador");
    await page.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("ferramenta-partilhada")).toHaveText("Para morador e proprietário", { timeout: 30_000 });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador");
  });

  test("regra 1: sem modo guardado, a intenção do cadastro decide (vence a atividade de dono)", async ({ page }) => {
    test.skip(!temApi, "Sem NEXT_PUBLIC_SUPABASE_URL/ANON_KEY.");
    const { sb, id } = await logado("proprietario");
    const antes = (await sb.from("profiles").select("intencao").eq("id", id).single()).data as { intencao: string[] | null } | null;
    try {
      // Sem modo guardado (nem papel ativo nem preferred_mode). A conta tem imóveis (atividade de dono), mas a intenção
      // diz "morar": a primeira entrada é Morador.
      let r = await sb.from("profiles").update({ preferred_mode: null, papel_ativo: null, intencao: ["morar"] }).eq("id", id);
      expect(r.error).toBeNull();
      await barraAssentaEm(page, "morador");
      // Intenção "anunciar": Proprietário.
      r = await sb.from("profiles").update({ preferred_mode: null, papel_ativo: null, intencao: ["anunciar"] }).eq("id", id);
      expect(r.error).toBeNull();
      await barraAssentaEm(page, "proprietario");
    } finally {
      await sb.from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario", intencao: antes?.intencao ?? null }).eq("id", id);
    }
  });
});
