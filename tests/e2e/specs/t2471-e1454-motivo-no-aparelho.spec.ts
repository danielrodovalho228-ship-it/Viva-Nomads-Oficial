import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirAbreFecha } from "../fixtures/abre-fecha";

/**
 * T2471 — defeito do Gerente (prova do Zeus em produção, 14/12, ficha ube-001): a linha do motivo promete "A troca muda o
 * bloco e fica neste aparelho."; o Zeus escolheu saúde, salvou, recarregou e o motivo voltou a "Prefiro não dizer".
 * Reproduzido em produção com o armazenamento do site bloqueado (o setItem falhava em silêncio e a tela confirmava).
 *   1. Armazenamento normal (a sequência do Zeus): saúde + autorização, Salvar, recarregar, reabrir — continua saúde.
 *   2. Armazenamento bloqueado: a frase não promete o aparelho ("vale só nesta visita"), a confirmação diz o mesmo e,
 *      ao recarregar, a frase continua honesta (texto e comportamento concordam).
 */
const SAIDA = "tests/laboratorio/saida";

test.describe("T2471 — o motivo fica neste aparelho (ou a frase diz que não)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 45_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t2471.${sufixo}@lab.vivanomads.test`, nome: "Rui Aparelho", role: "owner" as const };
  const ids: { dono?: string; imovel?: string } = {};

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Casa do aparelho ${sufixo}`, { ativo: true, preco: 3100 });
    const l = (category: string, name: string, tipo: string, distancia_m: number, sort_order: number) => ({ property_id: ids.imovel, category, name, tipo, origem: "osm", distancia_m, oculto: false, sort_order });
    const { error } = await adm().from("property_proximities").insert([
      l("transporte", "Parada de ônibus (lab)", "onibus", 90, 0),
      l("mercado", "Supermercado (lab)", "mercado", 300, 1),
      l("saude", "Hospital (lab)", "hospital", 900, 2),
    ]);
    expect(error).toBeNull();
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  async function salvarSaude(p: Page) {
    await abrirAbreFecha(p.getByTestId("motivo-do-perto-botao"));
    await p.getByTestId("motivo-escolha-1").selectOption("tratamento_medico");
    await p.getByTestId("motivo-consentimento-saude").check();
    await p.getByTestId("motivo-guardar").click();
    await expect(p.getByTestId("motivo-guardado")).toBeVisible();
  }

  for (const w of [390, 1280]) {
    test(`1. a ${w} px: armazenamento normal — saúde salva sobrevive ao recarregar`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 1280 ? 900 : 844 } });
      const p = await ctx.newPage();
      await p.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("motivo-do-perto")).toContainText("Tocar para trocar. A troca muda o bloco e fica neste aparelho.", { timeout: 30_000 });
      await salvarSaude(p);
      await expect(p.getByTestId("motivo-guardado")).toHaveText("Motivo salvo. O bloco já está na ordem nova.");
      await p.reload({ waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("motivo-do-perto-botao")).toContainText("Motivo da estadia: Tratamento de saúde", { timeout: 30_000 });
      await abrirAbreFecha(p.getByTestId("motivo-do-perto-botao"));
      await expect(p.getByTestId("motivo-escolha-1")).toHaveValue("tratamento_medico");
      await ctx.close();
    });

    test(`2. a ${w} px: armazenamento bloqueado — a frase e a confirmação dizem "só nesta visita"`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 1280 ? 900 : 844 } });
      // Dados de site bloqueados: o navegador lança SecurityError ao tocar no localStorage (o caso reproduzido em produção).
      await ctx.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("The operation is insecure.", "SecurityError");
          },
        });
      });
      const p = await ctx.newPage();
      await p.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      const linha = p.getByTestId("motivo-do-perto");
      await expect(linha).toContainText("Este navegador não deixa guardar a escolha: a troca vale só nesta visita.", { timeout: 30_000 });
      await expect(linha).not.toContainText("fica neste aparelho");
      await salvarSaude(p);
      await expect(p.getByTestId("motivo-guardado")).toHaveText("O bloco já está na ordem nova, só nesta visita: este navegador não deixa guardar a escolha.");
      await expect(p.getByTestId("motivo-do-perto-botao")).toContainText("Motivo da estadia: Tratamento de saúde");
      await linha.screenshot({ path: `${SAIDA}/t2471-bloqueado-${w}.png` });
      await p.reload({ waitUntil: "domcontentloaded" });
      await expect(linha).toContainText("a troca vale só nesta visita.", { timeout: 30_000 });
      await expect(linha).not.toContainText("fica neste aparelho");
      await ctx.close();
    });
  }
});
