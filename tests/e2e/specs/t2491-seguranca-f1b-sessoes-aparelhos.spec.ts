import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2491 (era t2473, renumerada: a main tem t2473-e1427) — Segurança F1b e F1c (estado de relance): Conta › Segurança › Sessões e aparelhos (migração 0417). Duas sessões da mesma conta (A e B):
  A vê as duas, a dela marcada "Este aparelho" e sem botões; "Não fui eu" na de B fecha-a, pede para trocar a senha e,
  depois de recarregar, só resta a de A. (B perde o acesso quando o acesso atual vence — até 2 h — por isso a spec não
  espera B sair.) Unitários: src/lib/seguranca/sessoes*.test.ts. VERMELHO PENDENTE DE LABORATÓRIO.
*/
/*
  Pista 3 (#4716): UMA CONTA POR LARGURA. Com uma conta só, a sessão A do teste de 1280 px ficava aberta no Auth (fechar
  o contexto não fecha a sessão) e a de 390 px via 3 sessões em vez de 2.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contaDa = (w: number) => ({ email: `sessoes.t2491.${w}.${sufixo}@lab.vivanomads.test`, nome: "Sara Sessoes", role: "tenant" as const });

test.describe("T2491 — Segurança F1b: sessões e aparelhos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão, da chave de serviço e da 0417 aplicada).");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  for (const w of [1280, 390]) {
    test(`a ${w} px: a lista, este aparelho sem botões, Não fui eu fecha a outra`, async ({ browser }) => {
      const conta = contaDa(w);
      const id = await criarConta(conta, senha);
      try {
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
        // Sem depender de maiúsculas: a partir do #4720 o aviso diz "Troque a senha agora".
        await expect(a.getByTestId("sessoes-aviso")).toContainText(/troque a senha agora/i, { timeout: 20_000 });
        await expect(a.getByTestId("sessoes-aviso").getByRole("link", { name: "Trocar a senha" })).toHaveAttribute("href", "#trocar-senha");
        await a.reload({ waitUntil: "domcontentloaded" });
        await expect(painel.locator("li")).toHaveCount(1, { timeout: 20_000 });
        await expect(a.getByTestId("sessoes-so-este")).toBeVisible();
        await expect(a.getByTestId("relance-sessoes")).toContainText("Só este aparelho");
        expect(await a.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
        await a.context().close();
        await b.context().close();
      } finally {
        await apagarContas([id]);
      }
    });
  }
});
