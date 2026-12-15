import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { PROPERTY_TYPES } from "../../../src/lib/amenities";
import { FRASE_PUBLICAR_COM_PENDENCIAS, SALVAR_E_SAIR, TEXTO_CONVENCAO_NAO_SEI, TITULO_PODE_MELHORAR, TITULO_SEU_IMOVEL } from "../../../src/lib/anuncio/revisao-etapa10";
import { REVISAO } from "../../../src/lib/prototipos/cadastro/textos";
import { TEXTO_CAUCAO_CADASTRO } from "../../../src/lib/anuncio/nada-nasce-decidido";
import { BASE_DA_TAXA } from "../../../src/lib/cobranca/bolso";

/*
  t2405 — Etapa 10 do cadastro (Revisão), pacote de defeitos do coordenador (11/12), no ecrã real, a 390 e a 1280:
  1. "O seu imóvel" no topo mostra o tipo GRAVADO; o "Alterar" abre a lista inteira, igual a PROPERTY_TYPES (na ordem);
     mudar para "Casa de condomínio" faz aparecer a convenção do condomínio; mudar para "Chácara/Sítio" faz aparecer o
     bloco próprio e a pendência dela em "Para publicar, falta"; os dados de base têm cada um o seu "Alterar".
  2. "Para publicar, falta: N" com um "Resolver" por item; "Pode melhorar depois (não impede publicar)" separada; nenhum
     item nas duas.
  3. A frase partida ("Publica com pendência…") não existe; 4. o "Não sei" diz a consequência verdadeira;
  5. um só botão de guardar, "Salvar e sair"; o rodapé continua "Publicar anúncio".
  6. (coordenador, 11/12) "Caução e taxa": a caução lida de REGRA_CAUCAO (com a cláusula por bloco) e a base da taxa escrita;
     o grupo do alcance limitado não aparece vazio (hoje o documento impede publicar; o rascunho do teste já o tem).
  Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2405";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2405.${sufixo}@lab.vivanomads.test`, nome: "Revisão Etapa Dez", role: "owner" as const };
const ids: string[] = [];
let rascunho = "";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  if (!NO_LABORATORIO) return;
  ids.push(await criarConta(dono, senha));
  rascunho = await prepararRascunho(ids[0], "Casa no Centro", { propertyType: "casa", neighborhood: "Centro", city: "Uberlândia", bedrooms: "2", bathrooms: "1", maxGuests: "3" });
});
test.afterAll(async () => apagarContas(ids));

const falta0 = (page: Page) => page.getByTestId("v2-revisao-falta");

async function escolherTipo(page: Page, valor: string) {
  await page.getByTestId("revisao-tipo-alterar").click();
  await page.getByTestId(`revisao-tipo-opcao-${valor}`).click();
  await expect(page.getByTestId("revisao-tipo")).toHaveAttribute("data-tipo", valor);
}

for (const largura of [390, 1280] as const) {
  test(`${largura}: a revisão mostra o tipo gravado, a lista de tipos é a de PROPERTY_TYPES e mudar o tipo volta a conferir`, async ({ browser }) => {
    test.skip(!NO_LABORATORIO, "Só no laboratório.");
    test.setTimeout(180_000);
    const page = await abrirPasso(browser, { email: dono.email, senha }, rascunho, "revisao", largura);
    const seu = page.getByTestId("revisao-seu-imovel");
    await expect(seu).toBeVisible();
    await expect(seu.getByRole("heading", { name: TITULO_SEU_IMOVEL })).toBeVisible();
    // O bloco vem antes da lista do que falta.
    const ySeu = (await seu.boundingBox())!.y;
    const yFalta = (await page.getByTestId("v2-revisao-falta").boundingBox())!.y;
    expect(ySeu).toBeLessThan(yFalta);

    // 1: o tipo gravado no rascunho.
    await expect(page.getByTestId("revisao-tipo")).toHaveText("Casa");
    await expect(page.getByTestId("revisao-tipo")).toHaveAttribute("data-tipo", "casa");
    // Os dados de base, cada um com o seu "Alterar".
    await expect(page.getByTestId("revisao-dado-endereco")).toContainText("Centro, Uberlândia");
    await expect(page.getByTestId("revisao-dado-quartos")).toContainText("2");
    await expect(page.getByTestId("revisao-dado-banheiros")).toContainText("1");
    await expect(page.getByTestId("revisao-dado-pessoas")).toContainText("3");
    for (const k of ["endereco", "quartos", "camas", "banheiros", "pessoas", "mobiliado"]) await expect(page.getByTestId(`revisao-alterar-${k}`)).toBeVisible();

    // A lista do "Alterar" é igual à de PROPERTY_TYPES (rótulos, na ordem).
    await page.getByTestId("revisao-tipo-alterar").click();
    await expect(page.getByTestId("revisao-tipos").getByRole("radio")).toHaveText(PROPERTY_TYPES.map((t) => t.label));
    await page.getByTestId("revisao-tipo-alterar").click();
    await expect(page.getByTestId("revisao-tipos")).toHaveCount(0);

    // Casa: sem a convenção do condomínio.
    await expect(page.getByTestId("declaracao-convencao")).toHaveCount(0);
    // 1: "Casa de condomínio" faz aparecer a convenção (pendência do condomínio); nada se apaga.
    await escolherTipo(page, "casa_condominio");
    await expect(page.getByTestId("revisao-tipo")).toHaveText("Casa de condomínio");
    await expect(page.getByTestId("revisao-dado-quartos")).toContainText("2");
    // Asserção alterada (E1436 fatia 1, 12/12): as declarações (e a convenção) moram na etapa 9, Documentos e confiança;
    // a pílula do topo leva lá e a da etapa 10 traz de volta à revisão.
    await page.getByTestId("v2-topo-passo-9").click();
    await expect(page.getByTestId("declaracao-convencao")).toBeVisible();
    // 4: o "Não sei" diz a consequência verdadeira; a frase partida não existe.
    await page.getByTestId("convencao-unknown").click();
    await expect(page.getByTestId("convencao-pendencia")).toHaveText(TEXTO_CONVENCAO_NAO_SEI);
    await page.getByTestId("v2-topo-passo-10").click();
    await expect(page.getByTestId("revisao-seu-imovel")).toBeVisible();
    await expect(page.getByText("Publica com pendência")).toHaveCount(0);
    await expect(page.getByTestId("revisao-depois-convencao")).toBeVisible();

    // 1: "Chácara/Sítio" faz aparecer o bloco próprio e a pendência dela.
    await escolherTipo(page, "chacara");
    await expect(page.getByTestId("revisao-tipo")).toHaveText("Chácara/Sítio");
    await expect(page.getByTestId("v2-grupos")).toContainText(REVISAO.grupos.chacara);
    await expect(page.getByTestId("v2-revisao-falta")).toContainText("Dados da chácara/sítio");
    await expect(falta0(page).locator(`[data-resolver="chacara"]`)).toBeVisible();

    // 2: "Para publicar, falta: N", com um "Resolver" por item; "Pode melhorar depois" separada; nenhum item nas duas.
    const falta = page.getByTestId("v2-revisao-falta");
    const titulo = (await falta.getByRole("heading").first().innerText()).trim();
    expect(titulo).toMatch(/^Para publicar, falta: \d+$/);
    const n = Number(titulo.split(": ")[1]);
    await expect(falta.locator("[data-resolver]")).toHaveCount(n);
    const depois = page.getByTestId("v2-revisao-depois");
    await expect(depois.getByRole("heading", { name: TITULO_PODE_MELHORAR })).toBeVisible();
    const itensFalta = (await falta.locator("[data-resolver]").evaluateAll((els) => els.map((e) => e.getAttribute("data-resolver")))) as string[];
    const itensDepois = await depois.locator("li").allInnerTexts();
    expect(itensDepois.length).toBeGreaterThan(0);
    const textosFalta = await falta.locator("li li span").allInnerTexts();
    for (const d of itensDepois) expect(textosFalta, `"${d}" nas duas listas`).not.toContain(d);
    expect(new Set(itensFalta).size).toBe(itensFalta.length);
    // 6: caução e taxa lidas das constantes; o grupo do alcance limitado, vazio hoje (o documento impede publicar), não aparece.
    const ct = page.getByTestId("revisao-caucao-taxa");
    await expect(ct).toContainText(TEXTO_CAUCAO_CADASTRO);
    await expect(ct.getByTestId("revisao-base-taxa")).toHaveText(BASE_DA_TAXA);
    await expect(page.getByTestId("v2-revisao-alcance")).toHaveCount(0);
    // 3: com pendências que impedem, a frase nova não aparece (a regra não deixa publicar).
    await expect(page.getByText(FRASE_PUBLICAR_COM_PENDENCIAS)).toHaveCount(0);

    // 5: um só botão de guardar; o principal continua "Publicar anúncio".
    await expect(page.getByRole("button", { name: SALVAR_E_SAIR })).toHaveCount(1);
    await expect(page.getByText("Salvar sem publicar")).toHaveCount(0);
    await expect(page.getByTestId("publicar-anuncio")).toHaveText("Publicar anúncio");

    // Volta ao tipo gravado (o rascunho segue igual para a outra largura) e guarda a captura.
    await escolherTipo(page, "casa");
    mkdirSync(SAIDA, { recursive: true });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SAIDA}/revisao-${largura}.png`, fullPage: true });
    await page.context().close();
  });
}
