import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2501 — menu, tela 11 (mockup menu-destinos-celular.html, ramo mockups, aprovado pelo Daniel): Conta › Notificações,
  as sobras por cima do #4697. Na ordem do mockup: os canais (no celular, WhatsApp, e-mail), os temas, o horário de
  silêncio e um só "Guardar" no fim, que grava canais e temas de uma vez. A 390 e a 1280 px, sem estouro horizontal.
  Unitários: src/lib/conta/menu-tela-11.test.ts.
*/
const senha = novaSenha();
const conta = { email: `notif.t2501.${novoSufixo()}@lab.vivanomads.test`, nome: "Ana Ribeiro", role: "tenant" as const };
let id = "";
const CAPTURAS = process.env.CAPTURAS_MENU;
const ROTA = "/dashboard/notificacoes";

async function topo(p: Page, testid: string): Promise<number> {
  const b = await p.getByTestId(testid).boundingBox();
  expect(b, testid).not.toBeNull();
  return b!.y;
}

test.describe("T2501 — menu tela 11: Notificações", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    id = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a ordem do mockup: canais, temas, silêncio e o Guardar no fim`, async ({ browser }) => {
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto(ROTA);
      await p.getByTestId("tela-notificacoes").waitFor({ timeout: 20_000 });
      const ys = [
        await topo(p, "notif-canal-push"),
        await topo(p, "notif-canal-whatsapp"),
        await topo(p, "notif-canal-email"),
        await topo(p, "notif-tipo-mensagens"),
        await topo(p, "notif-tipo-sugestoes"),
        await topo(p, "notif-tipo-outros"),
        await topo(p, "notif-silencio"),
        await topo(p, "notif-salvar"),
        await topo(p, "notif-neste-aparelho"),
      ];
      expect([...ys].sort((a, b) => a - b)).toEqual(ys);
      await expect(p.getByTestId("notif-salvar")).toHaveText("Guardar");
      // CD-8b (Pista 4): a nota do silêncio no seu cartão branco, como o .card do mockup.
      await expect(p.getByTestId("notif-silencio")).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(p.getByTestId("notif-silencio")).toHaveCSS("border-top-style", "solid");
      await expect(p.getByTestId("notif-silencio")).toContainText("Das 22h às 7h");
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/tela-11-${largura}.png`, fullPage: true, animations: "disabled" });
      await p.context().close();
    });
  }

  test("390 px — o Guardar grava um canal e um tema de uma vez", async ({ browser }) => {
    const p = await entrar(browser, conta.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(ROTA);
    await p.getByTestId("tela-notificacoes").waitFor({ timeout: 20_000 });
    await p.getByTestId("notif-canal-email").click();
    await p.getByTestId("notif-tipo-outros").click();
    await p.getByTestId("notif-salvar").click();
    await expect(p.getByTestId("notif-salvar-msg")).toHaveText("Preferências salvas.");
    const { data } = await adm().from("profiles").select("notif_email, notif_categorias_desligadas").eq("id", id).single();
    expect(data?.notif_email).toBe(false);
    expect(data?.notif_categorias_desligadas).toContain("outros");
    await p.context().close();
  });
});
