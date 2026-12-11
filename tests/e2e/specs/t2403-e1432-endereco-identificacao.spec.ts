import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirNoEndereco } from "../fixtures/cadastro";

/*
  T2403 — E1432 (aprovado pelo Daniel, mockup e1432-endereco-identificacao-aviso.html). No Passo 3, a 390 e 1280:
   1. o aviso de privacidade abre a etapa, antes de qualquer campo;
   2. o CEP preenche cada valor no seu campo: Bairro = o bairro, Cidade = a cidade, Estado = a UF. O ViaCEP manda também
      o NOME do estado ("estado": "Minas Gerais") — ele nunca vai para o Bairro;
   3. a vista pública dentro da etapa mostra a localização aproximada (o bairro) e nunca a rua nem o número.
  Consultas de CEP simuladas (ViaCEP e BrasilAPI).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2403.${sufixo}@lab.vivanomads.test`, nome: "Dora Endereço", role: "owner" as const };
const ids: Record<string, string> = {};
const RUA = "Avenida Comendador Alexandrino Garcia";

async function simularCep(page: Page) {
  await page.route("https://viacep.com.br/ws/**", (r) => r.fulfill({ json: { cep: "38402-288", logradouro: RUA, bairro: "Cazeca", localidade: "Uberlândia", uf: "MG", estado: "Minas Gerais" } }));
  await page.route("https://brasilapi.com.br/api/cep/**", (r) => r.fulfill({ json: { cep: "38402288", state: "MG", city: "Uberlândia", neighborhood: "Cazeca", street: RUA } }));
}

test.describe("t2403 — E1432: o endereço identificado campo a campo, com o aviso de privacidade @E1432", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: aviso no topo, cada valor no seu campo e a vista pública sem rua nem número`, async ({ browser }) => {
      const page = await entrar(browser, dono.email, senha);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await simularCep(page);
      await abrirNoEndereco(page);

      const etapa = page.getByTestId("etapa-onde-fica");
      const aviso = etapa.getByTestId("aviso-endereco-protegido");
      await expect(aviso).toBeVisible();
      await expect(aviso).toContainText("Seu endereço exato fica protegido.");
      await expect(aviso).toContainText("Ele não aparece no anúncio.");
      const [yAviso, yCampo] = await Promise.all([aviso.boundingBox(), etapa.locator("label").first().boundingBox()]);
      expect(yAviso!.y, "o aviso antes do primeiro campo").toBeLessThan(yCampo!.y);

      await page.getByTestId("cadastro-cep").fill("38402288");
      await expect(page.getByTestId("cadastro-cidade")).toHaveValue("Uberlândia", { timeout: 15_000 });
      await expect(page.getByTestId("cadastro-rua")).toHaveValue(RUA);
      await expect(page.getByTestId("cadastro-bairro")).toHaveValue("Cazeca");
      await expect(page.getByTestId("cadastro-estado")).toHaveValue("MG");
      await expect(page.getByTestId("cadastro-bairro")).not.toHaveValue("Minas Gerais");
      await page.getByTestId("cadastro-numero").fill("3441");

      const publica = page.getByTestId("vista-publica-endereco");
      await expect(publica).toContainText("Localização aproximada: bairro Cazeca.");
      await expect(publica).toContainText("Uberlândia, MG");
      await expect(publica).not.toContainText("Alexandrino");
      await expect(publica).not.toContainText("3441");
      await page.screenshot({ path: `tests/laboratorio/saida/t2403-e1432-${w}.png`, fullPage: true });
      await page.context().close();
    });
  }
});
