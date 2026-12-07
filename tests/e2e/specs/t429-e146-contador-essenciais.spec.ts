// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { naParteComodidades } from "../fixtures/cadastro";

/*
  T429 — E146 (levantamento do Daniel, 25/10; correção na Pista A). Passo 5, Comodidades: o contador do grupo bate com os
  itens marcados — na chegada (2 marcados no rascunho) e a cada toque. Só no laboratório.
  MUDANÇA DECLARADA (E1328, etapa D — Passo 5 do protótipo, E1325): o bloco "Pronto para trabalhar de casa" (e o seu
  "N de 4 itens essenciais") saiu do assistente; os itens de trabalho são a categoria Trabalho dos extras (5.3), com o
  contador "N escolhido(s)" do protótipo. A trava passa a ser esse contador contra as caixas marcadas da categoria.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t429.${sufixo}@lab.vivanomads.test`, nome: "Elisa Essenciais", role: "owner" as const };
const ids: { dono?: string; rascunho?: string } = {};

async function conferir(page: Page, rotulo: string) {
  const grupo = page.getByTestId("v2-extras-trabalho");
  const marcados = await grupo.locator('input[type="checkbox"]:checked').count();
  const resumo = (await grupo.locator(":scope > summary").innerText()).trim();
  const esperado = marcados === 0 ? /^Trabalho$/ : new RegExp(`^Trabalho\\s*${marcados} ${marcados === 1 ? "escolhido" : "escolhidos"}$`);
  expect(resumo, `${rotulo}: "${resumo}" contra ${marcados} marcados`).toMatch(esperado);
}

test.describe("T429 — E146: o contador da categoria Trabalho", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await prepararRascunho(ids.dono, `Studio dos essenciais ${sufixo}`, { amenityKeys: { home_office: true, internet_fibra: true } });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: o contador bate com os itens marcados, na chegada e a cada toque`, async ({ browser }) => {
      const page = await abrirPasso(browser, { email: dono.email, senha }, ids.rascunho!, "comodidades", w);
      await naParteComodidades(page, 3);
      const grupo = page.getByTestId("v2-extras-trabalho");
      await grupo.locator(":scope > summary").click();
      await expect(page.getByTestId("v2-extra-home_office").getByRole("checkbox")).toBeChecked({ timeout: 20_000 });
      await conferir(page, "na chegada");
      for (const chave of ["mesa_trabalho", "cadeira_ergonomica", "home_office"]) {
        const caixa = page.getByTestId(`v2-extra-${chave}`).getByRole("checkbox");
        const antes = await caixa.isChecked();
        await caixa.click();
        await expect(caixa).toBeChecked({ checked: !antes });
        await conferir(page, `depois de tocar em ${chave}`);
      }
      await page.context().close();
    });
  }
});
