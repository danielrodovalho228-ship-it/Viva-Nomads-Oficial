import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2470 — Minha conta F4b, o seletor do pet da conta no pedido (E1464). Duas moradoras NOVAS:
   1. com a ficha do Thor (porte P) e da Luna (porte G) na conta: "Vou com pet" mostra os pets da conta; escolher o
      Thor troca o seletor de porte por "Pequeno (pela ficha)"; somar a Luna sobe para "Grande"; tirar os dois volta
      ao seletor de porte à mão;
   2. sem ficha na conta: o convite para cadastrar no perfil, e o porte continua à mão (como antes).
  A publicação (o servidor confere os ids contra a conta da sessão) está nos testes de ligação PPL-1.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const comPets = { email: `mor.pedpet.${sufixo}@lab.vivanomads.test`, nome: "Marina Com Pets", role: "tenant" as const };
const semPets = { email: `mor.pedsem.${sufixo}@lab.vivanomads.test`, nome: "Rita Sem Pets", role: "tenant" as const };
const ids: string[] = [];

test.describe("T2470 — Minha conta F4b: o pet da conta no pedido", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(comPets, senha), await criarConta(semPets, senha));
    const base = { idade_anos: 3, castrado: true, vacinas_em_dia: true };
    const { error } = await adm().from("pets_inquilino").insert([
      { ...base, user_id: ids[0], nome: "Thor", especie: "cao", porte: "P" },
      { ...base, user_id: ids[0], nome: "Luna", especie: "cao", porte: "G" },
    ]);
    if (error) throw error;
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("1. os pets da conta, e o porte que vem da ficha", async ({ browser }) => {
    const page = await entrar(browser, comPets.email, senha);
    await page.goto("/pedidos/novo", { waitUntil: "domcontentloaded" });
    await page.getByTestId("pedido-pet").click({ timeout: 30_000 });
    const lista = page.getByTestId("pedido-pets-da-conta");
    await expect(lista).toBeVisible({ timeout: 20_000 });
    await expect(lista).toContainText("Cão · porte pequeno");
    await expect(page.getByTestId("pedido-porte-pet")).toBeVisible();
    await page.getByTestId("pedido-pet-da-conta-Thor").check();
    await expect(page.getByTestId("pedido-porte-da-ficha")).toContainText("Pequeno");
    await expect(page.getByTestId("pedido-porte-pet")).toHaveCount(0);
    await page.getByTestId("pedido-pet-da-conta-Luna").check();
    await expect(page.getByTestId("pedido-porte-da-ficha")).toContainText("Grande");
    await page.getByTestId("pedido-pet-da-conta-Thor").uncheck();
    await page.getByTestId("pedido-pet-da-conta-Luna").uncheck();
    await expect(page.getByTestId("pedido-porte-pet")).toBeVisible();
    await page.context().close();
  });

  test("2. sem ficha na conta: o convite e o porte à mão", async ({ browser }) => {
    const page = await entrar(browser, semPets.email, senha);
    await page.goto("/pedidos/novo", { waitUntil: "domcontentloaded" });
    await page.getByTestId("pedido-pet").click({ timeout: 30_000 });
    await expect(page.getByTestId("pedido-pets-sem-ficha")).toContainText("Cadastre-a no seu perfil", { timeout: 20_000 });
    await expect(page.getByTestId("pedido-pets-sem-ficha").getByRole("link", { name: "Ir ao perfil" })).toHaveAttribute("href", "/dashboard/conta/perfil#pets");
    await expect(page.getByTestId("pedido-porte-pet")).toBeVisible();
    await expect(page.getByTestId("pedido-pets-da-conta")).toHaveCount(0);
    await page.context().close();
  });
});
