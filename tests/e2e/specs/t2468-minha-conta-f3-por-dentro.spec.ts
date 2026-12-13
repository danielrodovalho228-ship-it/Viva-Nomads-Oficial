import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2468 — Minha conta F3, a conta por dentro (mockup minha-conta, telas 5 e 15). Uma moradora NOVA (conta por e-mail):
   1. Notificações: o bloco "Horário de silêncio" com a regra única (22h às 7h, Brasília), sem interruptor;
   2. Segurança: "Formas de entrar" com o código por e-mail sempre disponível para o e-mail da conta, e só leitura.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.f3.${sufixo}@lab.vivanomads.test`, nome: "Marina Por Dentro", role: "tenant" as const };
const ids: string[] = [];

test.describe("T2468 — Minha conta F3: a conta por dentro", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("1. Notificações: o horário de silêncio, da regra única, sem interruptor", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/notificacoes", { waitUntil: "domcontentloaded" });
    const bloco = p.getByTestId("notif-silencio");
    await expect(bloco).toBeVisible({ timeout: 30_000 });
    await expect(bloco).toContainText("Horário de silêncio");
    await expect(bloco).toContainText("Das 22h às 7h (horário de Brasília)");
    await expect(bloco).toContainText("O sino do site recebe os avisos na hora");
    await expect(bloco.getByRole("switch")).toHaveCount(0);
  });

  test("2. Segurança: as formas de entrar, com o código por e-mail sempre disponível", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/conta/seguranca", { waitUntil: "domcontentloaded" });
    const cartao = p.getByTestId("formas-de-entrar");
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("formas-de-entrar-falha")).toHaveCount(0);
    const codigo = cartao.locator('[data-testid="forma-de-entrar"][data-forma="codigo_email"]');
    await expect(codigo).toHaveAttribute("data-estado", "sempre");
    await expect(codigo).toContainText(morador.email);
    await expect(codigo).toContainText("Sempre disponível");
    // Conta criada por e-mail: nenhuma ligação social aparece como "Ligado".
    await expect(cartao.locator('[data-testid="forma-de-entrar"][data-estado="ligado"]')).toHaveCount(0);
    await expect(cartao).toContainText("ainda não é feito por aqui");
  });
});
