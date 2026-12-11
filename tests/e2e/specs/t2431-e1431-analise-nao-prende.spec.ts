import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo, pngDeTeste } from "../fixtures/laboratorio";

/*
  T2431 — E1431: o ecrã preso em "Analisando N fotos" (o caso real do Daniel em produção). A análise da IA é retida
  pelo teste (page.route) e, A MEIO dela, sobe mais uma foto:
   1. a análise responde → o ecrã chega a "feita" (antes ficava em "analisando" para sempre, sem "Tentar de novo");
   2. a análise falha → o ecrã mostra o erro com "Tentar de novo"; de novo → "feita".
  Os casos do controlo (recomeçar com o conjunto atual, fotos abaixo do mínimo, tempo máximo) estão em
  src/lib/ai/analise-fotos-controle.test.ts.
*/
const senha = novaSenha();
const ids: string[] = [];

async function rascunho(donoId: string): Promise<string> {
  const { data, error } = await adm()
    .from("properties")
    .insert({
      owner_id: donoId, title: "Rascunho do T2431", description: "Rascunho de teste do laboratório (T2431).", property_type: "Apartamento",
      address: "Santa Mônica", city: "Uberlândia", state: "MG", bedrooms: 1, bathrooms: 1, area_m2: 40,
      min_period_days: 30, max_period_days: 180, monthly_price: 0, status: "draft", draft_data: { title: "Rascunho do T2431" },
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function enviarFotos(page: Page, nums: number[]) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByTestId("v2-fotos-adicionar").click()]);
  await chooser.setFiles(nums.map((n) => ({ name: `foto-${n}.png`, mimeType: "image/png", buffer: pngDeTeste(n) })));
  await expect(page.locator('[data-testid="fotos-trava"][data-trava="enviando"]')).toHaveCount(0, { timeout: 60_000 });
}

test.describe("T2431 — a análise das fotos nunca fica presa @E1431", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const desfecho of ["responde", "falha"] as const) {
    test(`uma foto chega a meio da análise e a análise ${desfecho}: o ecrã sai de "analisando"`, async ({ browser }) => {
      test.setTimeout(240_000);
      const sufixo = novoSufixo();
      const email = `dono.t2431.${desfecho}.${sufixo}@lab.vivanomads.test`;
      const donoId = await criarConta({ email, nome: "Dora Analise Sobrenome", role: "owner" }, senha);
      ids.push(donoId);
      const id = await rascunho(donoId);
      const page = await entrar(browser, email, senha);
      await page.setViewportSize({ width: 390, height: 900 });

      // Retém a 1.ª análise até o teste a soltar; as seguintes seguem para a rota do laboratório.
      let soltar: (() => void) | null = null;
      const retida = new Promise<void>((r) => (soltar = r));
      let chamadas = 0;
      await page.route("**/api/ai/fotos", async (r) => {
        chamadas++;
        if (chamadas === 1) {
          await retida;
          if (desfecho === "falha") return r.fulfill({ status: 503, json: { error: "Leitura indisponível agora — tente de novo em alguns minutos.", motivo: "indisponivel" } });
        }
        return r.fallback();
      });

      await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=fotos`, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("etapa-fotos")).toBeVisible({ timeout: 30_000 });
      await enviarFotos(page, [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n + 300));
      const ia = page.getByTestId("ia-fotos");
      await expect(ia).toHaveAttribute("data-estado", "analisando", { timeout: 60_000 });

      // O caso real: mais uma foto termina de subir com a análise em curso.
      await enviarFotos(page, [309]);
      soltar!();

      if (desfecho === "responde") {
        await expect(ia).toHaveAttribute("data-estado", "feita", { timeout: 60_000 });
      } else {
        const falha = page.getByTestId("ia-fotos-falha");
        await expect(falha).toBeVisible({ timeout: 60_000 });
        await expect(falha).toContainText("indisponível agora — tente de novo");
        await page.getByTestId("ia-fotos-tentar-de-novo").click();
        await expect(ia).toHaveAttribute("data-estado", "feita", { timeout: 60_000 });
      }
      await page.screenshot({ path: `tests/laboratorio/saida/t2431-${desfecho}.png`, fullPage: false });
      await page.context().close();
    });
  }
});
