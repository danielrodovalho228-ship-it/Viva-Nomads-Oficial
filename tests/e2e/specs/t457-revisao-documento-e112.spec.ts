// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Browser } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirNoEndereco, irParaAntesDePublicar, noPasso } from "../fixtures/cadastro";

/*
  T457 — E112 (reprova ao vivo do E104): na Revisão (Passo 10), o aviso "Documento do imóvel ainda não enviado" dizia
  "Enviar no passo Endereço", mas o Passo 3 não tem mais o envio. Só no laboratório (contas novas).
   1. Com o endereço completo: a lista do que falta diz, no Passo 10, "Documento do imóvel aprovado (ainda não
      enviado)", e o "Enviar documento" do bloco "Antes de publicar" (sempre à vista, E1328) abre a escolha do arquivo
      ali mesmo. Nenhum "passo Endereço" na tela.
   2. Sem o número: o mesmo botão leva ao Passo 3 com o foco no número (o que falta para conferir o documento).
  A 390 e 1280 px, com prints do Passo 10.
  Reconferência pedida pelo Muse (31/10): os destinos dos botões do Passo 10, rodada no lab-crítico sobre a main atual.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: string[] = [];
const SAIDA = "tests/laboratorio/saida";

async function dono(browser: Browser, largura: number, chave: string) {
  const email = `dono.t457.${chave}.${largura}.${sufixo}@lab.vivanomads.test`;
  ids.push(await criarConta({ email, nome: `Rui Documento ${chave}`, role: "owner" }, senha));
  const page = await entrar(browser, email, senha);
  await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  return page;
}

test.describe("T457 — E112: o documento do imóvel se envia na própria Revisão", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas novas, CEP simulado).");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const largura of [390, 1280] as const) {
    test(`1. ${largura}px — com endereço: o 'Enviar documento' da seção abre a escolha do arquivo no Passo 10`, async ({ browser }) => {
      const page = await dono(browser, largura, "com");
      await page.route("https://viacep.com.br/ws/**", (r) =>
        r.fulfill({ json: { cep: "38400-100", logradouro: "Rua do Laboratório", bairro: "Centro", localidade: "Uberlândia", uf: "MG" } }),
      );
      await abrirNoEndereco(page);
      await page.getByTestId("cadastro-cep").fill("38400100");
      await expect(page.getByTestId("cadastro-rua")).toHaveValue("Rua do Laboratório", { timeout: 10_000 });
      await page.getByTestId("cadastro-numero").fill("102");
      await page.waitForTimeout(2_500);
      await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 15_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
      // Asserção alterada (E1436 fatia 1, 11/12): o documento é agora da etapa 9 (Documentos e confiança): a lista do que falta, na Revisão, mostra-o no grupo da etapa 9, e o envio faz-se na etapa 9.
      {
        const url = new URL(page.url());
        url.searchParams.set("etapa", "revisao");
        await page.goto(url.pathname + url.search, { waitUntil: "domcontentloaded" });
        await noPasso(page, "revisao");
        await expect(page.getByTestId("v2-revisao-passo-9")).toContainText("Documento do imóvel aprovado (ainda não enviado)");
      }
      await irParaAntesDePublicar(page);

      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem acordeão nem estado por
      // seção (data-estado, a linha "Ainda não enviado" da seção) — o documento é um item da lista do que falta
      // (pendenciasParaPublicar), no grupo do Passo 10, e resolve-se no bloco "Antes de publicar" (revisao-documento).
      // Asserção alterada (E1436 fatia 1, 11/12): o grupo da lista foi conferido acima na Revisão; o cartão do envio mora na etapa 9 (etapa-documentos), não no bloco "Antes de publicar".
      const secao = page.getByTestId("etapa-documentos").getByTestId("revisao-documento");
      await expect(secao).toBeVisible();
      await expect(secao.getByTestId("documento-estado")).toHaveCount(0);
      const botao = secao.getByTestId("documento-enviar");
      await expect(botao).toBeVisible();
      await expect(botao).toHaveText("Enviar documento");
      expect((await botao.boundingBox())!.height, "toque de 44 px").toBeGreaterThanOrEqual(44);
      await expect(page.locator("main")).not.toContainText("passo Endereço");
      await secao.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SAIDA}/t457-revisao-documento-${largura}.png` });

      const [escolha] = await Promise.all([page.waitForEvent("filechooser", { timeout: 5_000 }), botao.click()]);
      expect(escolha).toBeTruthy();
      // Asserção alterada (E1436 fatia 1, 11/12): o envio fica na etapa 9 (Documentos e confiança); o topo diz "Etapa N de 10 · nome".
      // Continua na etapa 9, com o cartão do envio à vista.
      await expect(page.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 9 de 10 · /);
      await expect(page.getByTestId("documento-vinculo")).toBeInViewport();
      await page.screenshot({ path: `${SAIDA}/t457-revisao-envio-${largura}.png` });
      await page.context().close();
    });

    test(`2. ${largura}px — sem o número: o botão leva ao Passo 3 com o foco no número`, async ({ browser }) => {
      const page = await dono(browser, largura, "sem");
      await page.route("https://viacep.com.br/ws/**", (r) =>
        r.fulfill({ json: { cep: "38400-100", logradouro: "Rua do Laboratório", bairro: "Centro", localidade: "Uberlândia", uf: "MG" } }),
      );
      // O mesmo começo do teste 1 (o rascunho salvo); depois o número sai — falta ele para conferir o documento.
      await abrirNoEndereco(page);
      await page.getByTestId("cadastro-cep").fill("38400100");
      await expect(page.getByTestId("cadastro-rua")).toHaveValue("Rua do Laboratório", { timeout: 10_000 });
      await page.getByTestId("cadastro-numero").fill("102");
      await page.waitForTimeout(2_500);
      await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 15_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
      await page.getByTestId("cadastro-numero").fill("");
      await page.waitForTimeout(3_500);
      await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 15_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
      await irParaAntesDePublicar(page);
      // E1328 (etapa D — Passo 10): o documento mora no bloco "Antes de publicar" (revisao-documento), sempre à vista.
      // Asserção alterada (E1436 fatia 1, 11/12): o documento mora na etapa 9 e o Endereço é a Etapa 2 na ordem nova (antes, Revisão e Passo 3).
      const botao = page.getByTestId("etapa-documentos").getByTestId("revisao-documento").getByTestId("documento-enviar");
      await botao.click();
      await expect(page.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 2 de 10 · /, { timeout: 10_000 });
      await expect(page.getByTestId("cadastro-numero")).toBeFocused({ timeout: 10_000 });
      await page.context().close();
    });
  }
});
