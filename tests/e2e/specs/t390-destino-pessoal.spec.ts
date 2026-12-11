import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T390 — DESTINO-PESSOAL-B: "Outro local" pessoal na busca. Só no laboratório (OSM simulado: nada sai para a rede;
  endereço com "inexistente" não é achado).
   E1397 (11/12, decisão do Daniel): a entrada da busca segue os prints do Furnished Finder — a tela antiga do destino
   ("Outro local", "Não achei meu local", "Seus locais") saiu. 1–3 leem a entrada nova; 4 (admin) não é da entrada.
   1. Sem login: a folha "Buscar" só sugere a cidade; um endereço digitado não vira destino nem é guardado.
   2. Cidade não servida: sem sugestão; a busca leva o texto e nenhum pedido "Não achei" nasce.
   3. Logada: nada de "Seus locais" nem gravação; um destino pela URL continua a valer.
   4. Admin: vê só o agregado — a região com 5 pessoas aparece, a com 4 não; nenhum rótulo pessoal na tela;
      "Promover a âncora" leva o centro da região ao cadastro; o pedido "Não achei" é resolvido na mesma tela.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: string[] = [];
const contas = Array.from({ length: 5 }, (_, n) => ({ email: `destino.pessoal.${n}.${sufixo}@lab.vivanomads.test`, nome: `Pessoa Destino ${n}`, role: "tenant" as const }));
const SEGREDO = `Casa da Tia ${sufixo}`;
const LUGAR = `Clínica Lab ${sufixo}`;
// Cinco pessoas na mesma região de ~300 m; quatro em outra (não aparece).
const CINCO = { lat: -18.905, lng: -48.272 };
const QUATRO = { lat: -18.951, lng: -48.301 };

/**
  Asserção alterada (E1397, 11/12 — decisão do Daniel: a entrada da busca segue os prints do Furnished Finder e a tela
  antiga "Onde você vai trabalhar ou estudar?" com os pontos sai). A barra abre a folha "Buscar"; o lugar é a cidade em
  "Para onde você vai?" (combobox com a lista "Cidades"). Não há campo de "Outro local" pessoal na busca.
*/
async function abrirBusca(page: Page) {
  await expect(async () => {
    await page.getByTestId("barra-abrir").click({ timeout: 5_000 });
    await expect(page.getByRole("dialog", { name: "Buscar" })).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  const folha = page.getByRole("dialog", { name: "Buscar" });
  return { folha, cidade: folha.getByRole("combobox", { name: "Para onde você vai?" }) };
}
/** Nada da tela antiga do destino na folha nem na página. */
async function semTelaAntiga(page: Page) {
  for (const id of ["campo-destino", "outro-local-texto", "destino-digitado", "nao-achei-abrir", "destinos-pessoais", "destino-pessoal", "painel-pilula-local"]) {
    await expect(page.getByTestId(id), id).toHaveCount(0);
  }
  await expect(page.getByText(/Onde você vai trabalhar ou estudar/)).toHaveCount(0);
}

const semRolagemLateral = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

test.describe("T390 — DESTINO-PESSOAL-B: Outro local pessoal", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    for (const c of contas) ids.push(await criarConta(c, senha));
  });

  test.afterAll(async () => {
    await adm().from("destinos_nao_achados").delete().eq("nome", LUGAR);
    await apagarContas(ids);
  });

  // Asserção alterada (E1397, 11/12 — decisão do Daniel, entrada à FF): sem a tela antiga, um endereço digitado não vira
  // destino: a folha só sugere a cidade servida; nada vai para a URL como ponto e nada é guardado.
  test("1. sem login: a folha Buscar só sugere a cidade; um endereço digitado não vira destino e nada é guardado", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const antes = (await adm().from("destinos_pessoais").select("id", { count: "exact", head: true })).count ?? 0;
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const { folha, cidade } = await abrirBusca(page);
    await semTelaAntiga(page);
    await cidade.fill(`Hospital do Lab ${sufixo}, 123`);
    await expect(page.getByRole("listbox", { name: "Cidades" }).getByRole("option")).toHaveCount(0);
    await cidade.fill("uber");
    await expect(page.getByRole("listbox", { name: "Cidades" }).getByRole("option")).toHaveText(["Uberlândia, MG"]);
    await page.getByRole("option", { name: "Uberlândia, MG" }).click();
    await folha.getByRole("button", { name: "Buscar", exact: true }).click();
    await expect(page).toHaveURL(/[?&]local=Uberl%C3%A2ndia(&|$)/);
    await expect(page).not.toHaveURL(/dlat=|dlng=|drot=/);
    await expect(page.getByTestId("barra-local")).toHaveText("Uberlândia, MG");
    expect((await adm().from("destinos_pessoais").select("id", { count: "exact", head: true })).count ?? 0).toBe(antes);
    await semRolagemLateral(page);
    await page.screenshot({ path: "tests/laboratorio/saida/t390-1-outro-local-390.png", fullPage: true });
    await ctx.close();
  });

  // Asserção alterada (E1397, 11/12 — decisão do Daniel, entrada à FF): o "Não achei meu local" morava na tela antiga e
  // saiu com ela. Uma cidade que a Viva não serve não tem sugestão; buscá-la pela lupa leva o texto como local e não
  // abre pedido nenhum.
  test("2. cidade não servida: sem sugestão, a busca leva o texto e nenhum pedido 'Não achei' nasce", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const { folha, cidade } = await abrirBusca(page);
    await semTelaAntiga(page);
    await cidade.fill(LUGAR);
    await expect(page.getByRole("listbox", { name: "Cidades" }).getByRole("option")).toHaveCount(0);
    await folha.getByRole("button", { name: "Buscar", exact: true }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("local")).toBe(LUGAR);
    await expect(page.getByTestId("barra-local")).toHaveText(LUGAR);
    const { data } = await adm().from("destinos_nao_achados").select("nome").eq("nome", LUGAR);
    expect(data).toEqual([]);
    await page.screenshot({ path: "tests/laboratorio/saida/t390-2-nao-achei-1280.png", fullPage: true });
    await ctx.close();
  });

  // Asserção alterada (E1397, 11/12 — decisão do Daniel, entrada à FF): logada, a busca também não guarda nem mostra
  // "Seus locais"; um destino que chega pela URL (link antigo) continua a valer e a barra segue com a cidade.
  test("3. logada: nenhum local pessoal na busca; um destino pela URL continua a valer", async ({ browser }) => {
    const page = await entrar(browser, contas[0].email, senha);
    await page.goto(`/buscar?local=Uberl%C3%A2ndia&dlat=${CINCO.lat}&dlng=${CINCO.lng}&drot=${encodeURIComponent(`Trabalho da Pessoa ${sufixo}`)}&modo=carro`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("tempo-cartao").first()).toContainText(`Trabalho da Pessoa ${sufixo}`, { timeout: 30_000 });
    await expect(page.getByTestId("barra-local")).toHaveText("Uberlândia, MG");
    await abrirBusca(page);
    await semTelaAntiga(page);
    await page.keyboard.press("Escape");
    expect((await adm().from("destinos_pessoais").select("id").eq("user_id", ids[0])).data ?? []).toEqual([]);
    await page.context().close();
  });

  test("4. admin: só o agregado (5+ pessoas), 'Promover a âncora' e o pedido resolvido", async ({ browser }) => {
    test.skip(!hasAccount("admin"), "conta de admin do laboratório não configurada");
    const agora = new Date().toISOString();
    const { error } = await adm()
      .from("destinos_pessoais")
      .insert([
        ...ids.map((user_id) => ({ user_id, rotulo: SEGREDO, lat: CINCO.lat, lng: CINCO.lng, usado_em: agora })),
        ...ids.slice(0, 4).map((user_id) => ({ user_id, rotulo: SEGREDO, lat: QUATRO.lat, lng: QUATRO.lng, usado_em: agora })),
      ]);
    expect(error).toBeNull();
    // Separado da entrada (E1397, 11/12): o pedido "Não achei" já não nasce na busca (teste 2); o admin lê-o do banco.
    const { error: ePedido } = await adm().from("destinos_nao_achados").insert({ nome: LUGAR, cidade: "Uberlândia" });
    expect(ePedido).toBeNull();
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto("/admin/destinos", { waitUntil: "domcontentloaded" });
    const pontos = page.getByTestId("pontos-pessoais");
    // A região dos cinco: centro da célula de ~300 m (nunca o ponto de alguém).
    const linha = pontos.locator('[data-testid="ponto-pessoal"][data-pessoas="5"]');
    await expect(linha.first()).toBeVisible({ timeout: 30_000 });
    await expect(pontos).not.toContainText("-18.95"); // a região dos quatro não aparece
    await expect(page.getByText(SEGREDO)).toHaveCount(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t390-4-admin-1280.png", fullPage: true });
    await linha.first().getByTestId("promover-ancora").click();
    await expect(page.getByTestId("promover-aviso")).toBeVisible();
    await expect(page.getByTestId("destino-lat")).toHaveValue(/^-18\.90/);
    await expect(page.getByTestId("destino-lng")).toHaveValue(/^-48\.27/);
    const pedido = page.getByTestId("nao-achado").filter({ hasText: LUGAR });
    await expect(pedido).toBeVisible();
    await pedido.getByTestId("resolver-nao-achado").click();
    await expect(page.getByTestId("nao-achado").filter({ hasText: LUGAR })).toHaveCount(0, { timeout: 20_000 });
    await ctx.close();
  });
});
