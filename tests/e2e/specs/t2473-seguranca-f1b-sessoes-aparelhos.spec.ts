import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2473 — Segurança F1b e F1c (estado de relance): Conta › Segurança › Sessões e aparelhos (migração 0417). Duas sessões da mesma conta (A e B):
  A vê as duas, a dela marcada "Este aparelho" e sem botões; "Não fui eu" na de B fecha-a, pede para trocar a senha e,
  depois de recarregar, só resta a de A. (B perde o acesso quando o acesso atual vence — até 2 h — por isso a spec não
  espera B sair.) Unitários: src/lib/seguranca/sessoes*.test.ts. VERMELHO PENDENTE DE LABORATÓRIO.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `sessoes.t2473.${sufixo}@lab.vivanomads.test`, nome: "Sara Sessoes", role: "tenant" as const };
const ids: Record<string, string> = {};

test.describe("T2473 — Segurança F1b: sessões e aparelhos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão, da chave de serviço e da 0417 aplicada).");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  for (const w of [1280, 390]) {
    test(`a ${w} px: a lista, este aparelho sem botões, Não fui eu fecha a outra`, async ({ browser }) => {
      const a = await entrar(browser, conta.email, senha);
      const b = await entrar(browser, conta.email, senha);
      await b.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await a.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await a.goto("/dashboard/conta/seguranca", { waitUntil: "domcontentloaded" });
      const painel = a.getByTestId("sessoes-aparelhos");
      await expect(painel.locator("li")).toHaveCount(2, { timeout: 20_000 });
      // F1c: o estado de relance no topo conta a outra sessão e pede atenção.
      await expect(a.getByTestId("relance-sessoes")).toContainText("Este e mais 1 aparelho", { timeout: 20_000 });
      await expect(a.getByTestId("relance-titulo")).toHaveText("Confira as outras sessões abertas");
      const minha = painel.locator("li").first();
      await expect(minha).toContainText("Este aparelho");
      await expect(minha.getByRole("button")).toHaveCount(0);
      const outra = painel.locator("li").nth(1);
      await expect(outra).toContainText("Entrou em");
      await outra.getByRole("button", { name: "Não fui eu" }).click();
      await expect(a.getByTestId("sessoes-aviso")).toContainText("troque a senha agora", { timeout: 20_000 });
      await expect(a.getByTestId("sessoes-aviso").getByRole("link", { name: "Trocar a senha" })).toHaveAttribute("href", "#trocar-senha");
      await a.reload({ waitUntil: "domcontentloaded" });
      await expect(painel.locator("li")).toHaveCount(1, { timeout: 20_000 });
      await expect(a.getByTestId("sessoes-so-este")).toBeVisible();
      await expect(a.getByTestId("relance-sessoes")).toContainText("Só este aparelho");
      expect(await a.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await a.context().close();
      await b.context().close();
    });
  }
});
