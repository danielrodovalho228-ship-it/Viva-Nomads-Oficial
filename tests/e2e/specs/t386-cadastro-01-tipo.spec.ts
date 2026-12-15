import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T386 — Assistente de cadastro em 10 passos, entrega 01 (mockup cadastro-imovel-01, Entrega 3 do CONTA-A).
 *   1. Topo "Passo 1 de 10" com a barra; um H1 só, "Que tipo de imóvel você vai anunciar?" (E1328, etapa D); os nove
 *      tipos à vista em linhas, nenhum marcado de início (W-3), com a foto carregando de verdade.
 *      No computador, a "Visualização do anúncio · Ao vivo" ao lado. Sem rolagem lateral, e nada fixo cobrindo o
 *      "Continuar". 390 e 1280, com prints.
 *   2. Escolher o tipo marca o cartão e a prévia muda na hora; "Continuar" leva ao passo 2 (Fotos) e "Voltar" volta
 *      com o tipo escolhido; a escolha fica no rascunho.
 */
const SAIDA = "tests/laboratorio/saida";

async function semRolagemLateral(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

/** O centro do botão está livre: nenhum elemento fixo (barra de fotos, "Fale com a Viva") por cima dele. */
async function continuarLivre(p: Page) {
  const botao = p.getByTestId("cadastro-continuar");
  await botao.scrollIntoViewIfNeeded();
  const livre = await botao.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!topo && (topo === el || el.contains(topo));
  });
  expect(livre, "nenhum elemento fixo por cima do Continuar").toBe(true);
}

test.describe("T386 — Cadastro 01: Tipo do imóvel (cadastro-imovel-01)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const dono = { email: `dono.t386.${novoSufixo()}@lab.vivanomads.test`, nome: "Rui Teixeira", role: "owner" as const };
  let id = "";
  test.beforeAll(async () => {
    id = await criarConta(dono, senha);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  for (const w of [1280, 390]) {
    test(`1. a ${w} px: o passo 1 do desenho`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await p.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "networkidle" });
      // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" (mockup e1436) e a ordem é a nova: o Tipo é a Etapa 1.
      await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 1 de 10 · /);
      // E1328 (etapa C), mudança declarada: a barra do rodapé é o passo (1 de 10), como nas capturas aprovadas.
      await expect(p.getByRole("progressbar", { name: "Progresso do cadastro" })).toHaveAttribute("aria-valuenow", "1");
      await expect(p.locator("h1")).toHaveCount(1);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o cabeçalho do protótipo aprovado — a pergunta nova e a linha de ajuda.
      // Asserção alterada (E1436 fatia 1, 12/12): o título e a linha do porquê do mockup e1436.
      await expect(p.locator("h1")).toHaveText("Que tipo de imóvel é?");
      await expect(p.getByText("O tipo certo faz o seu anúncio aparecer nas buscas certas.", { exact: true })).toBeVisible();
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): os NOVE tipos à vista, em linhas, nesta ordem (antes, Casa,
      // Apartamento e Quarto à vista e os outros em "Ver mais tipos", E607 — o botão saiu); e nada nasce decidido (W-3):
      // nenhum tipo marcado de início (antes, Apartamento).
      const conteudo = p.getByTestId("v2-conteudo");
      await expect(conteudo.locator('label[data-testid^="v2-tipo-"]')).toHaveText([
        "Apartamento", "Casa", "Studio / kitnet", "Casa de condomínio", "Cobertura", "Loft", "Flat / apart-hotel", "Quarto privativo", "Chácara/Sítio",
      ]);
      for (const t of ["apartamento", "casa", "studio", "casa_condominio", "cobertura", "loft", "flat", "quarto", "chacara"]) {
        await expect(conteudo.getByTestId(`v2-tipo-${t}`)).toBeVisible();
        await expect(conteudo.getByTestId(`v2-tipo-${t}`).locator("input")).not.toBeChecked();
      }
      await expect(p.getByTestId("tipos-ver-mais")).toHaveCount(0);
      // As fotos das linhas carregam de verdade.
      for (const t of ["apartamento", "quarto"]) {
        const img = p.getByTestId(`v2-tipo-${t}`).locator("img");
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 15_000 }).toBe(true);
      }
      if (w === 1280) {
        await expect(p.getByTestId("previa-anuncio")).toBeVisible();
        // E744 (asserção alterada, tabela da Fable #3832): a prévia não usa mais o tipo como título ("Título ainda não
        // definido" até o Passo 7); o tipo escolhido segue nos chips da prévia.
        await expect(p.getByTestId("previa-titulo")).toHaveText("Título ainda não definido");
        // MUDANÇA DECLARADA (E1328, etapa D — Passo 1, W-3): sem tipo escolhido, a prévia não mostra tipo nenhum (antes,
        // "Apartamento", o tipo que vinha marcado); o chip do tipo escolhido é provado no teste 2.
        // Os chips da prévia são o tipo, "Mobiliado" e "Pet-friendly": sem tipo escolhido, só podem sobrar os dois últimos.
        await expect.poll(async () => (await p.getByTestId("previa-chips").locator("li").allTextContents()).map((t) => t.trim()).filter((t) => t !== "Mobiliado" && t !== "Pet-friendly")).toEqual([]);
        await expect(p.getByTestId("previa-estado")).toContainText("Rascunho");
      } else {
        await expect(p.getByTestId("previa-anuncio")).toBeHidden();
      }
      await expect(p.locator("main")).not.toContainText(/hósped|viajante|reserva|comiss/i);
      await semRolagemLateral(p);
      await continuarLivre(p);
      // O print começa do topo do passo ("Passo 1 de 10"): no computador quem rola é o <main> do painel.
      await p.evaluate(() => {
        document.querySelector("[data-painel-main]")?.scrollTo(0, 0);
        window.scrollTo(0, 0);
      });
      await p.screenshot({ path: `${SAIDA}/t386-tipo-${w}.png`, fullPage: true });
      await p.context().close();
    });
  }

  test("2. escolher o tipo atualiza a prévia; Continuar leva às Fotos e Voltar mantém a escolha", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "networkidle" });
    // E1328 (etapa D, Passo 1, W-3): sem tipo, o Continuar não avança e diz o que falta, junto da lista e na caixa do passo.
    await p.getByTestId("cadastro-continuar").click();
    await expect(p.getByTestId("v2-conteudo").getByTestId("v2-erro")).toHaveText("Escolha um tipo para continuar.");
    await expect(p.getByTestId("passo-erros")).toContainText("Escolha um tipo para continuar.");
    // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" (mockup e1436) e a ordem é a nova: o Tipo é a Etapa 1.
    await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 1 de 10 · /);
    // E1328 (etapa D, Passo 1): o tipo é a linha v2-tipo-{valor} (label com o rádio nativo; antes, o cartão tipo-{valor}
    // com aria-checked).
    await p.getByTestId("v2-tipo-casa").click();
    await expect(p.getByTestId("v2-tipo-casa").locator("input")).toBeChecked();
    await expect(p.getByTestId("v2-tipo-apartamento").locator("input")).not.toBeChecked();
    await expect(p.getByTestId("previa-titulo")).toHaveText("Título ainda não definido");
    await expect(p.getByTestId("previa-chips")).toContainText("Casa");
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): Studio já está à vista (antes, em "Ver mais tipos", E607).
    await p.getByTestId("v2-tipo-studio").click();
    await expect(p.getByTestId("v2-tipo-studio").locator("input")).toBeChecked();
    await expect(p.getByTestId("v2-tipo-casa").locator("input")).not.toBeChecked();
    await expect(p.getByTestId("previa-titulo")).toHaveText("Título ainda não definido");
    await expect(p.getByTestId("previa-chips")).toContainText("Studio / kitnet");

    await p.getByTestId("cadastro-continuar").click();
    // Asserção alterada (E1436 fatia 1, 11/12): depois do Tipo vem o Endereço (Etapa 2, "Onde fica o imóvel?"), não as Fotos.
    await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 2 de 10 · Endereço$/);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o título é a pergunta do protótipo aprovado.
    await expect(p.locator("h1")).toHaveText("Onde fica o imóvel?");
    await p.screenshot({ path: `${SAIDA}/t386-passo2-1280.png` });
    await p.getByTestId("cadastro-voltar").click();
    // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" (mockup e1436) e a ordem é a nova: o Tipo é a Etapa 1.
    await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 1 de 10 · /);
    await expect(p.getByTestId("v2-tipo-studio").locator("input")).toBeChecked();
    await p.context().close();
  });
});
