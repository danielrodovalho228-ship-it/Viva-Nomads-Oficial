import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { abrirPasso, continuarFicaEm, prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T422 — E133 (levantamento do Daniel, 25/10; correção na Pista A). Passo 2, Fotos:
   1. E602 (05/11): abaixo de 8 fotos a contagem diz quantas faltam para PUBLICAR, mas o "Continuar" avança (as fotos
      são exigência para publicar, não para navegar); o índice de passos marca "Fotos" com pendência;
   2. com 8 fotos o "Continuar" avança para o Endereço (controle).
  A foto marcada como "não parece imóvel" que não vira a principal é da t468 · 2 (Pista A, #1373, com a marca por
  foto que o produto ganhou ali): este spec não repete.
  Só no laboratório.
  MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo aprovado): a contagem é o contador do protótipo ("3 de 8
  mínimas"); o que falta para publicar diz-se no "Para publicar, falta:" da moldura (uma cobrança só).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t422.${sufixo}@lab.vivanomads.test`, nome: "Fabia Fotos", role: "owner" as const };
const ids: { dono?: string; com3?: string; com8?: string } = {};

test.describe("T422 — E133 + E602: mínimo de 8 fotos para publicar, não para navegar", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.com3 = await prepararRascunho(ids.dono, `Studio 3 fotos ${sufixo}`, {}, 3);
    ids.com8 = await prepararRascunho(ids.dono, `Studio 8 fotos ${sufixo}`, {}, 8);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("1. com 3 fotos, a contagem diz o que falta para publicar e o Continuar avança (E602)", async ({ browser }) => {
    const page = await abrirPasso(browser, { email: dono.email, senha }, ids.com3!, "fotos");
    await expect(page.getByTestId("v2-fotos-contador")).toHaveText("3 de 8 mínimas", { timeout: 20_000 });
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a frase nova da lista (pendenciasParaPublicar).
    await expect(page.getByTestId("v2-para-publicar-falta")).toContainText("Mais 5 fotos (mínimo 8)");
    // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova as Fotos são o Passo 3 (seguem para os Detalhes) e o
    // Preço o Passo 6.
    await expect(page.getByTestId("v2-topo-passo-3")).toHaveAttribute("data-estado", "atual");
    await expect(page.getByTestId("cadastro-continuar"), "E602: as fotos seguram o publicar, não a navegação").toBeEnabled();
    await continuarFicaEm(page, "detalhes");
    await expect(page.getByTestId("v2-topo-passo-3")).toHaveAttribute("data-estado", "falta");
    // O índice (E1328, etapa C: a barra do topo da moldura nova) leva de volta (e adiante) a qualquer passo.
    await page.getByTestId("v2-topo-passo-6").click();
    await noPasso(page, "preco");
    await page.getByTestId("v2-topo-passo-3").click();
    await noPasso(page, "fotos");
    await page.context().close();
  });

  test("2. com 8 fotos, o Continuar avança para o Endereço", async ({ browser }) => {
    const page = await abrirPasso(browser, { email: dono.email, senha }, ids.com8!, "fotos");
    await expect(page.getByTestId("v2-fotos-contador")).toHaveText("8 de 8 mínimas", { timeout: 20_000 });
    // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova as Fotos seguem para os Detalhes.
    await continuarFicaEm(page, "detalhes");
    await page.context().close();
  });
});
