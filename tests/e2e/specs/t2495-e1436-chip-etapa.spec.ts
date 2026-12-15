import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo, pngDeTeste } from "../fixtures/laboratorio";

/*
  T2495 — E1436, divergência 5 do #4699 (Gerente, 14/12): o chip do celular por baixo de "Etapa 3 de 10 · Fotos".
  A análise da IA é retida pelo teste (page.route):
   • a correr: relógio, sem visto, "Fotos a analisar · faltam N etapas";
   • responde: um só visto, "Fotos · faltam N etapas"; falha: nenhum visto, "Fotos · faltam N etapas";
   • N é a contagem real: as outras etapas da barra que não estão feitas (no celular, as pílulas com o número).
  A regra inteira (cada etapa, a contagem, o singular, a análise ao recarregar) está em
  src/lib/anuncio/e1436-chip-etapa.test.ts. Só no laboratório (Supabase local: cria a conta e o rascunho).
*/

const senha = novaSenha();
const ids: string[] = [];

async function rascunho(donoId: string): Promise<string> {
  const { data, error } = await adm()
    .from("properties")
    .insert({
      owner_id: donoId, title: "Rascunho do T2495", description: "Rascunho de teste do laboratório (T2495).", property_type: "Apartamento",
      address: "Santa Mônica", city: "Uberlândia", state: "MG", bedrooms: 1, bathrooms: 1, area_m2: 40,
      min_period_days: 30, max_period_days: 180, monthly_price: 0, status: "draft", draft_data: { title: "Rascunho do T2495" },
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

/** A contagem real, lida da barra: as outras etapas (não a atual, a 3) que não estão no estado "feito". */
async function faltamNaBarra(page: Page): Promise<number> {
  let n = 0;
  for (let i = 1; i <= 10; i++) {
    if (i === 3) continue;
    if ((await page.getByTestId(`v2-topo-passo-${i}`).getAttribute("data-estado")) !== "feito") n++;
  }
  return n;
}
const resto = (n: number) => (n === 1 ? "falta 1 etapa" : `faltam ${n} etapas`);

test.describe("T2495 — o chip da etapa das fotos: relógio a analisar, visto só completa @E1436", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const desfecho of ["responde", "falha"] as const) {
    test(`a análise ${desfecho}: relógio enquanto corre, depois ${desfecho === "responde" ? "um visto" : "nenhum visto"}`, async ({ browser }) => {
      test.setTimeout(240_000);
      const email = `dono.t2495.${desfecho}.${novoSufixo()}@lab.vivanomads.test`;
      const donoId = await criarConta({ email, nome: "Dora Chip Sobrenome", role: "owner" }, senha);
      ids.push(donoId);
      const id = await rascunho(donoId);
      const page = await entrar(browser, email, senha);
      await page.setViewportSize({ width: 390, height: 900 });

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
      const chip = page.getByTestId("v2-topo-chip");
      await expect(chip).toBeVisible();

      await enviarFotos(page, [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n + 500));
      await expect(page.getByTestId("ia-fotos")).toHaveAttribute("data-estado", "analisando", { timeout: 60_000 });
      await expect(chip).toHaveAttribute("data-icone", "relogio");
      await expect(chip).toContainText(`Fotos a analisar · ${resto(await faltamNaBarra(page))}`);
      await page.screenshot({ path: `tests/laboratorio/saida/t2495-analisando-390.png`, fullPage: false });

      soltar!();
      if (desfecho === "responde") {
        await expect(page.getByTestId("ia-fotos")).toHaveAttribute("data-estado", "feita", { timeout: 60_000 });
        await expect(chip).toHaveAttribute("data-icone", "visto");
      } else {
        await expect(page.getByTestId("ia-fotos-falha")).toBeVisible({ timeout: 60_000 });
        await expect(chip).toHaveAttribute("data-icone", "nenhum");
      }
      await expect(chip).toHaveText(new RegExp(`Fotos · ${resto(await faltamNaBarra(page))}$`));
      await expect(chip).not.toContainText("a analisar");
      await page.screenshot({ path: `tests/laboratorio/saida/t2495-${desfecho}-390.png`, fullPage: false });

      // No computador o chip não aparece (as pílulas já dizem o estado).
      await page.setViewportSize({ width: 1280, height: 900 });
      await expect(chip).toBeHidden();
      await page.context().close();
    });
  }
});
