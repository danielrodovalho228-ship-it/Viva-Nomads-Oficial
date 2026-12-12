import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T646 — conformidade do assistente de cadastro com os mockups cadastro-imovel-01..10 (29/10): o título do passo fica
  sempre na mesma altura. O estado do rascunho ("Salvando…" / "Guardado há N s") mora no rodapé fixo (E1328, etapa C;
  antes, na linha do selo "Anunciar imóvel"), e não numa linha que nascia no 1º salvamento e empurrava o passo inteiro
  para baixo no meio da digitação.
  A 1280 e 390 px: o título não se move ao salvar, e fica na mesma altura do passo 1 ao 2 e ao 7.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t646.${sufixo}@lab.vivanomads.test`, nome: "Lia Titulo", role: "owner" as const };
const ids: Record<string, string> = {};

const topoTitulo = (p: Page) => p.getByTestId("passo-titulo").evaluate((h) => Math.round(h.getBoundingClientRect().top + (document.querySelector("main")?.scrollTop ?? 0) + window.scrollY));

test.describe("T646 — cadastro: o título do passo não pula ao salvar", { tag: ["@sensivel-carga"] }, () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    ids.r = await criarImovelPronto(ids.dono, `Rascunho t646 ${sufixo}`);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — mesma altura antes e depois do 'Salvo', e do passo 1 ao 2 e ao 7`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });

      await p.goto(`/dashboard/imoveis/novo?draft=${ids.r}&etapa=tipo`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("passo-titulo")).toBeVisible({ timeout: 30_000 });
      await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const noPasso1 = await topoTitulo(p);

      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o Passo 1 passou ao cabeçalho do desenho aprovado (CabecalhoPasso,
      // o mesmo dos Passos 2, 5, 9 e 10); "mesma altura" prova-se entre passos com o mesmo cabeçalho (1 e 2).
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 7): o Passo 7 migrou para o mesmo cabeçalho — volta a comparação do 1
      // com o 7, além de o 7 provar que não pula ao salvar.
      await p.goto(`/dashboard/imoveis/novo?draft=${ids.r}&etapa=fotos`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("passo-titulo")).toHaveText("As fotos do imóvel", { timeout: 30_000 }); // Asserção alterada (E1436 fatia 1, 12/12): o título do mockup e1436.
      await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const noPasso2 = await topoTitulo(p);

      await p.goto(`/dashboard/imoveis/novo?draft=${ids.r}&etapa=descricao`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("cadastro-descricao")).toBeVisible({ timeout: 30_000 });
      await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const antes = await topoTitulo(p);
      await p.getByTestId("cadastro-descricao").fill(`Apartamento mobiliado, pronto para morar, perto do centro (${sufixo}).`);
      const estado = p.getByTestId("estado-salvamento");
      await expect(estado).toHaveText(/^Guardado há/, { timeout: 20_000 });
      const depois = await topoTitulo(p);
      // E1328 (etapa C), mudança declarada: o estado mora no rodapé fixo (fora do fluxo da página), não acima do título.
      const mesmaLinha = await p.evaluate(() => !!document.querySelector("[data-testid=assistente-rodape] [data-testid=estado-salvamento]"));
      console.log(`t646|${largura}|${JSON.stringify({ noPasso1, noPasso2, antes, depois, mesmaLinha })}`);
      expect(depois, "o título não se move ao salvar").toBe(antes);
      expect(noPasso2, "mesma altura no passo 1 e no 2 (o mesmo cabeçalho do desenho)").toBe(noPasso1);
      expect(antes, "mesma altura no passo 1 e no 7 (o mesmo cabeçalho do desenho)").toBe(noPasso1);
      expect(mesmaLinha, "'Guardado' no rodapé").toBe(true);
      await p.screenshot({ path: `${SAIDA}/t646-descricao-${largura}.png` });
      await p.context().close();
    });
  }
});
