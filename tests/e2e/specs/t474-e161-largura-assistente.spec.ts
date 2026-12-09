import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TITULO_PASSO, noPasso, type PassoCadastro } from "../fixtures/cadastro";

/*
  T474 — E161: o assistente de cadastro na largura da página do imóvel (e da /dashboard/conta), lado a lado, passo a passo.
   1. Computador (1280 e 1536): nos 10 passos, a área do assistente tem a MESMA largura do conteúdo da página do imóvel
      (régua de 1536 px) e nunca fica mais estreita que o conteúdo da Conta; a prévia lateral tem a largura do cartão
      lateral do anúncio (22rem/26rem).
   2. "Ver no tamanho real": a prévia abre na régua do anúncio, com a foto do tamanho da galeria (480 px de altura).
   3. Celular (390): os 10 passos sem rolagem lateral; o botão "Ver no tamanho real" está no passo e abre a prévia.
  Prints de cada passo e das páginas de referência, para o QA lado a lado.
  E1328 (Cadastro v2, etapa C), mudanças declaradas: a moldura do assistente segue na régua de 1536 px, mas os passos
  usam a régua das capturas aprovadas (max-w-6xl: o formulário e a prévia de 22rem), e o rodapé alinha com eles; a 390,
  nos Passos 1–9 o "Ver no tamanho real" mora na prévia da folha do "Ver prévia" (no Passo 10, no fim do passo).
  Segunda mordida da Pista 3: a 390, o "Fechar" da prévia em tamanho real aberta da folha fica por cima dela (DEFEITO curado).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t474.${sufixo}@lab.vivanomads.test`, nome: "Lia Largura", role: "owner" as const };
const ids: Record<string, string> = {};
const PASSOS = Object.keys(TITULO_PASSO) as PassoCadastro[];
const largura = (p: Page, testid: string) => p.getByTestId(testid).first().evaluate((e) => Math.round(e.getBoundingClientRect().width));

test.describe("T474 — E161: assistente na largura do anúncio", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Régua t474 ${sufixo}`, { ativo: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [1280, 1536] as const) {
    test(`1–2. a ${w} px: os 10 passos na régua do anúncio; prévia do tamanho do cartão; tamanho real`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: 900 });

      // As réguas de referência: a página do imóvel e a Conta.
      await p.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("imovel-largura-total")).toBeVisible({ timeout: 30_000 });
      const imovel = await largura(p, "imovel-largura-total");
      const cartao = await p.locator("#cartao-preco").evaluate((e) => Math.round(e.getBoundingClientRect().width));
      await p.screenshot({ path: `${SAIDA}/t474-ref-imovel-${w}.png` });
      await p.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
      const casca = p.locator("[data-conta-casca]");
      await expect(casca).toBeVisible({ timeout: 30_000 });
      const conta = await casca.evaluate((e) => Math.round(e.getBoundingClientRect().width));
      await p.screenshot({ path: `${SAIDA}/t474-ref-conta-${w}.png` });

      for (const passo of PASSOS) {
        await p.goto(`/dashboard/imoveis/novo?etapa=${passo}`, { waitUntil: "domcontentloaded" });
        await noPasso(p, passo, 30_000);
        const assistente = await largura(p, "assistente-largura");
        expect(Math.abs(assistente - imovel), `${passo}: assistente ${assistente} × imóvel ${imovel}`).toBeLessThanOrEqual(1);
        expect(assistente, `${passo}: assistente ${assistente} × conta ${conta}`).toBeGreaterThanOrEqual(conta);
        if (passo !== "revisao") {
          // E1328 (etapa C), mudança declarada: a prévia tem os 22rem das capturas aprovadas, e deixa de ter a largura do
          // cartão do anúncio, que a partir de 1280 (xl) tem 26rem (a premissa corrigida na mordida da Pista 3).
          const previa = await largura(p, "novo-resumo");
          expect(previa, `${passo}: prévia ${previa} × 22rem`).toBe(352);
          expect(cartao, `o cartão do anúncio a ${w} px tem 26rem`).toBe(416);
        }
        // O rodapé do fluxo alinha com as bordas do passo (E1328: a régua das capturas): "Voltar" à esquerda, o primário à direita.
        const borda = await p.getByTestId("novo-duas-colunas").evaluate((e) => {
          const r = e.getBoundingClientRect();
          const cs = getComputedStyle(e);
          return { esq: Math.round(r.left + parseFloat(cs.paddingLeft)), dir: Math.round(r.right - parseFloat(cs.paddingRight)) };
        });
        const linha = await p.locator('[data-testid="assistente-rodape"] > div').nth(1).evaluate((e) => {
          const r = e.getBoundingClientRect();
          const cs = getComputedStyle(e);
          return { esq: Math.round(r.left + parseFloat(cs.paddingLeft)), dir: Math.round(r.right - parseFloat(cs.paddingRight)) };
        });
        expect(Math.abs(linha.esq - borda.esq), `${passo}: rodapé à esquerda (rodapé ${JSON.stringify(linha)} × conteúdo ${JSON.stringify(borda)}, janela ${w})`).toBeLessThanOrEqual(1);
        expect(Math.abs(linha.dir - borda.dir), `${passo}: rodapé à direita (rodapé ${JSON.stringify(linha)} × conteúdo ${JSON.stringify(borda)}, janela ${w})`).toBeLessThanOrEqual(1);
        expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), passo).toBeLessThanOrEqual(1);
        await p.screenshot({ path: `${SAIDA}/t474-passo-${passo}-${w}.png` });
      }

      // 2. O tamanho real, a partir da prévia lateral (Passo 8).
      await p.goto("/dashboard/imoveis/novo?etapa=preco", { waitUntil: "domcontentloaded" });
      await noPasso(p, "preco", 30_000);
      await p.getByTestId("novo-resumo").getByTestId("previa-tamanho-real-abrir").click();
      const real = p.getByTestId("previa-tamanho-real");
      await expect(real).toBeVisible();
      // Por cima de tudo: o "Fechar" da prévia é o que está no topo da tela, não o "Sair" do assistente.
      const noTopo = await p.evaluate(() => document.elementFromPoint(window.innerWidth - 40, 30)?.closest("[data-testid]")?.getAttribute("data-testid"));
      expect(noTopo).toBe("previa-tamanho-real-fechar");
      const rodapeCoberto = await p.evaluate(() => {
        const r = document.querySelector('[data-testid="assistente-rodape"]')!.getBoundingClientRect();
        return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-testid="previa-tamanho-real"]') != null;
      });
      expect(rodapeCoberto, "o rodapé do assistente fica por baixo da prévia").toBe(true);
      expect(Math.abs((await largura(p, "previa-real-largura")) - imovel)).toBeLessThanOrEqual(1);
      // A galeria do computador (o mosaico); o carrossel do celular fica escondido nesta largura.
      const mosaico = real.getByTestId("galeria-mosaico");
      await expect(mosaico.getByTestId("galeria-tile-0")).toBeVisible();
      const alturaFoto = await mosaico.locator(".h-\\[480px\\]").first().evaluate((e) => Math.round(e.getBoundingClientRect().height));
      expect(alturaFoto).toBe(480);
      expect(Math.abs((await real.locator("#cartao-preco").evaluate((e) => Math.round(e.getBoundingClientRect().width))) - cartao)).toBeLessThanOrEqual(1);
      await p.screenshot({ path: `${SAIDA}/t474-tamanho-real-${w}.png` });
      await p.keyboard.press("Escape");
      await expect(real).toHaveCount(0);
      await p.context().close();
    });
  }

  test("3. a 390 px: os 10 passos sem rolagem lateral; 'Ver no tamanho real' no passo", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    for (const passo of PASSOS) {
      await p.goto(`/dashboard/imoveis/novo?etapa=${passo}`, { waitUntil: "domcontentloaded" });
      await noPasso(p, passo, 30_000);
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2165, frente 3): ee37763d73 (Passo 10 real com a RevisaoVista) tirou o bloco próprio
      // "previa-tamanho-real-passo" da revisão; como no protótipo (E1328, etapa D), a revisão tem o mesmo "Ver prévia" dos
      // outros passos — e o "Ver no tamanho real" mora na folha dele (testado abaixo, a partir do Passo 1).
      await expect(p.getByTestId("previa-ver-passo").getByTestId("v2-ver-previa")).toBeVisible();
      expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), passo).toBeLessThanOrEqual(1);
    }
    await p.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
    await noPasso(p, "tipo", 30_000);
    // E1328 (etapa C): no Passo 1, o link mora na prévia da folha do "Ver prévia".
    await p.getByTestId("v2-ver-previa").click();
    await p.getByTestId("v2-folha-previa").getByTestId("previa-tamanho-real-abrir").click();
    await expect(p.getByTestId("previa-tamanho-real")).toBeVisible();
    expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await p.screenshot({ path: `${SAIDA}/t474-tamanho-real-390.png`, fullPage: true });
    // Segunda mordida da Pista 3 (05/12), DEFEITO do #4400: aberta de dentro da folha do "Ver prévia", a prévia em tamanho
    // real ficava por baixo da folha e o "Fechar" nunca recebia o toque. Agora o "Fechar" é o que está no ponto onde se toca;
    // o Esc fecha só a prévia em tamanho real (a folha fica); e o "Fechar" fecha-a.
    const real = p.getByTestId("previa-tamanho-real");
    const fechar = p.getByTestId("previa-tamanho-real-fechar");
    await expect(fechar).toBeVisible();
    const caixa = (await fechar.boundingBox())!;
    const noPonto = await p.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-testid]")?.getAttribute("data-testid"),
      { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 },
    );
    expect(noPonto, "o Fechar da prévia em tamanho real está por cima da folha do Ver prévia").toBe("previa-tamanho-real-fechar");
    await p.keyboard.press("Escape");
    await expect(real).toHaveCount(0);
    await expect(p.getByTestId("v2-folha-previa"), "o Esc fecha só a camada de cima").toBeVisible();
    await p.getByTestId("v2-folha-previa").getByTestId("previa-tamanho-real-abrir").click();
    await expect(real).toBeVisible();
    await fechar.click();
    await expect(real).toHaveCount(0);
    await p.context().close();
  });
});
