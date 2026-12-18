import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, cnpjAleatorio, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2601 — Frente (c) do fecho do menu (§45/§46, 18/12): o Início de cada modo mostra SÓ os cartões desse modo.
  Uma conta com os três papéis (mora, tem imóvel anunciado e é parceira/avaliadora com página publicada) abre:
   1. no modo morador: o Início do morador, sem nenhum cartão de dono nem o guia de parceiro;
   2. no modo proprietário: o Início do dono, sem os blocos do morador nem o guia de parceiro;
   3. no modo avaliador: o Início do avaliador (/dashboard/parceiro), sem os cartões do morador nem do dono.
  Nasce vermelho na main: o guia "Para receber pedidos como parceiro" aparecia no Início do morador.
  Capturas a 390 e 1280 de cada Início em tests/laboratorio/saida.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `tres.t2601.${sufixo}@lab.vivanomads.test`, nome: "Clara Tres Papeis", role: "tenant" as const };
const ids: Record<string, string> = {};
const SAIDA = "tests/laboratorio/saida";
const GUIA_PARCEIRO = "Para receber pedidos como parceiro";

const modo = (preferred_mode: "tenant" | "owner", papel_ativo: "morador" | "proprietario" | "parceiro") =>
  adm().from("profiles").update({ preferred_mode, papel_ativo, papel_ativo_escolhido_em: new Date().toISOString() }).eq("id", ids.conta);

async function abrir(browser: Browser, w: 390 | 1280, rota: string): Promise<Page> {
  const page = await entrar(browser, conta.email, senha);
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await page.goto(rota, { waitUntil: "domcontentloaded" });
  return page;
}

async function capturar(page: Page, nome: string) {
  // Captura em dsf 2, com a sessão da página aberta.
  const estado = await page.context().storageState();
  const vp = page.viewportSize()!;
  const ctx = await page.context().browser()!.newContext({ storageState: estado, viewport: vp, deviceScaleFactor: 2 });
  const p2 = await ctx.newPage();
  await p2.goto(page.url(), { waitUntil: "networkidle" });
  // Janela da altura da página inteira: a barra fixa fica no fim e nada fica por desenhar.
  const altura = await p2.evaluate(() => document.documentElement.scrollHeight);
  await p2.setViewportSize({ width: vp.width, height: Math.max(vp.height, altura) });
  await p2.evaluate(() => Promise.all(Array.from(document.images).map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))));
  await p2.waitForTimeout(1200);
  await p2.screenshot({ path: `${SAIDA}/t2601-${nome}.png` });
  await ctx.close();
}

test.describe("T2601 — frente (c): o Início de cada modo mostra só os cartões desse modo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    ids.imovel = await criarImovelPronto(ids.conta, `Casa da Clara t2601 ${sufixo}`);
    const { error } = await adm()
      .from("parceiros")
      .insert({
        user_id: ids.conta,
        tipo_pessoa: "pj",
        documento: cnpjAleatorio(),
        nome_publico: `Avaliações Clara ${sufixo}`,
        slug: `avaliacoes-clara-${sufixo}`,
        categorias: ["limpeza"],
        cidades: ["Uberlândia"],
        descricao_curta: "Avaliação de imóveis para a Viva.",
        status: "publicado",
        publicado_em: new Date().toISOString(),
      });
    if (error) throw error;
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  for (const w of [390, 1280] as const) {
    test(`${w} px — modo morador: só o Início do morador`, async ({ browser }) => {
      const { error } = await modo("tenant", "morador");
      if (error) throw error;
      const page = await abrir(browser, w, "/dashboard");
      await expect(page.getByTestId("inicio-so-morador")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("inicio-do-modo")).toHaveCount(0);
      await expect(page.getByTestId("inicio-dono")).toHaveCount(0);
      await expect(page.getByTestId("inicio-proprietario")).toHaveCount(0);
      await expect(page.getByTestId("aviso-strike-painel")).toHaveCount(0);
      await expect(page.getByText("Como proprietário")).toHaveCount(0);
      await expect(page.getByText(GUIA_PARCEIRO)).toHaveCount(0);
      await capturar(page, `morador-${w}`);
      await page.context().close();
    });

    test(`${w} px — modo proprietário: só o Início do dono`, async ({ browser }) => {
      const { error } = await modo("owner", "proprietario");
      if (error) throw error;
      const page = await abrir(browser, w, "/dashboard");
      await expect(page.locator('[data-testid="inicio-do-modo"][data-modo="proprietario"]')).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("inicio-so-morador")).toHaveCount(0);
      await expect(page.getByTestId("inicio-morador")).toHaveCount(0);
      await expect(page.getByTestId("inicio-morador-peca")).toHaveCount(0);
      await expect(page.getByText("Como morador")).toHaveCount(0);
      await expect(page.getByText(GUIA_PARCEIRO)).toHaveCount(0);
      await capturar(page, `proprietario-${w}`);
      await page.context().close();
    });

    test(`${w} px — modo avaliador: só o Início do avaliador`, async ({ browser }) => {
      const { error } = await modo("tenant", "parceiro");
      if (error) throw error;
      const page = await abrir(browser, w, "/dashboard/parceiro");
      await expect(page.getByTestId("parceiro-avaliacao-link")).toBeVisible({ timeout: 30_000 });
      for (const id of ["inicio-so-morador", "inicio-do-modo", "inicio-dono", "inicio-morador", "inicio-proprietario", "inicio-morador-peca", "aviso-strike-painel", "checklist-ativacao"]) {
        await expect(page.getByTestId(id)).toHaveCount(0);
      }
      await expect(page.getByText("Como proprietário")).toHaveCount(0);
      await expect(page.getByText("Como morador")).toHaveCount(0);
      await capturar(page, `avaliador-${w}`);
      await page.context().close();
    });
  }
});
