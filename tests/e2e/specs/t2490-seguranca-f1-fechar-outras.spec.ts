import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2490 (era t2472, renumerada: a main tem t2472-e1427) — Segurança F1 (estado e sessões): "Fechar as outras sessões" (Conta › Segurança, com confirmação na página)
  encerra a sessão nos OUTROS aparelhos (signOut scope "others") e mantém ESTE aparelho dentro. Unitário:
  src/lib/sessao/seguranca-f1-fechar-outras.test.ts. Precisa de sessão e do laboratório (VERMELHO PENDENTE DE LABORATÓRIO).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `outras.t2490.${sufixo}@lab.vivanomads.test`, nome: "Otávio Outras", role: "tenant" as const };
const ids: Record<string, string> = {};

async function dentro(p: Page): Promise<boolean> {
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return new URL(p.url()).pathname.startsWith("/dashboard");
}

test.describe("T2490 — Segurança F1: fechar as outras sessões, este aparelho fica", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão e da chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  for (const w of [1280, 390]) {
    test(`a ${w} px: confirma na página; o outro aparelho sai, este continua dentro`, async ({ browser }) => {
      const a = await entrar(browser, conta.email, senha);
      const b = await entrar(browser, conta.email, senha);
      expect(await dentro(b), "B começa dentro").toBe(true);
      await a.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await a.goto("/dashboard/conta/seguranca", { waitUntil: "domcontentloaded" });
      await a.getByTestId("fechar-outras").click({ timeout: 30_000 });
      await expect(a.getByTestId("fechar-outras-confirmacao")).toContainText("Fechar a sessão em todos os outros aparelhos?");
      await a.getByTestId("fechar-outras-confirmar").click();
      await expect(a.getByTestId("fechar-outras-feito")).toContainText("este aparelho continua com a sessão aberta", { timeout: 20_000 });
      expect(new URL(a.url()).pathname, "A fica na Segurança").toBe("/dashboard/conta/seguranca");
      expect(await dentro(a), "A, este aparelho, continua dentro").toBe(true);
      expect(await dentro(b), "B, o outro aparelho, ficou fora").toBe(false);
      await a.context().close();
      await b.context().close();
    });
  }
});
