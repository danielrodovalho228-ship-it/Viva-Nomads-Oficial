import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { ETAPAS_E1436, GUARDADO_AUTOMATICAMENTE, SALVAR_E_SAIR, textoEtapaTopo, textoPilula } from "../../../src/lib/anuncio/cadastro-e1436";
import { ETAPAS } from "../../../src/lib/etapas-anuncio";

/*
  t2408 — E1436, fatia 1 (mockups e1436-cadastro-completo, aprovados pelo Daniel em 11/12): a ordem nova das 10 etapas e o
  esqueleto de cada tela, no ecrã real, a 390 e a 1280.
  • Cada etapa abre pelo nome na URL (?etapa=tipo … revisao) e mostra o título e a linha do porquê do mockup, e a barra
    "Etapa N de 10 · Nome"; no computador, as pílulas dizem "N · Nome" (a feita, o nome com o visto).
  • O rodapé: "Voltar" da etapa 2 à 9 (a 1 e a revisão não o têm, como no mockup), "Salvar e sair" sempre, um primário
    ("Continuar"; na revisão, "Publicar anúncio") e a faixa "Guardado automaticamente" sempre à vista.
  • A etapa 9, "Documentos e confiança", traz o documento do imóvel, a identidade, quem opera e as declarações; a revisão
    já não os desenha.
  • "Salvar e sair" leva a Meus imóveis.
  Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2408";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2408.${sufixo}@lab.vivanomads.test`, nome: "Ordem Nova Fatia Um", role: "owner" as const };
const ids: string[] = [];
let rascunho = "";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  if (!NO_LABORATORIO) return;
  ids.push(await criarConta(dono, senha));
  rascunho = await prepararRascunho(ids[0], "Casa no Centro", { propertyType: "casa", neighborhood: "Centro", city: "Uberlândia", bedrooms: "2", bathrooms: "1", maxGuests: "3" });
});
test.afterAll(async () => apagarContas(ids));

for (const largura of [390, 1280] as const) {
  test(`${largura}: as 10 etapas na ordem nova, cada uma com o título, o porquê, a barra e o rodapé do mockup`, async ({ browser }) => {
    test.skip(!NO_LABORATORIO, "Só no laboratório.");
    test.setTimeout(300_000);
    mkdirSync(SAIDA, { recursive: true });
    expect([...ETAPAS]).toEqual(ETAPAS_E1436.map((e) => e.id));
    const page = await abrirPasso(browser, { email: dono.email, senha }, rascunho, "tipo", largura);
    for (let pos = 0; pos < ETAPAS_E1436.length; pos++) {
      const e = ETAPAS_E1436[pos];
      if (pos > 0) {
        await page.goto(`/dashboard/imoveis/novo?draft=${rascunho}&etapa=${e.id}`, { waitUntil: "domcontentloaded" });
      }
      await expect(page.getByTestId("passo-titulo"), e.id).toHaveText(e.titulo, { timeout: 30_000 });
      await expect(page.getByTestId("novo-coluna-form").getByText(e.porque, { exact: true }), `${e.id}: o porquê`).toBeVisible();
      await expect(page.getByTestId("v2-topo-texto")).toHaveText(textoEtapaTopo(pos));
      if (largura === 1280) {
        await expect(page.getByTestId(`v2-topo-pilula-${pos + 1}`)).toHaveText(textoPilula(pos, false));
      }
      // O rodapé do esqueleto.
      const rodape = page.getByTestId("assistente-rodape");
      await expect(rodape.getByTestId("cadastro-voltar"), `${e.id}: Voltar`).toHaveCount(pos > 0 && pos < 9 ? 1 : 0);
      await expect(rodape.getByTestId("cadastro-salvar-sair")).toHaveText(SALVAR_E_SAIR);
      await expect(rodape.getByTestId("cadastro-continuar").or(rodape.getByTestId("publicar-anuncio")).first()).toBeVisible();
      const faixa = rodape.getByTestId("faixa-guardado");
      await expect(faixa).toBeVisible();
      await expect(faixa).toHaveText(new RegExp(GUARDADO_AUTOMATICAMENTE));
      // A faixa fica dentro da tela (sempre visível, presa ao rodapé fixo).
      const caixa = (await faixa.boundingBox())!;
      expect(caixa.y + caixa.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
      if (pos === 0 || pos === 8 || pos === 9) await page.screenshot({ path: `${SAIDA}/etapa-${pos + 1}-${largura}.png`, fullPage: false });
    }
  });

  test(`${largura}: a etapa 9 tem o documento, a identidade, quem opera e as declarações; a revisão já não`, async ({ browser }) => {
    test.skip(!NO_LABORATORIO, "Só no laboratório.");
    test.setTimeout(120_000);
    const page = await abrirPasso(browser, { email: dono.email, senha }, rascunho, "documentos", largura);
    const docs = page.getByTestId("etapa-documentos");
    await expect(docs).toBeVisible();
    for (const t of ["v2-documentos-imovel", "v2-identidade-revisao", "v2-revisao-operacao", "v2-revisao-declaracoes"]) await expect(docs.getByTestId(t), t).toBeVisible();
    // Quem opera nasce por responder (W-3).
    await expect(docs.getByTestId("v2-revisao-operacao").locator("input:checked")).toHaveCount(0);
    await page.goto(`/dashboard/imoveis/novo?draft=${rascunho}&etapa=revisao`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("passo-titulo")).toHaveText("Revise e publique", { timeout: 30_000 });
    for (const t of ["v2-revisao-operacao", "v2-revisao-declaracoes", "v2-identidade-revisao", "etapa-documentos"]) await expect(page.getByTestId(t), t).toHaveCount(0);
    await expect(page.getByTestId("v2-revisao-antes")).toBeVisible();
  });
}

test("1280: 'Salvar e sair' leva a Meus imóveis", async ({ browser }) => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.setTimeout(120_000);
  const page = await abrirPasso(browser, { email: dono.email, senha }, rascunho, "regras", 1280);
  await page.getByTestId("cadastro-salvar-sair").click();
  await expect(page).toHaveURL(/\/dashboard\/imoveis\?saiu=assistente/, { timeout: 30_000 });
});
