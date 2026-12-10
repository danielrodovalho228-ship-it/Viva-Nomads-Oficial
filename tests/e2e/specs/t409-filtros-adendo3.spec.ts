import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirTodasAsSecoes } from "../fixtures/busca-folha";

/**
 * T409 — ADENDO 3 AO FILTROS-B (E39–E43), na MASSA VARIADA do laboratório (cidade única do teste; a base pública só tem
 * exemplos, e exemplo não conta quando há filtro — E9):
 *   A — Apartamento, caução, 30–180 dias, Pronto para Morar;
 *   B — Casa, SEM caução (só seguro-fiança);
 *   C — Studio, mínimo de 120 dias;
 *   D — Apartamento, máximo de 60 dias.
 * Ninguém tem medição de internet; todos informam 200 Mbps.
 * Prova: Wi-Fi fora do painel e ?comod=wifi ignorado (E39); E1078 (ORDEM-382 (a), asserção alterada): sem medição, a
 * seção de VELOCIDADE existe pela velocidade informada e ?internet=100 vale (os 4 informam 200); o estrito ?medida=1,
 * sem medição nenhuma, é ignorado (E40); caução e estadia filtram (E41); tipos em 0 ficam com "· 0" e desativados (E42); ?seguro=1
 * (ORDEM-DUET-1866, asserção alterada: com a flag do garantidor desligada, a do laboratório) não vira filtro e não há chip
 * de seguro (E43.6); Pronto para Morar é um estado só — folha e chip ativo (E43.7).
 */
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const CIDADE = `Cidade Adendo3 ${sufixo}`;
const dono = { email: `dono.t409.${sufixo}@lab.vivanomads.test`, nome: "Dalva Filtros", role: "owner" as const };
const ids: { dono?: string; a?: string; b?: string; c?: string; d?: string } = {};
const LOCAL = `/buscar?local=${encodeURIComponent(CIDADE)}`;

async function abrirFolha(page: Page, url: string) {
  await expect(async () => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    // E82-A: a pílula "Mais filtros" da linha única, em toda largura.
    await page.getByTestId("pilula-mais").click({ timeout: 5_000 });
    await expect(page.getByTestId("painel-filtros")).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  // Asserção alterada (E1390, 10/12): as seções da folha abrem fechadas; abrem-se todas para ver a folha inteira.
  return abrirTodasAsSecoes(page);
}
const n = async (page: Page, testId: string) => Number(await page.getByTestId(testId).getAttribute("data-n"));
const total = async (page: Page) => Number(await page.getByTestId("aplicar-filtros").getAttribute("data-total"));
const cartoes = (page: Page) => page.locator('[data-testid="card-resultado"]');

test.describe("T409 — Adendo 3 ao FILTROS-B: auditoria dos filtros (E39–E43)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.a = await criarImovelPronto(ids.dono, `Apto A ${sufixo}`, { ativo: true, preco: 2200 });
    ids.b = await criarImovelPronto(ids.dono, `Casa B ${sufixo}`, { ativo: true, preco: 3000 });
    ids.c = await criarImovelPronto(ids.dono, `Studio C ${sufixo}`, { ativo: true, preco: 2400 });
    ids.d = await criarImovelPronto(ids.dono, `Apto D ${sufixo}`, { ativo: true, preco: 2600 });
    const muda = async (id: string, campos: Record<string, unknown>) => {
      const { error } = await adm().from("properties").update(campos).eq("id", id);
      if (error) throw error;
    };
    const comum = { city: CIDADE, utilities_mode: "real", internet_mbps: 200 };
    await muda(ids.a, { ...comum, property_type: "Apartamento", garantias_aceitas: ["caucao"], min_period_days: 30, max_period_days: 180, ready_to_live_badge: true });
    await muda(ids.b, { ...comum, property_type: "Casa", garantias_aceitas: ["seguro_fianca"], accepts_insurance: true, min_period_days: 30, max_period_days: 180 });
    await muda(ids.c, { ...comum, property_type: "Studio", garantias_aceitas: ["caucao"], min_period_days: 120, max_period_days: 180 });
    await muda(ids.d, { ...comum, property_type: "Apartamento", garantias_aceitas: ["caucao"], min_period_days: 30, max_period_days: 60 });
  });
  test.afterAll(async () => {
    if (!NO_LABORATORIO) return;
    await apagarContas([ids.dono]);
  });

  test("E39 + E40 + E1078: sem Wi-Fi no painel (?comod=wifi ignorado); sem medição, a velocidade informada vale e ?medida=1 é ignorado", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const folha = await abrirFolha(page, `${LOCAL}&comod=wifi&internet=100&medida=1`);
    // Os filtros antigos não tiram ninguém: os 4 continuam contando.
    await expect.poll(() => total(page), { timeout: 30_000 }).toBe(4);
    await expect(folha.getByTestId("faceta-comodidade-wifi")).toHaveCount(0);
    await expect(folha.getByTestId("painel-comodidades").getByRole("button", { name: /Wi-Fi/ })).toHaveCount(0);
    await expect(folha.getByTestId("painel-internet")).toBeVisible();
    await expect(folha.getByTestId("painel-internet-vazio")).toHaveCount(0);
    await page.screenshot({ path: `${SAIDA}/t409-sem-wifi-sem-medicao-1280.png`, fullPage: false });
    await page.keyboard.press("Escape");
    // A URL mantém a velocidade (?internet=100) e perde o estrito sem medição (?medida=1) e a comodidade antiga.
    await expect(page).toHaveURL(/[?&]internet=100/);
    await expect(page).not.toHaveURL(/[?&]medida=/);
    await expect(page).not.toHaveURL(/comod=wifi/);
    await expect(cartoes(page)).toHaveCount(4, { timeout: 20_000 });
  });

  test("E41 + E42: caução e estadia filtram; tipos em 0 mostram '· 0' e ficam desativados", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await abrirFolha(page, LOCAL);
    await expect.poll(() => total(page), { timeout: 30_000 }).toBe(4);
    expect(await n(page, "faceta-garantia-caucao")).toBe(3);
    // ORDEM-DUET-1866 (asserção alterada): com a flag desligada, o filtro não oferece o seguro-fiança.
    await expect(page.getByTestId("faceta-garantia-seguro_fianca")).toHaveCount(0);
    // E105: os tipos moram só na pílula "Tipo" (conferidos no fim deste teste, com a folha fechada).
    // Escolher caução leva o "Mostrar N" ao número do chip, e a lista ao mesmo número.
    await page.getByTestId("faceta-garantia-caucao").click();
    await expect.poll(() => total(page)).toBe(3);
    await page.screenshot({ path: `${SAIDA}/t409-caucao-tipos-390.png`, fullPage: false });
    await page.getByTestId("aplicar-filtros").click();
    await expect(cartoes(page)).toHaveCount(3, { timeout: 20_000 });
    await expect(page.locator(`[data-testid="card-resultado"][data-id="${ids.b}"]`)).toHaveCount(0);
    // E42 na pílula "Tipo" (E105: o único lugar do tipo): os de 0 com "· 0" e desativados; Apartamento (A e D, ambos com
    // caução) conta 2.
    // Asserção alterada (E1390, 10/12): o Tipo mora na seção "Tipo de imóvel" da folha "Filtros".
    await abrirFolha(page, page.url());
    for (const tipo of ["loft", "cobertura", "casa_condominio", "flat", "quarto", "chacara"]) {
      await expect(page.getByTestId(`faceta-tipo-${tipo}`), tipo).toBeDisabled();
      await expect(page.getByTestId(`faceta-tipo-${tipo}-n`), tipo).toHaveText("· 0");
    }
    expect(await n(page, "faceta-tipo-apartamento")).toBe(2);
    await page.keyboard.press("Escape");
    // I1: a Estadia mora só no painel de datas — as mesmas contagens, sobre a lista com caução (A, C e D).
    // Asserção alterada (E1390, 10/12): o painel abre pela linha de resumo da barra (barra-abrir).
    await page.getByTestId("barra-abrir").click();
    expect(await n(page, "pilula-datas-estadia-60")).toBe(2); // C (mínimo 120) fora
    expect(await n(page, "pilula-datas-estadia-120")).toBe(2); // D (máximo 60) fora
    expect(await n(page, "pilula-datas-estadia-180")).toBe(2);
  });

  // ORDEM-DUET-1866 (asserção alterada): com a flag do garantidor desligada (a do laboratório), o atalho antigo ?seguro=1
  // e o ?garantia=seguro_fianca não filtram nada — a lista fica com os 4 e não há chip de seguro.
  test("E43 (6): com a flag desligada, ?seguro=1 não vira filtro e não há chip de seguro", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${LOCAL}&seguro=1`, { waitUntil: "domcontentloaded" });
    await expect(page).not.toHaveURL(/[?&]seguro=1/, { timeout: 30_000 });
    await expect(page).not.toHaveURL(/garantia=seguro_fianca/);
    await expect(cartoes(page)).toHaveCount(4, { timeout: 20_000 });
    await page.goto(`${LOCAL}&garantia=seguro_fianca`, { waitUntil: "domcontentloaded" });
    await expect(cartoes(page)).toHaveCount(4, { timeout: 20_000 });
    await expect(page).not.toHaveURL(/garantia=seguro_fianca/);
    const folha = await abrirFolha(page, page.url());
    await expect(folha.getByTestId("faceta-garantia-seguro_fianca")).toHaveCount(0);
    await expect(folha.getByRole("button", { name: /Aceita Seguro/i })).toHaveCount(0);
  });

  test("E43 (7): Pronto para Morar — o chip da folha e o filtro ativo são o mesmo estado e contam 1", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await abrirFolha(page, LOCAL);
    await expect.poll(() => total(page), { timeout: 30_000 }).toBe(4);
    expect(await n(page, "faceta-pronto")).toBe(1);
    await page.getByTestId("faceta-pronto").click();
    await expect.poll(() => total(page)).toBe(1);
    await page.getByTestId("aplicar-filtros").click();
    await expect(page).toHaveURL(/pronto=1/);
    await expect(cartoes(page)).toHaveCount(1, { timeout: 20_000 });
    // E82-A: sem a fileira de chips ativos — a pílula "Mais filtros" fica ativa; tirar pela folha (o mesmo estado) volta
    // a lista inteira e a URL perde o ?pronto.
    // Asserção alterada (E1390, 10/12): o botão Filtros mostra a contagem (data-n) e "Pronto para Morar" é caixa de marcar.
    await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "1");
    const folha = await abrirFolha(page, page.url());
    await expect(folha.getByTestId("faceta-pronto")).toBeChecked();
    await folha.getByTestId("faceta-pronto").click();
    await page.getByTestId("aplicar-filtros").click();
    await expect(page).not.toHaveURL(/pronto=1/);
    await expect(cartoes(page)).toHaveCount(4, { timeout: 20_000 });
  });
});
