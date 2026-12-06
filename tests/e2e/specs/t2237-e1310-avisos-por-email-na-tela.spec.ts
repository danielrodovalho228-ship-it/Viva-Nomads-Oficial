import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { DICA_EMAIL } from "../../../src/config/dica-email-notificacoes";

/*
 * T2237 — E1310 (ORDEM-DUET-1751): na tela que a rota /dashboard/notificacoes monta, o canal de e-mail diz
 * "Avisos por e-mail" com a dica do coordenador (DICA_EMAIL, PR #4323), à letra. O texto antigo já não aparece.
 */
const ROTA = "/dashboard/notificacoes";

test.describe("T2237 — E1310: 'Avisos por e-mail' e a dica na tela da rota", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });
  const senha = novaSenha();
  const conta = { email: `inq.t2237.${novoSufixo()}@lab.vivanomads.test`, nome: "Rita Lopes", role: "tenant" as const };
  let id = "";
  test.beforeAll(async () => {
    id = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  test("o canal de e-mail mostra o rótulo e a dica do coordenador; o interruptor tem o mesmo nome", async ({ browser }) => {
    const p = await entrar(browser, conta.email, senha);
    await p.goto(ROTA, { waitUntil: "domcontentloaded" });
    await p.getByTestId("tela-notificacoes").waitFor({ timeout: 20_000 });
    const interruptor = p.getByTestId("notif-canal-email");
    await expect(interruptor).toHaveAttribute("aria-label", "Avisos por e-mail");
    const linha = p.locator("li").filter({ has: interruptor });
    await expect(linha).toContainText("Avisos por e-mail");
    await expect(linha).toContainText(DICA_EMAIL);
    await expect(p.locator("main")).not.toContainText("Enviaremos notificações no seu e-mail cadastrado");
    await p.context().close();
  });
});
