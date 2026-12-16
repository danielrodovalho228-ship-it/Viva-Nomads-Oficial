import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { abrirMenu, faixa, painelDoMenu, reporModoProprietario, seletorDeModo, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t2514 — E1487, emenda variante A: o trio (ordem do Gerente de 15/12; textos fechados pelo coordenador a 15/12) @E1487.
  1. A reputação do espelho "Como os outros veem você" segue o modo ativo (o mesmo do menu); sem estadias concluídas,
     nenhum número (nem zero); "Identidade verificada" em lado nenhum.
  2. A etiqueta "Perfil · Morador" / "Perfil · Proprietário" junto ao título; só informa.
  3. O ponto de atenção no papel inativo do seletor, com a nota, e o número é o da rota do sino (/api/painel/avisos).
  (As regras e as fontes: a trava src/lib/perfil/e1487-trio.test.ts.)
*/

const PERFIL = "/dashboard/conta/perfil";
const LAB = "/laboratorio/prototipos/seletor-de-modo";

test.describe("t2514 — o ponto de atenção no seletor (laboratório, sem sessão) @E1487", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("no modo Morador, o Proprietário mostra o ponto e a nota das candidaturas; o ativo, nunca", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`${LAB}?modo=morador&conta=dono&candidaturas=2&mensagens=5`);
    await expect(page.getByTestId("mu-seletor-ponto-proprietario")).toBeVisible();
    await expect(page.getByTestId("mu-seletor-ponto-morador")).toHaveCount(0);
    await expect(page.getByTestId("mu-seletor-nota")).toHaveText(["2 candidaturas aguardando no modo Proprietário"]);
  });

  test("no modo Proprietário, o Morador mostra o ponto e a nota das mensagens (singular)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`${LAB}?modo=proprietario&conta=dono&candidaturas=2&mensagens=1`);
    await expect(page.getByTestId("mu-seletor-ponto-morador")).toBeVisible();
    await expect(page.getByTestId("mu-seletor-ponto-proprietario")).toHaveCount(0);
    await expect(page.getByTestId("mu-seletor-nota")).toHaveText(["1 mensagem nova no modo Morador"]);
  });

  test("nada aguardando: nenhum ponto, nenhuma nota", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`${LAB}?modo=morador&conta=dono`);
    await expect(page.getByTestId("mu-seletor-dica")).toBeVisible();
    await expect(page.locator('[data-testid^="mu-seletor-ponto-"]')).toHaveCount(0);
    await expect(page.getByTestId("mu-seletor-nota")).toHaveCount(0);
  });
});

/** O espelho no Perfil: a etiqueta do modo e a lista única de números do modo ativo, sem zeros e sem "Identidade verificada". */
async function conferirEspelho(page: Page, modo: "morador" | "proprietario") {
  await page.goto(PERFIL, { waitUntil: "domcontentloaded" });
  const etiqueta = page.getByTestId("perfil-etiqueta-modo");
  await expect(etiqueta).toHaveText(modo === "morador" ? "Perfil · Morador" : "Perfil · Proprietário", { timeout: 30_000 });
  const espelho = page.getByTestId("seu-perfil-publico");
  await expect(espelho).toBeVisible({ timeout: 30_000 });
  // Asserção alterada (FU-2): os selos ficam numa linha só, a do espelho (E1499); a reputação do modo não os repete.
  await expect(espelho.getByTestId("perfil-publico-selos")).toHaveCount(1, { timeout: 30_000 });
  await expect(espelho.getByTestId("reputacao-selos")).toHaveCount(0);
  await expect(page.getByTestId("perfil-como-te-veem")).not.toContainText("Identidade verificada");
  // Asserção alterada (DP-1, opção A — decisão do coordenador, 16/12): uma lista de números só no cartão, a do MODO
  // ATIVO (perfil-numeros, com data-modo), ou a frase do arranque a frio; "estadias concluídas" exatamente uma vez.
  const numeros = espelho.getByTestId("perfil-numeros");
  const arranque = espelho.getByTestId("perfil-numeros-arranque");
  await expect(numeros.or(arranque)).toHaveCount(1, { timeout: 30_000 });
  await expect(espelho.getByTestId("reputacao-numeros")).toHaveCount(0);
  expect(((await espelho.innerText()).match(/estadias? concluídas?/g) ?? []).length).toBe(1);
  await expect(espelho).not.toContainText("Ainda sem avaliações");
  if (await numeros.count()) {
    await expect(numeros).toHaveAttribute("data-modo", modo);
    await expect(numeros).not.toContainText(/(^|\s)0 (estadias|meses)/);
    await expect(numeros).toContainText(/estadias? concluídas?/);
    const meses = numeros.locator('[data-numero="meses"]');
    if (await meses.count()) {
      await expect(meses).toContainText(modo === "morador" ? /morados? pela Viva/ : /alugados? pela Viva/);
      await meses.getByTestId("numero-explicado-botao").click();
      await expect(meses.getByTestId("numero-explicado-frase")).toHaveText(/^\d+ dias? em \d+ estadias?$/);
    } else {
      // EX-4 (coordenador, 18:14 de 15/12): com menos de 30 dias os meses escondem-se, e o detalhe vai ao toque nas estadias.
      const estadias = numeros.locator('[data-numero="estadias"]');
      await estadias.getByTestId("numero-explicado-botao").click();
      await expect(estadias.getByTestId("numero-explicado-frase")).toHaveText(/^\d+ dias? em \d+ estadias?$/);
    }
  } else {
    // Sem estadias concluídas e sem avaliações: só a frase fechada, nenhum número (nem como zero).
    await expect(arranque).toHaveAttribute("data-modo", modo);
    await expect(espelho).not.toContainText(/(^|\s)0 (estadias|meses)/);
  }
}

test.describe("t2514 — a reputação e a etiqueta seguem o modo (proprietário) @E1487", () => {
  test.use({ storageState: authFile("proprietario") });
  // Cura do LC-3 (Pista 4, 15/12): a conta `proprietario` é partilhada com o resto da prévia (t40, t8). Cada teste daqui
  // troca o modo dela; no fim, mesmo que o teste falhe a meio, ela volta ao modo proprietário — e a volta é provada.
  test.afterEach(async ({ page }) => {
    await reporModoProprietario(page);
  });

  test("390 px — trocar no menu muda a etiqueta e o espelho do Perfil; o ponto bate com o sino", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    for (const modo of ["morador", "proprietario"] as const) {
      await trocarPapelPeloMenu(page, modo);
      await conferirEspelho(page, modo);
      // O ponto do papel inativo lê a rota do sino: a mesma conta, nunca outro número.
      const sino = await page.evaluate(async () => (await (await fetch("/api/painel/avisos", { cache: "no-store" })).json()) as { aguardando?: { candidaturas: number; mensagensMorador: number } });
      await abrirMenu(page);
      const esperado = modo === "morador" ? sino.aguardando?.candidaturas ?? 0 : sino.aguardando?.mensagensMorador ?? 0;
      const inativo = modo === "morador" ? "proprietario" : "morador";
      if (esperado > 0) {
        await expect(seletorDeModo(page).getByTestId(`mu-seletor-ponto-${inativo}`)).toBeVisible();
        await expect(seletorDeModo(page).getByTestId("mu-seletor-nota")).toContainText(String(esperado));
      } else {
        await expect(seletorDeModo(page).locator('[data-testid^="mu-seletor-ponto-"]')).toHaveCount(0);
      }
      await painelDoMenu(page).getByTestId("mu-fechar").click();
    }
  });
});

/** A etiqueta e o cartão do Perfil, lidos de uma vez: o modo de cada um e o que o cartão mostra (números ou a frase). */
async function etiquetaECartao(page: Page) {
  const etiqueta = page.getByTestId("perfil-etiqueta-modo");
  const cartao = page.getByTestId("seu-perfil-publico");
  const lista = cartao.getByTestId("perfil-numeros").or(cartao.getByTestId("perfil-numeros-arranque"));
  await expect(lista, "em nenhum modo o cartão fica sem números e sem frase").toHaveCount(1, { timeout: 30_000 });
  return { etiqueta: await etiqueta.getAttribute("data-modo"), cartao: await lista.getAttribute("data-modo") };
}

for (const largura of [390, 1280] as const) {
  test.describe(`t2514 — um modo só: a etiqueta e os números trocam juntos, sem recarregar (${largura} px) @E1487`, () => {
    test.use({ storageState: authFile("proprietario") });
    test.afterEach(async ({ page }) => {
      await reporModoProprietario(page);
    });

    test(`${largura} px — trocar no seletor muda a etiqueta e o cartão para o mesmo modo, na mesma carga da página`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
      await trocarPapelPeloMenu(page, "proprietario");
      await page.goto(PERFIL, { waitUntil: "domcontentloaded" });
      expect(await etiquetaECartao(page)).toEqual({ etiqueta: "proprietario", cartao: "proprietario" });
      // A partir daqui, nenhuma carga nova: a marca na janela sobrevive a toda a ida e volta.
      await page.evaluate(() => ((window as unknown as { __semRecarga?: boolean }).__semRecarga = true));
      for (const modo of ["morador", "proprietario"] as const) {
        await trocarPapelPeloMenu(page, modo);
        await abrirMenu(page);
        await painelDoMenu(page).getByTestId("mu-cartao-perfil").click();
        await expect(page).toHaveURL(/\/dashboard\/conta\/perfil/, { timeout: 30_000 });
        await expect(page.getByTestId("perfil-etiqueta-modo")).toHaveAttribute("data-modo", modo, { timeout: 30_000 });
        expect(await etiquetaECartao(page)).toEqual({ etiqueta: modo, cartao: modo });
        expect(await page.evaluate(() => (window as unknown as { __semRecarga?: boolean }).__semRecarga), "sem recarregar a página").toBe(true);
      }
    });
  });
}

test.describe("t2514 — a conta só de morador (inquilino) @E1487", () => {
  test.use({ storageState: authFile("inquilino") });

  test("o Perfil diz 'Perfil · Morador' e mostra a reputação de morador", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await conferirEspelho(page, "morador");
  });
});
