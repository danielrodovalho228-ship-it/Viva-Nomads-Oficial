import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2445 — Central da equipe, fatia 1a (mockup central-equipe-sequencia-completa, tela 1 "Início da Central", aprovado pelo
  Daniel em 12/12/2026) @central-f1a. "O dia, de relance. As filas e os alertas, por urgência."
   1. A 390 px e a 1280 px, o /admin abre com o dia: a linha da data, as quatro contagens, as entradas da Central (cada uma
      para a sua tela) e, com alerta aberto, o caminho para Saúde e alertas.
   2. O número de anúncios por rever é o das revisões à espera de contas reais: a conta de teste fica fora (cerca 3).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const real = { email: `dono.t2445.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const deTeste = { email: `teste.t2445.${sufixo}@lab.vivanomads.test`, nome: "Conta de Teste", role: "owner" as const };
const ids: { real?: string; teste?: string; imovelReal?: string; imovelTeste?: string } = {};

/** As revisões à espera de contas que contam: nem de teste, nem da equipe. */
async function revisoesQueContam(): Promise<number> {
  const { data: espera } = await adm().from("revisoes_anuncio").select("owner_id").eq("estado", "aguardando").limit(2000);
  const { data: fora } = await adm().from("profiles").select("id").or("is_teste.eq.true,role.eq.admin").limit(5000);
  const foraIds = new Set(((fora ?? []) as { id: string }[]).map((p) => p.id));
  return ((espera ?? []) as { owner_id: string }[]).filter((r) => !foraIds.has(r.owner_id)).length;
}

async function abrir(page: Page) {
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("central-dia")).toBeVisible({ timeout: 20_000 });
}

test.describe("T2445 — Central, fatia 1a: o Início da Central @central-f1a", () => {
  test.skip(!NO_LABORATORIO || !hasAccount("admin"), "Só no laboratório, com a conta admin.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ storageState: authFile("admin"), actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.real = await criarConta(real, senha);
    ids.teste = await criarConta(deTeste, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.teste);
    ids.imovelReal = await criarImovelPronto(ids.real, `Casa 3 quartos, Tibery ${sufixo}`);
    ids.imovelTeste = await criarImovelPronto(ids.teste, `Studio de teste ${sufixo}`);
    for (const [p, o] of [[ids.imovelReal, ids.real], [ids.imovelTeste, ids.teste]] as const) {
      const { error } = await adm().rpc("enviar_anuncio_para_revisao", { p_property: p, p_owner: o });
      if (error) throw error;
    }
  });
  test.afterAll(async () => {
    await apagarContas([ids.real, ids.teste]);
  });

  for (const largura of [390, 1280] as const) {
    test(`1. ${largura} px: o dia, de relance`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await abrir(page);
      const dia = page.getByTestId("central-dia");
      await expect(dia.getByRole("heading", { name: "O dia, de relance" })).toBeVisible();
      await expect(dia.getByTestId("central-dia-linha")).toHaveText(
        /^(Segunda|Terça|Quarta|Quinta|Sexta|Sábado|Domingo), \d{1,2} de (janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\. As filas e os alertas, por urgência\.$/
      );
      for (const [k, rotulo] of [
        ["revisao", /^anúncios? por rever$/],
        ["documentos", /^documentos? por rever$/],
        ["fale", /^mensage(m|ns) do Fale com a Viva$/],
        ["contestacoes", /^contestaç(ão|ões) à espera$/],
      ] as const) {
        const tile = dia.getByTestId(`central-resumo-${k}`);
        await expect(tile.getByTestId("central-resumo-numero")).toHaveText(/^\d+$/);
        await expect(tile.getByTestId("central-resumo-rotulo")).toHaveText(rotulo);
      }
      const entradas = dia.locator('[data-testid^="central-entrada-"]');
      // ASSERÇÃO ALTERADA (fatia 3b): onze entradas, com "Pessoas da equipe e permissões". Antes: 10.
      // ASSERÇÃO ALTERADA (fatia 4e): doze, com "Investigações e rasto". Antes: 11.
      await expect(entradas).toHaveCount(12);
      await expect(dia.getByTestId("central-entrada-rasto")).toHaveAttribute("href", "/admin/rasto");
      await expect(dia.getByTestId("central-entrada-equipe")).toHaveAttribute("href", "/admin/equipe");
      await expect(dia.getByTestId("central-entrada-revisao")).toHaveAttribute("href", "/admin/revisao-anuncios");
      await expect(dia.getByTestId("central-entrada-revisao")).toContainText(/O mais antigo espera (agora mesmo|há \d+ (minutos?|horas?|dias?))/);
      await expect(dia.getByTestId("central-entrada-registo")).toHaveAttribute("href", "/admin/registo");
      await expect(dia.getByTestId("central-entrada-documentos")).toContainText("Matrículas e documentos de anúncio");
      const alerta = dia.getByTestId("central-alerta");
      // ASSERÇÃO ALTERADA (fatia 4a): leva à secção dos alertas da Saúde. Antes: /admin/sistema#backup.
      if (await alerta.count()) await expect(alerta.getByRole("link", { name: "Ver em Saúde e alertas" })).toHaveAttribute("href", "/admin/sistema#alertas");
      // Os blocos de antes continuam (o título da página e os números).
      await expect(page.getByRole("heading", { level: 1, name: "Visão geral" })).toBeVisible();
      await expect(page.getByTestId("admin-numeros")).toBeVisible();
      await page.screenshot({ path: `${SAIDA}/t2445-inicio-central-${largura}.png`, fullPage: true });
    });
  }

  test("2. anúncios por rever: só as contas reais; a de teste fica fora do número", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(async () => {
      const esperado = await revisoesQueContam();
      await abrir(page);
      const tile = page.getByTestId("central-resumo-revisao");
      await expect(tile).toHaveAttribute("data-reais", String(esperado), { timeout: 2_000 });
      expect(Number(await tile.getAttribute("data-fora"))).toBeGreaterThanOrEqual(1);
    }).toPass({ timeout: 60_000 });
    await page.getByTestId("central-entrada-revisao").click();
    await page.waitForURL(/\/admin\/revisao-anuncios/);
  });
});
