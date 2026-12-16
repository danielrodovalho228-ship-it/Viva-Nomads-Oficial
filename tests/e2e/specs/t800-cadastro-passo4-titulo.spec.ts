import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T800 — conformidade do cadastro (Passo 4, mockup 04, 01/11, Pista A): "Características do imóvel" sobre o cartão dos
  números e o lembrete "Você pode revisar e editar depois, a qualquer momento." abaixo dele. 390 e 1280.
  MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o desenho aprovado do protótipo substitui o mockup 04 — a pergunta e a
  ajuda no topo, sem o título do cartão nem o lembrete.
  E744 (tabela da Fable #3832, infra/tempo): conta e rascunho próprios, como os demais specs do assistente — com a conta
  compartilhada `proprietario` e `?etapa=detalhes`, a tela podia cair no Passo 1 com o aviso de rascunho. As asserções
  ficam iguais.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t800.${sufixo}@lab.vivanomads.test`, nome: "Diana Detalhes", role: "owner" as const };
const ids: { dono?: string; rascunho?: string } = {};

test.describe("T800 — Passo 4 com título e lembrete", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (conta e rascunho próprios).");
  test.describe.configure({ timeout: 120_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await prepararRascunho(ids.dono, `Studio t800 ${sufixo}`);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [390, 1280] as const) {
    test(`T800 — Passo 4 com título e lembrete (${largura} px)`, async ({ browser }) => {
      const page = await abrirPasso(browser, { email: dono.email, senha }, ids.rascunho!, "detalhes", largura);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o desenho aprovado abre na pergunta e na linha de ajuda ("Como é o
      // imóvel?" / "Conte só o que o morador vai usar.") e não tem o título "Características do imóvel" nem o lembrete de
      // editar depois (regra W-1: nada fora do bloco aprovado). A trava passa a prender isso.
      await expect(page.getByTestId("v2-detalhes")).toBeVisible({ timeout: 20_000 });
      // Asserção alterada (E1436 fatia 1, 12/12): a Etapa 4 junta detalhes e comodidades, com o título e o porquê do mockup e1436.
      await expect(page.getByTestId("passo-titulo")).toHaveText("Detalhes e comodidades");
      await expect(page.getByText("É o que o morador compara entre anúncios. O que veio das fotos está marcado e só fica com o seu toque.", { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Características do imóvel" })).toHaveCount(0);
      await expect(page.getByTestId("espaco-editar-depois")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.screenshot({ path: `${SAIDA}/t800-passo4-${largura}.png` });
      await page.context().close();
    });
  }
});
