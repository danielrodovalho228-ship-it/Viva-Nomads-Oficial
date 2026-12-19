import { test, expect, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2606 — §77 (mockup da Júlia aprovado pelo Daniel, ordem de 19/12). Na /para-proprietarios, com a JULIA_ATIVA desligada
  (o laboratório é como a produção):
   1. o visitante e a conta real não veem a seção da Júlia, e a página não carrega o código da ElevenLabs;
   2. a conta de teste vê a seção «Fale com a Viva». Antes do toque, nenhum script da ElevenLabs chega. O toque abre a
      folha de consentimento, sem pedir o microfone. «Começar a conversa» pede o microfone uma vez; a recusa mostra o
      estado «microfone negado» com a saída por escrito, e o código da ElevenLabs ainda não é carregado;
   3. «Tentar de novo» com o microfone dado não repete a folha e carrega o código da ElevenLabs só agora. Sem agente no
      laboratório, a ligação falha e aparece «Verifique sua conexão e tente de novo».
  O microfone é simulado no navegador (getUserMedia trocado antes da página), para a recusa e a aceitação serem
  determinísticas. O fecho (sem ligação real) fica nas travas da parte pura (src/lib/julia/s77-julia.test.ts).
  Capturas a 390 e 1280 em docs/capturas/s77-julia.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const teste = { email: `teste.t2606.${sufixo}@lab.vivanomads.test`, nome: "Tina Conta de Teste", role: "owner" as const };
const real = { email: `real.t2606.${sufixo}@lab.vivanomads.test`, nome: "Rui Conta Real", role: "owner" as const };
const ids: Record<string, string> = {};
const CAPTURAS = "docs/capturas/s77-julia";
const DA_ELEVENLABS = /elevenlabs\.io/;

/** Troca o getUserMedia antes da página: conta os pedidos e recusa até `__micOk` ficar true. */
const MICROFONE_SIMULADO = `
  window.__pedidosMic = 0;
  window.__micOk = false;
  window.__micPendurado = false;
  window.__faixas = 0;
  window.__faixasParadas = 0;
  if (navigator.mediaDevices) {
    navigator.mediaDevices.getUserMedia = async () => {
      window.__pedidosMic += 1;
      if (window.__micPendurado) return new Promise(() => {});
      if (!window.__micOk) throw new DOMException("recusado", "NotAllowedError");
      // Faixas falsas que contam stop(): a sondagem tem de parar todas (J19 da mordida da Pista 3).
      const faixas = [0, 1].map(() => ({ stop: () => { window.__faixasParadas += 1; } }));
      window.__faixas += faixas.length;
      return { getTracks: () => faixas };
    };
  }
`;

const faixasDoMicrofone = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __faixas: number; __faixasParadas: number };
    return { abertas: w.__faixas, paradas: w.__faixasParadas };
  });

/** Quantos scripts com o código da ElevenLabs a página já recebeu. */
function vigiarElevenLabs(page: Page): { scripts: number } {
  const visto = { scripts: 0 };
  page.on("response", async (r) => {
    if (r.request().resourceType() !== "script") return;
    const corpo = await r.text().catch(() => "");
    if (DA_ELEVENLABS.test(corpo)) visto.scripts += 1;
  });
  return visto;
}

async function abrir(page: Page, w: 390 | 1280): Promise<void> {
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await page.goto("/para-proprietarios", { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
}

const pedidosMic = (page: Page) => page.evaluate(() => (window as unknown as { __pedidosMic: number }).__pedidosMic);

test.describe("T2606 — §77: a Júlia na /para-proprietarios", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (a JULIA_ATIVA está desligada como em produção).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    mkdirSync(CAPTURAS, { recursive: true });
    ids.teste = await criarConta(teste, senha);
    ids.real = await criarConta(real, senha);
    const { error } = await adm().from("profiles").update({ is_teste: true }).eq("id", ids.teste);
    if (error) throw error;
  });

  test.afterAll(async () => {
    await apagarContas(Object.values(ids));
    const { data } = await adm().from("profiles").select("id").in("id", Object.values(ids));
    expect(data ?? [], "as contas do teste foram apagadas").toEqual([]);
  });

  for (const w of [390, 1280] as const) {
    test(`${w} px — visitante: sem a seção da Júlia e sem o código da ElevenLabs`, async ({ browser }) => {
      const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
      const page = await ctx.newPage();
      const visto = vigiarElevenLabs(page);
      await abrir(page, w);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByTestId("julia-secao")).toHaveCount(0);
      expect(visto.scripts, "scripts da ElevenLabs no visitante").toBe(0);
      await ctx.close();
    });
  }

  test("conta real, logada: sem a seção da Júlia", async ({ browser }) => {
    const page = await entrar(browser, real.email, senha);
    await abrir(page, 390);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(1_500); // o perfil (is_teste) chega depois da página
    await expect(page.getByTestId("julia-secao")).toHaveCount(0);
  });

  for (const w of [390, 1280] as const) {
    test(`${w} px — conta de teste: folha antes do microfone, microfone negado, e a ElevenLabs só depois de começar`, async ({ browser }) => {
      const page = await entrarComMicrofone(browser);
      const visto = vigiarElevenLabs(page);
      await abrir(page, w);

      const secao = page.getByTestId("julia-secao");
      await expect(secao).toBeVisible({ timeout: 15_000 });
      await expect(secao.getByRole("heading", { name: "Fale com a Viva" })).toBeVisible();
      await expect(secao.getByTestId("julia-selo")).toHaveText("A Júlia é uma assistente virtual, não uma pessoa.");
      await expect(secao.getByTestId("julia-escrever")).toHaveAttribute("href", "/ajuda/fale-com-a-viva");
      // O texto do botão quebra a linha e cabe inteiro (a 390 px ele saía cortado à direita).
      const corte = await secao.getByTestId("julia-botao").evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(corte, "o texto do botão da Júlia não sai do botão").toBeLessThanOrEqual(1);
      await expect(secao.getByTestId("julia-botao")).toContainText("Por voz, na hora, sem esperar a equipe");
      await secao.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURAS}/1-secao-${w}.png` });
      expect(visto.scripts, "antes do toque, nenhum script da ElevenLabs").toBe(0);

      // 2. O toque abre a folha; o microfone ainda não foi pedido.
      await page.getByTestId("julia-botao").click();
      const folha = page.getByTestId("julia-consentimento");
      await expect(folha.getByRole("dialog")).toBeVisible();
      await expect(folha).toContainText("A Júlia é uma assistente virtual com inteligência artificial, não uma pessoa.");
      await expect(folha).toContainText("gravada e transcrita pelo nosso fornecedor de voz, a ElevenLabs");
      await expect(folha.getByRole("link", { name: "Política de Privacidade" })).toHaveAttribute("href", "/privacidade");
      await expect(folha.getByRole("link", { name: "Prefiro escrever" })).toHaveAttribute("href", "/ajuda/fale-com-a-viva");
      await page.screenshot({ path: `${CAPTURAS}/2-consentimento-${w}.png` });
      expect(await pedidosMic(page), "a folha aberta ainda não pede o microfone").toBe(0);
      expect(visto.scripts, "com a folha aberta, nenhum script da ElevenLabs").toBe(0);

      // 4. «Começar a conversa» pede o microfone uma vez; recusado, o estado diz o que aconteceu e dá a saída por escrito.
      await page.getByTestId("julia-comecar").click();
      const negado = page.getByTestId("julia-microfone-negado");
      await expect(negado).toContainText("A Júlia não consegue ouvir você.");
      await expect(negado).toContainText("O microfone está desligado para este site.");
      await expect(negado.getByRole("link", { name: "Prefiro escrever" })).toHaveAttribute("href", "/ajuda/fale-com-a-viva");
      await page.screenshot({ path: `${CAPTURAS}/4-microfone-negado-${w}.png` });
      expect(await pedidosMic(page)).toBe(1);
      expect(visto.scripts, "microfone negado: a ElevenLabs não chega a carregar").toBe(0);

      // 3 e 5. «Tentar de novo» com o microfone dado: sem a folha outra vez; a ElevenLabs carrega agora; sem agente, falha.
      await page.evaluate(() => ((window as unknown as { __micOk: boolean }).__micOk = true));
      await page.getByTestId("julia-tentar").click();
      await expect(page.getByTestId("julia-consentimento")).toHaveCount(0);
      const falha = page.getByTestId("julia-falha");
      await expect(falha).toContainText("A conversa caiu.", { timeout: 15_000 });
      await expect(falha).toContainText("Verifique sua conexão e tente de novo.");
      await expect(falha.getByRole("link", { name: "Escrever para a Viva" })).toHaveAttribute("href", "/ajuda/fale-com-a-viva");
      await page.screenshot({ path: `${CAPTURAS}/5-falha-${w}.png` });
      expect(await pedidosMic(page)).toBe(2);
      // J19: a sondagem do microfone parou todas as faixas, mesmo com a ligação a falhar depois.
      expect(await faixasDoMicrofone(page), "todas as faixas da sondagem paradas").toEqual({ abertas: 2, paradas: 2 });
      await expect.poll(() => visto.scripts, { message: "o código da ElevenLabs chega depois de começar" }).toBeGreaterThan(0);
    });
  }

  // J9 (mordida da Pista 3, 19/12): «Encerrar a conversa» enquanto liga volta ao botão, e não fica preso em «conectando».
  test("390 px — conta de teste: «Encerrar» enquanto liga volta ao botão", async ({ browser }) => {
    const page = await entrarComMicrofone(browser);
    await abrir(page, 390);
    await page.evaluate(() => ((window as unknown as { __micPendurado: boolean }).__micPendurado = true));
    await page.getByTestId("julia-botao").click();
    await page.getByTestId("julia-comecar").click();
    const ligando = page.getByTestId("julia-ligando");
    await expect(ligando).toContainText("Assistente virtual da Viva Nomads · conectando");
    await expect(ligando.getByTestId("julia-anel"), "o anel fica desligado fora da conversa").toBeDisabled();
    await ligando.getByTestId("julia-encerrar").click();
    await expect(page.getByTestId("julia-ligando")).toHaveCount(0);
    await expect(page.getByTestId("julia-fecho")).toHaveCount(0);
    await expect(page.getByTestId("julia-botao")).toBeVisible();
    expect(await pedidosMic(page)).toBe(1);
  });
});

async function entrarComMicrofone(browser: Browser): Promise<Page> {
  const page = await entrar(browser, teste.email, senha);
  await page.addInitScript(MICROFONE_SIMULADO);
  return page;
}
