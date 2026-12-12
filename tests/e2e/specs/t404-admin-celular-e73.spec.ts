import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T404 — E73 (QA 24/10): o /admin no celular. 390 e 1280 px.
   (a) no celular, "Voltar ao site" à vista no topo e o hambúrguer (único caminho, E176) abre a navegação da equipe; no computador
       essa faixa não aparece (a barra lateral já está lá);
   (b) E176 (D3): o alerta do backup aparece UMA vez, dentro de "Precisa da sua atenção" (sem faixa duplicada);
   (c) a linha de "Precisa da sua atenção" inteira é tocável (tocar fora do texto e do botão abre a mesma lista);
   (d) ADMIN-4: os 4 números da inicial (cada um link) vêm antes da atenção, no celular e no computador (a antiga faixa
       só do celular saiu: os números já são os mesmos nas duas larguras).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t404.${sufixo}@lab.vivanomads.test`, nome: "Dalva Celular Prado", role: "owner" as const };
const inq = { email: `inq.t404.${sufixo}@lab.vivanomads.test`, nome: "Ivo Celular Prado", role: "tenant" as const };
const ids: Record<string, string | undefined> = {};

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T404 — E73: o admin no celular", () => {
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.skip(!hasAccount("admin"), "conta de admin do laboratório não configurada");
  test.use({ storageState: authFile("admin") });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio do admin no celular ${sufixo}`, { ativo: true, preco: 2800 });
    // Candidatura sem resposta há 3 dias: garante ao menos uma linha de decisão.
    ids.lead = await criarLead(ids.dono, ids.inq, ids.imovel, false);
    await adm().from("leads").update({ created_at: new Date(Date.now() - 3 * 86_400_000).toISOString() }).eq("id", ids.lead);
  });
  test.afterAll(async () => {
    if (ids.lead) await adm().from("leads").delete().eq("id", ids.lead);
    await apagarContas([ids.dono, ids.inq]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura}px — navegação, alerta do backup, linha tocável e números-chave`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto("/admin", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("admin-numeros")).toBeVisible({ timeout: 25_000 });
      const celular = largura === 390;

      // (a) navegação à vista no celular.
      const nav = page.getByTestId("admin-nav-celular");
      // E784: "‹ Voltar ao site" existe em TODAS as larguras (reprovado a 1920 px: não havia o link).
      await expect(nav).toBeVisible();
      await expect(page.getByTestId("admin-voltar-site")).toHaveAttribute("href", "/");
      if (celular) {
        // E176 (D3): UM caminho de menu — o hambúrguer do topo; o botão "Menu da equipe" saiu.
        await expect(page.getByTestId("admin-abrir-menu")).toHaveAttribute("aria-label", "Abrir menu");
        await expect(page.getByText("Menu da equipe")).toHaveCount(0);
      }

      // (b) E176 (D3): o alerta do backup aparece UMA vez, dentro de "Precisa da sua atenção" (sem a faixa duplicada).
      const vermelho = Number(await page.getByTestId("admin-saude").getAttribute("data-alertas")) > 0;
      await expect(page.getByTestId("alerta-backup")).toHaveCount(0);
      await expect(page.getByTestId("admin-atencao").locator('[data-chave="backup"]')).toHaveCount(vermelho ? 1 : 0);
      // Central, fatia 1a (mockup, tela 1): "O dia, de relance" diz o alerta aberto numa linha e leva a Saúde e alertas;
      // a decisão continua a morar uma vez só em "Precisa da sua atenção".
      // ASSERÇÃO ALTERADA (fatia 4a): a linha diz os alertas abertos da Central (alertas_central, 0403), que só saem
      // fechados com a resolução. Antes: aparecia quando o backup estava vermelho.
      // Outra spec pode abrir ou fechar um alerta ao mesmo tempo: só confere quando a contagem não mudou durante a leitura.
      const abertos = async () => (await adm().from("alertas_central").select("id", { count: "exact", head: true }).is("fechado_em", null)).count ?? 0;
      const antes = await abertos();
      const naTela = await page.getByTestId("central-alerta").count();
      const depois = await abertos();
      if ((antes > 0) === (depois > 0)) expect(naTela).toBe(antes > 0 ? 1 : 0);

      // (d) os 4 números antes da atenção; cada número é link.
      const numeros = page.getByTestId("admin-numeros");
      await expect(numeros.locator("a")).toHaveCount(4);
      await expect(page.getByTestId("admin-numero-anuncios")).toHaveAttribute("href", "/admin/imoveis?tipo=real");
      const [f, d] = await Promise.all([numeros.boundingBox(), page.getByTestId("admin-atencao").boundingBox()]);
      expect(f!.y, "números antes da atenção").toBeLessThan(d!.y);
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t404-admin-topo-${largura}.png` });

      // (c) linha de decisão tocável: um toque no canto da linha (fora do texto e do botão) cai no link da linha.
      const linha = page.locator("[data-decisao]").first();
      await expect(linha).toBeVisible();
      const destino = await linha.locator("[data-href]").getAttribute("href");
      // Central, fatia 1a: "O dia, de relance" entrou acima de "Precisa da sua atenção" e, a 390 px, empurra a linha para
      // baixo da dobra; elementFromPoint só vê o que está na tela, então a linha rola até à vista antes do toque.
      const cantoDaLinha = async () => {
        await linha.scrollIntoViewIfNeeded();
        const caixa = (await linha.boundingBox())!;
        return { x: caixa.x + 4, y: caixa.y + 4 };
      };
      let alvo = await cantoDaLinha();
      const naLinha = await page.evaluate(({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return el?.closest("[data-decisao] a[data-href]")?.getAttribute("href") ?? null;
      }, alvo);
      expect(naLinha).toBe(destino);
      if (celular) {
        await page.getByTestId("admin-abrir-menu").click();
        await expect(page.getByTestId("menu-cascata").filter({ visible: true }).locator('a[href="/admin"]')).toBeVisible();
        await page.screenshot({ path: `${SAIDA}/t404-admin-menu-390.png` });
        await page.keyboard.press("Escape");
        await page.goto("/admin", { waitUntil: "domcontentloaded" });
        await page.locator("[data-decisao]").first().waitFor({ timeout: 25_000 });
        alvo = await cantoDaLinha();
      }
      await page.mouse.click(alvo.x, alvo.y);
      // O destino pode trazer âncora (ex.: /admin/sistema#backup): compara com o hash, senão a URL certa nunca "bate".
      await page.waitForURL((u) => `${u.pathname}${u.search}${u.hash}` === destino, { timeout: 20_000 });
    });
  }
});
