import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { naParteComodidades } from "../fixtures/cadastro";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { AJUDA_MOBILIADO, MOTIVO_SEM_MOBILIA, PERGUNTA_MOBILIADO } from "../../../src/lib/anuncio/mobiliado-publicar";

/*
  t2406 — Mobiliado bloqueia a publicação (coordenador, 11/12), no ecrã real, a 390 e a 1280:
  1. Passo 5.2: a pergunta obrigatória "O imóvel está mobiliado?" com "Sim" e "Ainda não, vou mobiliar"; a caixa
     "Mobiliado completo" já não está nas extras (5.3).
  2. "Ainda não, vou mobiliar": o aviso do rascunho; gravado, a Revisão lista o item em "Para publicar, falta" e o
     Publicar fica travado.
  3. De volta a "Sim": o item sai da lista.
  Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2406";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2406.${sufixo}@lab.vivanomads.test`, nome: "Mobiliado Bloqueia", role: "owner" as const };
const ids: string[] = [];
let rascunho = "";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  if (!NO_LABORATORIO) return;
  ids.push(await criarConta(dono, senha));
  rascunho = await prepararRascunho(ids[0], "Studio para mobiliar", { propertyType: "studio", neighborhood: "Centro", city: "Uberlândia", bedrooms: "1", bathrooms: "1", maxGuests: "2" });
});
test.afterAll(async () => apagarContas(ids));

for (const largura of [390, 1280] as const) {
  test(`${largura}: "Ainda não, vou mobiliar" deixa o anúncio em rascunho; "Sim" solta`, async ({ browser }) => {
    test.skip(!NO_LABORATORIO, "só no laboratório");
    const conta = { email: dono.email, senha };

    // 1: a pergunta na 5.2, com "Sim" (o valor do rascunho); nada de "Mobiliado completo" nas extras.
    let page = await abrirPasso(browser, conta, rascunho, "comodidades", largura);
    await naParteComodidades(page, 2);
    const q = page.getByTestId("v2-mobiliado");
    await expect(q).toContainText(PERGUNTA_MOBILIADO);
    await expect(q.getByRole("radio")).toHaveCount(2);
    await expect(page.getByTestId("v2-mobiliado-sim").getByRole("radio")).toBeChecked();
    await expect(page.getByTestId("v2-mobiliado-ainda-nao")).toHaveText("Ainda não, vou mobiliar");
    await expect(page.getByTestId("v2-mobiliado-aviso")).toHaveCount(0);

    // 2: "Ainda não, vou mobiliar" → o aviso; gravado, a Revisão trava o Publicar com o item.
    await page.getByTestId("v2-mobiliado-ainda-nao").click();
    await expect(page.getByTestId("v2-mobiliado-ainda-nao").getByRole("radio")).toBeChecked();
    await expect(page.getByTestId("v2-mobiliado-aviso")).toHaveText(AJUDA_MOBILIADO);
    mkdirSync(SAIDA, { recursive: true });
    await q.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SAIDA}/passo-5-2-ainda-nao-${largura}.png` });
    await naParteComodidades(page, 3);
    await expect(page.getByTestId("v2-extra-mobiliado")).toHaveCount(0);
    await page.waitForTimeout(3000);
    await page.context().close();

    page = await abrirPasso(browser, conta, rascunho, "revisao", largura);
    const falta = page.getByTestId("v2-revisao-falta");
    await expect(falta).toContainText(MOTIVO_SEM_MOBILIA);
    await expect(page.getByTestId("publicar-anuncio")).toBeDisabled();
    await page.getByText(MOTIVO_SEM_MOBILIA).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SAIDA}/revisao-ainda-nao-${largura}.png` });
    await page.context().close();

    // 3: de volta a "Sim" → o item sai.
    page = await abrirPasso(browser, conta, rascunho, "comodidades", largura);
    await naParteComodidades(page, 2);
    await expect(page.getByTestId("v2-mobiliado-ainda-nao").getByRole("radio")).toBeChecked();
    await page.getByTestId("v2-mobiliado-sim").click();
    await expect(page.getByTestId("v2-mobiliado-aviso")).toHaveCount(0);
    await page.waitForTimeout(3000);
    await page.context().close();
    page = await abrirPasso(browser, conta, rascunho, "revisao", largura);
    await expect(page.getByTestId("v2-revisao-falta")).toBeVisible();
    await expect(page.getByText(MOTIVO_SEM_MOBILIA)).toHaveCount(0);
    await page.context().close();
  });
}
