import { test, expect, devices } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, entrarNaPagina, lerSaida, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2474 — Segurança F2c (0419): o alerta de aparelho novo e o caminho "Não fui eu".
  A conta entra num computador (primeiro aparelho: sem alerta) e depois num iPhone (aparelho novo): chega o e-mail e o
  alerta aparece em Conta › Segurança. "Não fui eu": as outras sessões fecham e o aviso diz só isso. Cura #4720 (decisão
  do Daniel, opção a): enquanto a verificação de identidade não estiver ativa, o "Não fui eu" NÃO trava o dinheiro —
  nada de "dinheiro parado" e a chave Pix segue mudável com o código. Unitários: src/lib/seguranca/aparelho-novo.test.ts. VERMELHO PENDENTE DE
  LABORATÓRIO.
  Cura do laboratório (Pista 3, #4720): o bloco da chave Pix (conta-pix) só aparece para o papel "proprietario", e
  papeisDaConta só dá esse papel com imoveis > 0. Por isso a conta nasce com um imóvel ativo (como o t362);
  apagarContas apaga os imóveis da conta no fim.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `aparelho.t2474.${sufixo}@lab.vivanomads.test`, nome: "Alice Aparelho", role: "owner" as const };
const ids: Record<string, string> = {};

async function emailsPara(email: string) {
  return (await lerSaida()).filter((l) => l.servico === "email" && l.para === email) as { assunto?: string; corpo?: string }[];
}

test.describe("T2474 — Segurança F2c: aparelho novo, Fui eu / Não fui eu", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão, da 0417 e da 0419 aplicadas).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    ids.imovel = await criarImovelPronto(ids.conta, `Casa do Aparelho ${sufixo}`, { ativo: true, preco: 2900 });
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  test("primeiro aparelho sem alerta; o iPhone alerta; Não fui eu fecha as outras e não trava o dinheiro", async ({ browser }) => {
    const pc = await entrar(browser, conta.email, senha);
    await pc.goto("/dashboard/conta/seguranca", { waitUntil: "domcontentloaded" });
    await expect(pc.getByTestId("estado-relance")).toBeVisible({ timeout: 20_000 });
    await expect(pc.getByTestId("alertas-aparelho")).toHaveCount(0);
    const antes = (await emailsPara(conta.email)).filter((e) => e.assunto?.includes("Entrada nova")).length;

    const ctxIphone = await browser.newContext({ ...devices["iPhone 13"] });
    const iphone = await ctxIphone.newPage();
    // Remordida da Pista 3: /auth abre a entrada por código (sem campo de senha). O iPhone entra como o t82 e o
    // entrar() da fixture: /auth?senha=1, input[name="email"] e input[name="password"], até sair para o painel.
    await entrarNaPagina(iphone, conta.email, senha);
    await expect.poll(() => new URL(iphone.url()).pathname.startsWith("/auth"), { timeout: 30_000 }).toBe(false);

    await expect
      .poll(async () => (await emailsPara(conta.email)).filter((e) => e.assunto?.includes("Entrada nova")).length, { message: "o e-mail do aparelho novo", timeout: 30_000 })
      .toBeGreaterThan(antes);
    const email = (await emailsPara(conta.email)).filter((e) => e.assunto?.includes("Entrada nova")).at(-1)!;
    expect(email.corpo).toContain("Safari no iPhone");
    expect(email.corpo).not.toMatch(/código/i);

    await pc.reload({ waitUntil: "domcontentloaded" });
    const painel = pc.getByTestId("alertas-aparelho");
    await expect(painel).toContainText("Safari no iPhone", { timeout: 20_000 });
    await painel.getByRole("button", { name: "Não fui eu" }).click();
    const aviso = pc.getByTestId("alerta-aviso");
    await expect(aviso).toContainText("Fechamos as outras sessões", { timeout: 20_000 });
    await expect(aviso).not.toContainText(/paramos as mudanças de dinheiro|paradas|identidade/i);
    await expect(pc.getByTestId("dinheiro-parado")).toHaveCount(0);

    // Trava desligada: a chave Pix segue mudável — o pedido vai ao passo do código (o código sai), sem "estão paradas".
    await pc.goto("/dashboard/conta/pagamentos", { waitUntil: "domcontentloaded" });
    const bloco = pc.getByTestId("conta-pix");
    await bloco.getByTestId("conta-pix-tipo").selectOption("cpf");
    await bloco.getByTestId("conta-pix-chave").fill("529.982.247-25");
    await bloco.getByTestId("conta-pix-salvar").click();
    await expect(bloco.getByTestId("conta-pix-confirmacao")).toBeVisible({ timeout: 20_000 });
    await expect(bloco.getByTestId("conta-pix-erro")).toHaveCount(0);
    await ctxIphone.close();
    await pc.context().close();
  });
});
