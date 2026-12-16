import { abrirGrupoComodidades } from "../fixtures/cadastro";
import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T691 — E259 (5)(6)(7)(8) (prova de publicação do QA, 30/10). 1280 e 390, com prints.
   (5) Passo 1: os 9 tipos com foto carregada, todos à vista (E1328: linhas; antes, cartões atrás do "Ver mais tipos").
   (6) Passo 3 → Continuar → Passo 4: "Pessoas" vazio mostra um número (MUDANÇA DECLARADA, E1328 etapa D — W-3: o "0"
       do desenho, sem a sugestão posta sozinha).
   (7) Passo 5: o texto do Essencial não diz mais "sem foto nenhuma" (o mínimo de 8 fotos continua).
   (8) Passo 10: as declarações (E271: só no bloco delas, sem linha do Passo 1 na lista do que falta).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t691.${sufixo}@lab.vivanomads.test`, nome: "Rui Polimento", role: "owner" as const };
const ids: Record<string, string> = {};
const END = { cep: "38400-060", street: "Rua Santos Dumont", numero: "100", neighborhood: "Centro", city: "Uberlândia", uf: "MG" };

test.describe("T691 — E259: polimento dos Passos 1, 4, 5 e 10", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    for (const w of [1280, 390]) ids[`r${w}`] = await prepararRascunho(ids.dono, `Studio Polimento ${w} ${sufixo}`, { ...END });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [1280, 390] as const) {
    test(`${w} px — (5) fotos dos tipos, (6) Pessoas sugerido, (7) texto do Essencial, (8) Declarações do imóvel`, async ({ browser }) => {
      const conta = { email: dono.email, senha };
      // (5)
      const p1 = await abrirPasso(browser, conta, ids[`r${w}`], "tipo", w);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): os nove tipos estão à vista, em linhas, cada uma com a foto; saiu o
      // "Ver mais tipos" (E607, que abria a grade dos nove a partir de três).
      await expect(p1.getByTestId("tipos-ver-mais")).toHaveCount(0);
      const fotos = p1.getByTestId("v2-conteudo").locator('label[data-testid^="v2-tipo-"] img');
      await expect(fotos).toHaveCount(9, { timeout: 30_000 });
      for (let i = 0; i < 9; i++) await expect(fotos.nth(i)).toBeVisible();
      await expect
        .poll(() => fotos.evaluateAll((els) => els.filter((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0).length), { timeout: 20_000 })
        .toBe(9);
      await p1.screenshot({ path: `${SAIDA}/t691-tipos-${w}.png` });
      await p1.context().close();

      // (6)
      // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova os Detalhes vêm depois das Fotos (Passo 3), não do Endereço.
      const p3 = await abrirPasso(browser, conta, ids[`r${w}`], "fotos", w);
      await p3.getByTestId("cadastro-continuar").click();
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 4, regra W-3: nada nasce decidido): chegar ao Passo 4 já não põe a
      // sugestão no "Pessoas". O vazio mostra o "0" do desenho aprovado (nunca em branco, o que o E259 (6) corrigia) e o
      // campo continua não preenchido até o dono escolher.
      const pessoas = p3.getByTestId("cadastro-capacidade");
      await expect(pessoas).toHaveValue("", { timeout: 20_000 });
      await expect(pessoas).toHaveAttribute("placeholder", "0");
      await expect(p3.getByTestId("v2-contador-pessoas")).toContainText("Pessoas");
      await expect(p3.getByTestId("v2-contador-pessoas").getByTestId("marca-sugerido")).toHaveCount(0);
      await p3.getByTestId("v2-contador-pessoas").scrollIntoViewIfNeeded();
      await p3.screenshot({ path: `${SAIDA}/t691-pessoas-${w}.png` });
      await p3.context().close();

      // (7)
      const p5 = await abrirPasso(browser, conta, ids[`r${w}`], "comodidades", w);
      // MUDANÇA DECLARADA (E1328, etapa D — regra W-1): o nível, a acessibilidade e o que há perto são grupos fechados da 5.3.
      await abrirGrupoComodidades(p5, "nivel");
      const essencial = p5.getByTestId("nivel-cadastro-declarado");
      await expect(essencial).toContainText("não pede foto de cada item", { timeout: 30_000 });
      await expect(essencial).not.toContainText("sem foto nenhuma");
      await p5.context().close();

      // (8)
      // Asserção alterada (E1436 fatia 1, 12/12): o bloco das declarações sai da revisão para a etapa 9, Documentos e
      // confiança; a revisão continua sem a linha do Passo 1.
      const p10 = await abrirPasso(browser, conta, ids[`r${w}`], "documentos", w);
      // E271: as declarações ficam só no bloco delas; a lista não tem a linha do Passo 1.
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o bloco é o fieldset
      // "Declarações" da Revisão (v2-revisao-declaracoes, sempre à vista), com as duas caixas; sem seção em acordeão.
      const linha = p10.getByTestId("v2-revisao-declaracoes");
      await expect(linha).toBeVisible({ timeout: 30_000 });
      await expect(linha.locator(":scope > legend")).toHaveText("Declarações");
      await expect(linha.getByTestId("v2-declaracao-iptu")).toBeVisible();
      await expect(linha.getByTestId("v2-declaracao-habitavel")).toBeVisible();
      await linha.scrollIntoViewIfNeeded();
      await p10.screenshot({ path: `${SAIDA}/t691-conferencia-${w}.png` });
      await p10.goto(`/dashboard/imoveis/novo?draft=${ids[`r${w}`]}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      await expect(p10.getByTestId("v2-revisao-falta")).toBeVisible({ timeout: 30_000 });
      await expect(p10.getByTestId("v2-revisao-passo-1")).toHaveCount(0);
      await p10.context().close();
    });
  }
});
