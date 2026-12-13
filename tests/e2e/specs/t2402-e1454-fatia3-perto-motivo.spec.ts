import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirAbreFecha } from "../fixtures/abre-fecha";

/**
 * T2402 — E1454 fatia 3 (12/12): o "O que tem por perto" ordenado pelo motivo da estadia (quadros "Perto por motivo" do
 * mockup do celular e o mapa anexo à ordem). 390 e 1280.
 *   1. Sem sessão: a linha "Qual é o motivo da estadia?"; o motivo família põe a Escola e a Saúde (dos 4 lugares públicos) em
 *      "Para o seu motivo" e o resto em "Também por perto" — o motivo nunca revela um lugar além dos 4 (D1, #4666) (as distâncias não mudam); a escolha fica neste aparelho (sobrevive ao
 *      recarregar). Saúde: a autorização aparece DESMARCADA e, sem ela, nada se guarda; marcada, o bloco reordena.
 *      "Prefiro não dizer" volta ao bloco de sempre.
 *   2. Com sessão: até 3 motivos por ordem de importância gravados no perfil (sem saúde, sem consentimento guardado);
 *      vale no outro anúncio; o pedido vem com o motivo escolhido no campo, mas a marca "Enviar meu motivo" começa
 *      desmarcada.
 */
const SAIDA = "tests/laboratorio/saida";

test.describe("T2402 — E1454 fatia 3: perto por motivo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 45_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t2402.${sufixo}@lab.vivanomads.test`, nome: "Rui Motivo", role: "owner" as const };
  const inq = { email: `inq.t2402.${sufixo}@lab.vivanomads.test`, nome: "Ines Motivo", role: "tenant" as const };
  const ids: { dono?: string; inq?: string; a?: string; b?: string } = {};

  async function semear(imovel: string) {
    await adm().from("property_proximities").delete().eq("property_id", imovel);
    const l = (category: string, name: string, tipo: string, distancia_m: number, sort_order: number) => ({ property_id: imovel, category, name, tipo, origem: "osm", distancia_m, oculto: false, sort_order });
    const { error } = await adm().from("property_proximities").insert([
      l("transporte", "Parada de ônibus", "onibus", 90, 0),
      l("saude", "Farmácia do Centro (lab)", "farmacia", 220, 1),
      l("mercado", "Supermercado Bom Preço (lab)", "mercado", 300, 2),
      l("saude", "Academia Movimento (lab)", "academia", 450, 3),
      l("educacao", "Escola Estadual (lab)", "escola", 600, 4),
      l("saude", "Hospital Santa Clara (lab)", "hospital", 900, 5),
    ]);
    expect(error).toBeNull();
  }

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.a = await criarImovelPronto(ids.dono, `Casa por motivo ${sufixo}`, { ativo: true, preco: 3600 });
    ids.b = await criarImovelPronto(ids.dono, `Apartamento por motivo ${sufixo}`, { ativo: true, preco: 2900 });
    await semear(ids.a);
    await semear(ids.b);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono, ids.inq]);
  });

  const nomes = (p: Page, grupo: string) => p.getByTestId(grupo).getByTestId("perto-linha-nome").allTextContents();
  // E1454 fatia 4: sem sessão, a partir da 3.ª categoria do mapa os grupos seguem atrás do login (sufixo "-fechado").
  const nomesTodos = async (p: Page, grupo: string) => [...(await nomes(p, grupo)), ...(await nomes(p, `${grupo}-fechado`))];

  async function escolher(p: Page, motivos: string[], saude?: boolean) {
    await abrirAbreFecha(p.getByTestId("motivo-do-perto-botao"));
    for (const [n, m] of motivos.entries()) await p.getByTestId(`motivo-escolha-${n + 1}`).selectOption(m);
    if (motivos.length === 0) await p.getByTestId("motivo-escolha-1").selectOption("");
    if (saude) await p.getByTestId("motivo-consentimento-saude").check();
    await p.getByTestId("motivo-guardar").click();
  }

  for (const w of [390, 1280]) {
    test(`1. a ${w} px, sem sessão: o motivo reordena o bloco e fica no aparelho; saúde só com a autorização`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await page.goto(`/imoveis/${ids.a}`, { waitUntil: "domcontentloaded" });
      const linha = page.getByTestId("motivo-do-perto-botao");
      await expect(linha).toContainText("Qual é o motivo da estadia?", { timeout: 30_000 });
      await expect(linha).toContainText("fica neste aparelho");
      await expect(page.getByTestId("perto-categorias")).toBeVisible();
      await expect(page.getByText("Para o seu motivo")).toHaveCount(0);

      // Família: dos 4 públicos (Farmácia, Academia, Hospital e Escola, pela ordem das categorias), Escola e Saúde sobem.
      await escolher(page, ["mudanca_familiar"]);
      await expect(page.getByTestId("motivo-guardado")).toBeVisible();
      await expect(linha).toContainText("Motivo da estadia: Mudança familiar");
      // Asserção alterada (D1 da Pista 3, #4666, junto com a isca da fatia 4): o teto de 4 lugares públicos vale antes do
      // motivo (o Mercado e a Parada ficam para depois do aceite); sem sessão, a isca fecha parte deles, por isso conta-se
      // o que está à vista e o que está atrás do login.
      expect(await nomesTodos(page, "perto-motivo-grupo")).toEqual(["Escola Estadual (lab)", "Hospital Santa Clara (lab)"]);
      expect(await nomesTodos(page, "perto-tambem-grupo")).toEqual(["Farmácia do Centro (lab)", "Academia Movimento (lab)"]);
      await expect(page.getByText("Supermercado Bom Preço (lab)")).toHaveCount(0);
      await expect(page.getByText("Parada de ônibus")).toHaveCount(0);
      // Asserção alterada (D1 da Pista 3, #4666): o 1.º do motivo é agora a Escola, a 600 m.
      await expect(page.getByTestId("perto-motivo-grupo").getByTestId("proximidade-texto").first()).toHaveText("a 600 m");
      await page.locator('section[aria-labelledby="localizacao-title"]').screenshot({ path: `${SAIDA}/t2402-familia-${w}.png` });

      // Fica neste aparelho: sobrevive ao recarregar.
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(linha).toContainText("Motivo da estadia: Mudança familiar", { timeout: 30_000 });
      // Asserção alterada (D1 da Pista 3, #4666, com a isca da fatia 4): só os 4 públicos, à vista e atrás do login.
      expect(await nomesTodos(page, "perto-motivo-grupo")).toEqual(["Escola Estadual (lab)", "Hospital Santa Clara (lab)"]);

      // Saúde: a autorização aparece desmarcada; sem ela, nada se guarda e o bloco não muda.
      await abrirAbreFecha(linha);
      await page.getByTestId("motivo-escolha-1").selectOption("tratamento_medico");
      const cx = page.getByTestId("motivo-consentimento-saude");
      await expect(cx).toBeVisible();
      await expect(cx).not.toBeChecked();
      await page.getByTestId("motivo-guardar").click();
      await expect(page.getByTestId("motivo-erro")).toHaveText("Para guardar um motivo de saúde, marque a autorização.");
      await expect(linha).toContainText("Motivo da estadia: Mudança familiar");
      // Marcada: dos 4 públicos, Farmácia e Hospital sobem; Academia e Escola ficam em "Também por perto".
      await cx.check();
      await page.getByTestId("motivo-guardar").click();
      await expect(linha).toContainText("Motivo da estadia: Tratamento de saúde");
      // Asserção alterada (D1 da Pista 3, #4666, com a isca da fatia 4): a Parada e o Mercado não entram antes do aceite.
      expect(await nomesTodos(page, "perto-motivo-grupo")).toEqual(["Farmácia do Centro (lab)", "Hospital Santa Clara (lab)"]);
      expect(await nomesTodos(page, "perto-tambem-grupo")).toEqual(["Academia Movimento (lab)", "Escola Estadual (lab)"]);
      await page.locator('section[aria-labelledby="localizacao-title"]').screenshot({ path: `${SAIDA}/t2402-saude-${w}.png` });

      // "Prefiro não dizer": o bloco de sempre, por categoria.
      await page.getByTestId("motivo-escolha-1").selectOption("");
      await page.getByTestId("motivo-guardar").click();
      await expect(linha).toContainText("Motivo da estadia: Prefiro não dizer");
      await expect(page.getByTestId("perto-categorias")).toBeVisible();
      await expect(page.getByText("Para o seu motivo")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
  }

  test("2. com sessão: até 3 motivos no perfil, valem no outro anúncio; o pedido vem com a marca desmarcada", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await entrarNaPagina(page, inq.email, senha);
    await page.goto(`/imoveis/${ids.a}`, { waitUntil: "domcontentloaded" });
    const linha = page.getByTestId("motivo-do-perto-botao");
    await expect(linha).toContainText("vale no perfil", { timeout: 30_000 });
    // 1.º Viagem longa (Academia sobe primeiro), 2.º Intercâmbio (Transporte, Mercado, Educação, por distância).
    await escolher(page, ["viagem_longa", "intercambio_pos"]);
    await expect(linha).toContainText("Motivo da estadia: Viagem longa, Intercâmbio / pós-graduação");
    // Asserção alterada (D1 da Pista 3, #4666): a Parada e o Mercado não entram antes do aceite; dos 4 públicos sobem a
    // Academia (viagem longa) e a Escola (intercâmbio).
    expect(await nomes(page, "perto-motivo-grupo")).toEqual(["Academia Movimento (lab)", "Escola Estadual (lab)"]);
    const { data } = await adm().from("profiles").select("motivos_estadia, motivo_estadia, motivo_saude_consentido_em").eq("id", ids.inq!).single();
    expect(data).toEqual({ motivos_estadia: ["viagem_longa", "intercambio_pos"], motivo_estadia: "viagem_longa", motivo_saude_consentido_em: null });

    // Vale nos outros anúncios.
    await page.goto(`/imoveis/${ids.b}`, { waitUntil: "domcontentloaded" });
    await expect(linha).toContainText("Motivo da estadia: Viagem longa, Intercâmbio / pós-graduação", { timeout: 30_000 });
    // Asserção alterada (D1 da Pista 3, #4666): a Parada e o Mercado não entram antes do aceite; dos 4 públicos sobem a
    // Academia (viagem longa) e a Escola (intercâmbio).
    expect(await nomes(page, "perto-motivo-grupo")).toEqual(["Academia Movimento (lab)", "Escola Estadual (lab)"]);

    // O pedido: o campo vem com o motivo principal, mas só vai com a marca — que começa desmarcada.
    await expect(page.getByTestId("candidatura-motivo")).toHaveValue("viagem_longa");
    const marca = page.getByTestId("candidatura-enviar-motivo");
    await expect(marca).toBeVisible();
    await expect(marca).not.toBeChecked();
    await expect(page.getByText("Enviar meu motivo ao proprietário neste pedido. Sem marcar, o pedido vai sem motivo.")).toBeVisible();
  });
});
