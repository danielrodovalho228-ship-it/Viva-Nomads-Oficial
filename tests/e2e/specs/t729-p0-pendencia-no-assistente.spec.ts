import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T729 (era t707) — P0 do uso real do Daniel (30/10): atalho de pendência de RASCUNHO abre o passo dentro do assistente.
 *   A. Meus anúncios: o cartão do rascunho sem fotos diz QUANTO falta (E1331, PR 2 do E1323: a contagem, nunca os nomes
 *      dos itens) e o "Continuar editando" — e a foto e o título, o mesmo destino — leva a /novo?draft=<id>&etapa=1, a
 *      1.ª etapa com pendência: o Passo 2 (Fotos) do assistente, com "Passo 2 de 10" e o envio de fotos. Nenhum atalho do
 *      cartão do rascunho aponta para o editor por seções.
 *   B. Anúncio publicado sem tipo de entrada: o aviso do painel abre o editor por seções JÁ na seção "Regras da casa"
 *      (aberta), onde fica o tipo de entrada.
 */
const SAIDA = "tests/laboratorio/saida";

test.describe("T729 — P0: pendência do rascunho abre o passo no assistente", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t729.${sufixo}@lab.vivanomads.test`, nome: "Dora Pendência", role: "owner" as const };
  const ids: { dono?: string; rascunho?: string; ativo?: string } = {};

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await criarImovelPronto(ids.dono, `Rascunho sem fotos t729 ${sufixo}`);
    ids.ativo = await criarImovelPronto(ids.dono, `Publicado sem entrada t729 ${sufixo}`, { ativo: true });
    // O rascunho fica sem fotos (o caso do Daniel); o publicado, sem o tipo de entrada (anúncio de antes da regra).
    expect((await adm().from("property_photos").delete().eq("property_id", ids.rascunho!)).error).toBeNull();
    expect((await adm().from("properties").update({ draft_data: { title: `Rascunho sem fotos t729 ${sufixo}`, photos: [] } }).eq("id", ids.rascunho!)).error).toBeNull();
    expect((await adm().from("properties").update({ tipo_entrada: null }).eq("id", ids.ativo!)).error).toBeNull();
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  test("A: o cartão do rascunho diz quanto falta e o 'Continuar editando' leva ao Passo 2 (Fotos) do assistente", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    // MUDANÇA DECLARADA (ORDEM-DUET-1974): antes, a lista "Falta para publicar" (data-testid="falta-publicar") com um link por
    // item ("pendencia-fotos", "pendencia-identidade"). O PR 2 do E1323 (4a80275fc, E1331) trocou-a pela contagem
    // ("cartao-faltam") e pelo "Continuar editando", que abre a 1.ª etapa com pendência (a função única). A regra do P0 fica:
    // o atalho do rascunho abre o passo DENTRO do assistente, nunca o editor por seções.
    const cartao = p.locator(`[data-testid="meu-anuncio"][data-imovel="${ids.rascunho}"]`);
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o cartão nomeia o passo que falta, não conta itens.
    await expect(cartao.getByTestId("cartao-faltam")).toHaveText(/^(Falta o passo .+|Faltam o passo .+ e mais \d+ passos?) para publicar\.$/, { timeout: 30_000 });
    const continuar = cartao.getByRole("link", { name: "Continuar editando" });
    await expect(continuar).toBeVisible();
    // Asserção alterada (E1436 fatia 1, 11/12): na ordem nova as Fotos são a Etapa 3 (índice 2): o destino passa de etapa=1 a etapa=2.
    const destinoPasso2 = new RegExp(`^/dashboard/imoveis/novo\\?draft=${ids.rascunho}&etapa=2$`);
    expect(await continuar.getAttribute("href"), "o rascunho sem fotos retoma na 1.ª etapa com pendência: a Etapa 3 (Fotos)").toMatch(destinoPasso2);
    // ASSERÇÃO ALTERADA (ORDEM-DUET-2170, item 6): o #4445 (t622, ORDEM-2038 §2) tirou a moldura da foto do rascunho sem
    // fotos — já não há "cartao-foto-link" — e pôs no corpo a linha "Sem fotos ainda · Adicionar fotos". Antes: o título e a
    // foto com o destino do Continuar. Agora: o título e o "Adicionar fotos" com esse mesmo destino, e nenhuma moldura vazia.
    await expect(cartao.getByTestId("cartao-foto-link")).toHaveCount(0);
    await expect(cartao.getByTestId("cartao-sem-fotos")).toHaveText(/^Sem fotos ainda · Adicionar fotos$/);
    for (const testid of ["cartao-titulo-link", "cartao-adicionar-fotos"]) {
      expect(await cartao.getByTestId(testid).getAttribute("href"), `${testid}: o mesmo destino do Continuar (E510)`).toMatch(destinoPasso2);
    }
    for (const href of await cartao.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""))) {
      expect(href, "nenhum atalho do rascunho vai ao editor por seções").not.toContain("/editar");
    }
    await p.screenshot({ path: `${SAIDA}/t729-cartao-pendencias-390.png`, fullPage: true });
    await continuar.click();
    // E615: a URL passa a dizer o passo pelo nome (etapa=1 → etapa=fotos) assim que o assistente abre.
    // Asserção alterada (E1436 fatia 1, 11/12): as Fotos são o índice 2 na ordem nova.
    await expect(p).toHaveURL(new RegExp(`/dashboard/imoveis/novo\\?draft=${ids.rascunho}&etapa=(2|fotos)$`));
    await expect(p.getByTestId("etapa-fotos")).toBeVisible({ timeout: 30_000 });
    // MUDANÇA DECLARADA (E1328, etapa C — PR 4400): a etapa C trocou o RodapeAssistente pelo RodapeCadastro e o texto do
    // passo passou para a barra do topo ("2 de 10 · Fotos", v2-topo-texto). Antes: passo-texto com "Passo 2 de 10". Mesmo significado.
    // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" e as Fotos são a Etapa 3.
    await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 3 de 10 · Fotos$/);
    await p.screenshot({ path: `${SAIDA}/t729-passo2-fotos-390.png`, fullPage: true });
    await p.context().close();
  });

  test("B: publicado sem tipo de entrada → sem pendência na lista (E508); o editor abre na seção Regras", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    // E508 (D-S2-04): anúncio no ar não carrega pendência de cadastro — nem dica no topo, nem link no cartão.
    await expect(p.locator(`[data-testid="meu-anuncio"][data-imovel="${ids.ativo}"]`)).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("aviso-tipo-entrada")).toHaveCount(0);
    await expect(p.locator(`[data-testid="meu-anuncio"][data-imovel="${ids.ativo}"]`).getByTestId("card-tipo-entrada")).toHaveCount(0);
    await p.goto(`/dashboard/imoveis/${ids.ativo}/editar#secao-regras`, { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("secao-regras")).toHaveAttribute("data-aberta", "true", { timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t729-editor-regras-1280.png`, fullPage: true });
    await p.context().close();
  });
});
