import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2280 — E1340 (decisão do Daniel, 04/12/2026; regra 3.1.1 da Apple): o aplicativo não mostra compra de planos.
   1. site: Conta › Plano diz o texto de hoje, letra a letra — a taxa, a escada e a linha das carteiras ("fale com a Viva").
   2. app (user-agent VivaNomadsApp + cookie vn_app=1, <html data-app="1">): a mesma área sem a linha das carteiras e sem
      nenhuma oferta (botão, link, preço de compra, "site", "contratar"); /precos, /planos e /dashboard/assinatura não
      chegam ao app (nenhuma tela de preços).
*/
const UA_APP =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 VivaNomadsApp";
// O mesmo de textoDoPlanoNaConta({ taxa: 0.12, origem: "faixa", imoveisAtivos: 0 }, …) — literal de propósito.
const ESCADA = "Sua taxa de serviço hoje é de 12%. Quanto mais imóveis ativos, menor a taxa: 1–2 imóveis: 12% · 3–5 imóveis: 10% · 6–15 imóveis: 8% · 16–19 imóveis: 6%.";
const CARTEIRAS = "Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva.";
const OFERTA = /compr[ae]|assin(?:e|ar|atura)\b|contrat(?:e|ar)\b|upgrade|mensalidade|plano (?:pago|gestor|pro)|fale com a viva|carteira a partir|administradora|no site|pelo site|vivanomads|https?:|www\.|R\$/i;

const sufixo = novoSufixo();
const senha = novaSenha();
const dono = { email: `dono.t2280.${sufixo}@lab.vivanomads.test`, nome: `Ana App ${sufixo}`, role: "owner" as const };
const ids: Record<string, string> = {};

async function conferirArea(page: Page) {
  await page.goto("/dashboard/conta/plano", { waitUntil: "domcontentloaded" });
  const area = page.getByTestId("conta-plano-gestor");
  const texto = page.getByTestId("conta-plano-gestor-texto");
  await expect(texto).not.toHaveText("Carregando…", { timeout: 30_000 });
  await expect(area.getByRole("button")).toHaveCount(0);
  await expect(area.getByRole("link")).toHaveCount(0);
  return { area, texto };
}

test.describe("T2280 — E1340: no app, a área de planos não oferece compra; no site, a de hoje", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 150_000 }); // sem "serial": o caso 2 corre mesmo que o 1 falhe (prova na main)

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true, account_type: "individual" }).eq("id", ids.dono);
    // Como na t656: 1 imóvel na conta (o papel de proprietário e a Conta › Plano), nenhum ativo (a 1.ª faixa).
    await criarImovelPronto(ids.dono, `Studio T2280 ${sufixo}`, { ativo: false, documentoPendente: dono.nome });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (uma conta, estado em série)");
  });

  test("1. site: Conta › Plano com a taxa, a escada e a linha das carteiras — o texto de hoje", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await expect(page.locator("html")).not.toHaveAttribute("data-app", "1");
    const { texto } = await conferirArea(page);
    await expect(texto).toHaveText(`${ESCADA} ${CARTEIRAS}`);
    await expect(texto).toHaveAttribute("data-modo", "site");
    await page.screenshot({ path: "tests/laboratorio/saida/t2280-site-390.png" });
    await page.context().close();
  });

  test("2. app: a mesma área sem a linha das carteiras e sem oferta; as rotas de preços não chegam ao app", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ userAgent: UA_APP, viewport: { width: 390, height: 844 } });
    await ctx.addCookies([{ name: "vn_app", value: "1", url: baseURL ?? "http://localhost:3123" }]);
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const { area, texto } = await conferirArea(page);
    await expect(page.locator("html")).toHaveAttribute("data-app", "1");
    await expect(texto).toHaveText(ESCADA);
    await expect(texto).toHaveAttribute("data-modo", "app");
    const dito = (await area.innerText()).replace(/\s+/g, " ");
    expect(dito, "nenhuma oferta de compra na área de planos do app").not.toMatch(OFERTA);
    await page.screenshot({ path: "tests/laboratorio/saida/t2280-app-390.png" });
    for (const rota of ["/precos", "/planos", "/dashboard/assinatura"]) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      const caminho = new URL(page.url()).pathname;
      expect(["/precos", "/planos", "/dashboard/assinatura"], `${rota} → ${caminho}`).not.toContain(caminho);
      await expect(page.getByTestId("regra-unica")).toHaveCount(0);
      await expect(page.getByTestId("plano-gestor-botao")).toHaveCount(0);
    }
    await ctx.close();
  });
});
