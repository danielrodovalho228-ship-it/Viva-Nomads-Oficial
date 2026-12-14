import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, TELEFONE_LAB, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2465 — Minha conta F1, conta e perfil (mockups minha-conta f8ec611c celular / 8e8a3dcc computador, telas 1, 2 e 6).
  Conta NOVA de moradora, sem foto e sem identidade confirmada:
   1. 390 px: o menu da Conta abre com o cartão de quem é (nome, "Na Viva desde", identidade por confirmar como convite,
      nunca como muro) e a porta "Como os outros me veem".
   2. 1280 px: o mesmo cartão por cima da lista lateral; no Perfil, o convite da foto, o e-mail e o telefone com o estado,
      e a regra "o e-mail e o telefone nunca aparecem a ninguém".
   3. Como os outros me veem: o título novo, sem a linha "Identidade" (não está confirmada), a avaliação dita e o que nunca
      aparece — e nenhum e-mail nem telefone na tela.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.conta.${sufixo}@lab.vivanomads.test`, nome: "Marina Conta", role: "tenant" as const };
const ids: string[] = [];
const ANO = String(new Date().getFullYear());

test.describe("T2465 — Minha conta F1: conta e perfil", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("1. 390 px: o cartão de quem é e a porta 'Como os outros me veem'", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
    const topo = p.getByTestId("minha-conta-topo").filter({ visible: true });
    await expect(topo).toBeVisible({ timeout: 30_000 });
    await expect(topo.getByTestId("minha-conta-nome")).toHaveText("Marina Conta");
    await expect(topo).toContainText(`Na Viva desde ${ANO}`);
    const ident = topo.getByTestId("minha-conta-identidade");
    await expect(ident).toHaveAttribute("data-confirmada", "0");
    await expect(ident).toContainText("por confirmar");
    await expect(p.getByTestId("conta-menu").getByRole("link", { name: /Como os outros me veem/ })).toHaveAttribute("href", "/dashboard/conta/perfil-publico");
  });

  test("2. 1280 px: o cartão na lateral e o Perfil com o convite da foto e os contactos", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("minha-conta-topo").filter({ visible: true })).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("perfil-foto-convite")).toContainText("É um convite, nunca uma obrigação.");
    await expect(p.getByTestId("perfil-email")).toHaveText(`${morador.email} · verificado`);
    await expect(p.getByTestId("perfil-telefone")).toContainText(TELEFONE_LAB);
    await expect(p.getByTestId("perfil-quem-ve")).toContainText("O e-mail e o telefone nunca aparecem a ninguém.");
    // O convite não trava nada: salvar sem foto continua possível.
    await expect(p.getByTestId("perfil-salvar")).toBeEnabled();
  });

  test("3. Como os outros me veem: só o confirmado, e nada de contactos", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard/conta/perfil-publico", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("conta-h1")).toHaveText("Como os outros me veem", { timeout: 30_000 });
    const cartao = p.getByTestId("seu-perfil-publico");
    await expect(cartao).toBeVisible();
    await expect(cartao.locator('[data-testid="perfil-publico-linha"][data-rotulo="Identidade"]')).toHaveCount(0);
    await expect(cartao.locator('[data-testid="perfil-publico-linha"][data-rotulo="Avaliação"]')).toContainText("Ainda sem avaliações");
    await expect(p.getByTestId("perfil-publico-nunca")).toContainText("O seu e-mail, o seu telefone");
    await expect(cartao).not.toContainText(morador.email);
    await expect(cartao).not.toContainText(TELEFONE_LAB);
  });
});
