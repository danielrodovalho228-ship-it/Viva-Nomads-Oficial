import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { barraDoPapel } from "../fixtures/menu-unico";

// Portão de #1483 (E217) e #1484 (E190 parte 2) (Pista C, 29/10): roda no lab-crítico deste PR.
/*
  T594 — E167 (reteste do Muse, 28/10), no formato da conta do QA (inquilino1): cadastro de MORADOR com UM RASCUNHO de
  anúncio e nenhum imóvel ativo, papel morador gravado (preferred_mode = tenant, papel_ativo = morador). O T540 cobre a
  conta dona com anúncio ativo; este cobre o rascunho, que alimenta o checklist "Para publicar seu anúncio".
   1. 1280 e 390, papel morador: o Início é só do morador — sem "Para publicar seu anúncio", sem "Como proprietário",
      sem o Início do dono, sem barra lateral; abas/barra de baixo do morador.
   2. Simétrico, papel proprietário: o Início do dono, sem os blocos do morador.
  Reconferência do E167 pedida pelo Muse (31/10): rodada no lab-crítico sobre a main atual.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `mor.t594.${sufixo}@lab.vivanomads.test`, nome: "Iara Rascunho", role: "tenant" as const };
const ids: Record<string, string> = {};
const MORADOR_5 = ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"];
// Asserção alterada (barra decidida — E1404, 11/12, e E1461, 12/12): no celular a barra de baixo tinha as 5 abas do papel
// e a "Conta" no fim, com os nomes curtos. Asserção alterada (E1427, menu único, Daniel 11/12): com sessão a barra fica só
// com os 5 botões de trabalho, nomes inteiros; a Conta mora no ≡ da faixa.
const MORADOR_BAIXO = MORADOR_5;
const SAIDA = "tests/laboratorio/saida";

const papel = (preferred_mode: "tenant" | "owner", papel_ativo: "morador" | "proprietario") =>
  adm().from("profiles").update({ preferred_mode, papel_ativo }).eq("id", ids.conta);

async function abrirInicio(browser: import("@playwright/test").Browser, w: 390 | 1280): Promise<Page> {
  const page = await entrar(browser, conta.email, senha);
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  return page;
}

test.describe("T594 — E167: morador com rascunho de anúncio, Início e navegação só do papel ativo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    ids.rascunho = await criarImovelPronto(ids.conta, `Rascunho do morador t594 ${sufixo}`, { ativo: false });
    const { error } = await papel("tenant", "morador");
    if (error) throw error;
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  for (const w of [1280, 390] as const) {
    test(`${w} px — papel morador: sem checklist nem blocos de dono, navegação do morador`, async ({ browser }) => {
      const page = await abrirInicio(browser, w);
      await expect(page.getByTestId("inicio-so-morador")).toBeVisible({ timeout: 30_000 });
      // Asserção alterada (E1427, menu único, 11/12): o topo de abas do computador saiu. O papel e as abas leem-se na barra
      // de baixo (no computador, no DOM e escondida por CSS).
      if (w === 1280) {
        await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });
        await expect(barraDoPapel(page).locator("[data-rotulo]")).toHaveText(MORADOR_5);
      } else {
        const barra = page.getByRole("navigation", { name: "Navegação principal" });
        await expect.poll(async () => (await barra.locator("[data-rotulo]").allInnerTexts()).map((t) => t.trim()), { timeout: 30_000 }).toEqual(MORADOR_BAIXO);
      }
      await expect(page.getByTestId("barra-lateral")).toHaveCount(0);
      await expect(page.getByText("Para publicar seu anúncio")).toHaveCount(0);
      await expect(page.getByText("Como proprietário")).toHaveCount(0);
      await expect(page.getByTestId("inicio-proprietario")).toHaveCount(0);
      await expect(page.getByTestId("inicio-dono")).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t594-morador-${w}.png`, fullPage: true });
      await page.context().close();
    });
  }

  test("1280 e 390 — papel proprietário (simétrico): Início do dono, sem os blocos do morador", async ({ browser }) => {
    const { error } = await papel("owner", "proprietario");
    if (error) throw error;
    for (const w of [1280, 390] as const) {
      const page = await abrirInicio(browser, w);
      await expect(page.getByTestId("inicio-dono")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("inicio-so-morador")).toHaveCount(0);
      await expect(page.getByTestId("inicio-morador")).toHaveCount(0);
      await expect(page.getByText("Como morador")).toHaveCount(0);
      await expect(page.getByTestId("barra-lateral")).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t594-dono-${w}.png`, fullPage: true });
      await page.context().close();
    }
  });
});
