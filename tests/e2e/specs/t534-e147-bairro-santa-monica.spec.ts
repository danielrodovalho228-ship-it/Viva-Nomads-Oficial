// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirNoEndereco, noPasso } from "../fixtures/cadastro";

/*
  T534 — E147 (#1379), guarda permanente da Pista C: o caminho do CEP (a t476 da Pista A só digita "Minas Gerais").
  CEP de Uberlândia com as consultas de CEP simuladas (ViaCEP e BrasilAPI, como na t195):
   1. o CEP devolve bairro "Santa Mônica": o campo e o rascunho gravado (draft_data.neighborhood) ficam "Santa Mônica",
      nunca "Minas Gerais"; e o valor continua lá depois de ir ao Passo 4 e voltar, e depois de recarregar;
   2. (E429, 02/11) o CEP devolve "Minas Gerais" no bairro — bairro oficial de Uberlândia: o campo e o rascunho ficam
      "Minas Gerais", sem erro. E1432 (12/12): o número não confirma (o Geocoding não conhece este endereço), então aparece
      o AVISO "veio do CEP e também é o nome do estado", que não trava.
  A 390 e 1280 px.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t534.${sufixo}@lab.vivanomads.test`, nome: "Mônica Bairro", role: "owner" as const };
const ids: Record<string, string> = {};

async function simularCep(page: Page, bairro: string) {
  await page.route("https://viacep.com.br/ws/**", (r) =>
    r.fulfill({ json: { cep: "38408-100", logradouro: "Avenida João Naves de Ávila", bairro, localidade: "Uberlândia", uf: "MG", estado: "Minas Gerais" } }),
  );
  await page.route("https://brasilapi.com.br/api/cep/**", (r) =>
    r.fulfill({ json: { cep: "38408100", state: "MG", city: "Uberlândia", neighborhood: bairro, street: "Avenida João Naves de Ávila" } }),
  );
}

async function rascunhoGravado(): Promise<Record<string, unknown> | null> {
  const { data } = await adm().from("properties").select("draft_data").eq("owner_id", ids.dono).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data?.draft_data as Record<string, unknown> | null) ?? null;
}

test.describe("T534 — E147: bairro Santa Mônica pelo CEP, nunca o estado", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });
  // E744 (tabela da Fable #3832): os casos não dependem um do outro — cada um começa sem rascunho da conta (antes, o
  // rascunho do caso anterior abria o aviso "Continuar / Começar outro" e o caso seguinte caía fora do Passo 3).
  test.beforeEach(async () => {
    const { error } = await adm().from("properties").delete().eq("owner_id", ids.dono);
    expect(error).toBeNull();
  });

  for (const w of [390, 1280] as const) {
    test(`1. a ${w} px: CEP de Uberlândia grava "Santa Mônica" e o valor persiste`, async ({ browser }) => {
      const page = await entrar(browser, dono.email, senha);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await simularCep(page, "Santa Mônica");
      await abrirNoEndereco(page);
      await page.getByTestId("cadastro-cep").fill("38408100");
      const bairro = page.getByTestId("cadastro-bairro");
      await expect(bairro).toHaveValue("Santa Mônica", { timeout: 15_000 });
      // E1432 (mockup aprovado; substitui a decisão do #4433 de mostrar "Uberlândia (MG)"): a cidade só com a cidade, a UF no campo Estado.
      await expect(page.getByTestId("cadastro-cidade")).toHaveValue("Uberlândia");
      await page.getByTestId("cadastro-numero").fill("2121");
      await page.waitForTimeout(2_500);
      await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 15_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
      await expect.poll(async () => (await rascunhoGravado())?.neighborhood ?? null, { timeout: 15_000 }).toBe("Santa Mônica");
      // A mesma decisão: a UF só se MOSTRA; o rascunho grava a cidade sem "(MG)".
      expect((await rascunhoGravado())?.city, "a cidade gravada vem sem a UF").toBe("Uberlândia");

      // Sai para o Passo 4 e volta.
      await page.getByTestId("cadastro-continuar").click();
      // Asserção alterada (E1436 fatia 1, 11/12): depois do Endereço vem agora o passo das Fotos (antes, os Detalhes).
      await noPasso(page, "fotos", 20_000);
      await page.getByTestId("cadastro-voltar").click();
      await noPasso(page, "endereco", 20_000);
      await expect(bairro).toHaveValue("Santa Mônica");
      // Recarrega o rascunho.
      await page.reload({ waitUntil: "domcontentloaded" });
      await noPasso(page, "endereco", 30_000);
      await expect(page.getByTestId("cadastro-bairro")).toHaveValue("Santa Mônica", { timeout: 15_000 });
      expect((await rascunhoGravado())?.neighborhood).not.toBe("Minas Gerais");
      await page.screenshot({ path: `tests/laboratorio/saida/t534-santa-monica-${w}.png` });
      await page.context().close();
    });
  }

  // E429 (02/11) substitui o caso 2 do E147: o bairro do CEP é autoritativo — "Minas Gerais" é bairro de Uberlândia.
  test("2. a 390 px: o CEP que devolve 'Minas Gerais' no bairro grava 'Minas Gerais', só avisa e não trava", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 390, height: 844 });
    await simularCep(page, "Minas Gerais");
    await abrirNoEndereco(page);
    await page.getByTestId("cadastro-cep").fill("38408100");
    // E1432 (mockup aprovado; substitui a decisão do #4433 de mostrar "Uberlândia (MG)"): a cidade só com a cidade, a UF no campo Estado.
    await expect(page.getByTestId("cadastro-cidade")).toHaveValue("Uberlândia", { timeout: 15_000 });
    await expect(page.getByTestId("cadastro-bairro")).toHaveValue("Minas Gerais");
    // E1432: só o CEP disse o nome do próprio estado e o número não confirmou — aviso, nunca erro.
    await expect(page.getByTestId("aviso-bairro")).toContainText("veio do CEP e também é o nome do estado");
    await page.getByTestId("cadastro-numero").fill("2121");
    await page.waitForTimeout(2_500);
    await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 15_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
    await expect.poll(async () => (await rascunhoGravado())?.neighborhood ?? null, { timeout: 15_000 }).toBe("Minas Gerais");
    await page.context().close();
  });
});
