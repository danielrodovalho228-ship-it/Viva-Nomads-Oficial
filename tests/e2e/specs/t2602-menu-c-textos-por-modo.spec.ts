import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, cnpjAleatorio, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2602 — Frente (c) do fecho do menu, PR 2 (§45/§46, 18/12): os textos das páginas partilhadas falam com o modo aberto.
  Uma conta com dois papéis (mora e tem imóvel), sem conversas, abre Ferramentas, Simulador e Mensagens:
   - no modo morador: o texto do morador (nada que fale só a quem anuncia; o vazio das Mensagens manda buscar imóvel);
   - no modo proprietário: o texto do dono (o de antes; o vazio das Mensagens leva aos pedidos de moradia).
  Abrir a página partilhada não troca o modo (§44). Nasce vermelho na main: o morador lia os textos do dono.
  §60 (coordenador, 18/12): os textos do morador fechados por ele, e o ponto B — no modo Avaliador, Ferramentas e Simulador
  com o texto do Proprietário; as Mensagens vazias sem botão nem "Como funciona" (a lista do avaliador não está no mapa).
  Asserção alterada (§60, 18/12): o subtítulo do morador nas Ferramentas passou ao texto do coordenador.
  §62 (coordenador, 18/12): o corpo das Mensagens vazias nos três modos — Morador e Proprietário com o texto de sempre,
  o Avaliador com o próprio (a conversa do pedido abre no envio, por isso "lhe envia um pedido de avaliação").
  §64 (coordenador, 18/12): a frase do Avaliador cobre o proprietário e o morador, e leva a mesma regra do contato no fim.
  Asserção alterada (§64, 18/12): o corpo do Avaliador passou à frase do §64 com a regra do contato.
  Capturas a 390 e 1280 em tests/laboratorio/saida.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `dois.t2602.${sufixo}@lab.vivanomads.test`, nome: "Rita Dois Papeis", role: "tenant" as const };
const ids: Record<string, string> = {};
const avaliador = { email: `aval.t2602.${sufixo}@lab.vivanomads.test`, nome: "Beto Avaliador", role: "tenant" as const };
const SAIDA = "tests/laboratorio/saida";

const SUB_FERR_DONO = "Tudo o que ajuda você a analisar, fechar e proteger a locação — em um só lugar.";
const SUB_FERR_MORADOR = "As ferramentas da Viva em um só lugar: as que acompanham sua estadia e as de quem pensa em anunciar um imóvel.";
const SUB_SIM_MORADOR = /^Para quem pensa em anunciar um imóvel:/;
const CORPO_VAZIO_SEMPRE = /^A conversa começa quando você pede um imóvel ou quando alguém pede o seu\./;
// §64: a frase cobre o proprietário e o morador; a regra do contato é a mesma dos outros dois modos, no fim.
const REGRA_CONTATO = "Telefone e e-mail nunca são trocados na conversa: aparecem como “contato protegido”, em qualquer fase, inclusive depois do aceite. Em caso de emergência, fale com o telefone da Viva.";
const CORPO_VAZIO_AVALIADOR = `Suas conversas aparecem aqui quando o proprietário ou o morador de um imóvel lhe envia um pedido de avaliação. ${REGRA_CONTATO}`;
const SUB_SIM_DONO = "Rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só, com os seus números.";

const modo = (preferred_mode: "tenant" | "owner", papel_ativo: "morador" | "proprietario") =>
  adm().from("profiles").update({ preferred_mode, papel_ativo, papel_ativo_escolhido_em: new Date().toISOString() }).eq("id", ids.conta);

async function abrir(browser: Browser, w: 390 | 1280, rota: string, email = conta.email): Promise<Page> {
  const page = await entrar(browser, email, senha);
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await page.goto(rota, { waitUntil: "domcontentloaded" });
  return page;
}

async function capturar(page: Page, nome: string) {
  const estado = await page.context().storageState();
  const vp = page.viewportSize()!;
  const ctx = await page.context().browser()!.newContext({ storageState: estado, viewport: vp, deviceScaleFactor: 2 });
  const p2 = await ctx.newPage();
  await p2.goto(page.url(), { waitUntil: "networkidle" });
  const altura = await p2.evaluate(() => document.documentElement.scrollHeight);
  await p2.setViewportSize({ width: vp.width, height: Math.max(vp.height, altura) });
  await p2.evaluate(() => Promise.all(Array.from(document.images).map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))));
  await p2.waitForTimeout(1200);
  await p2.screenshot({ path: `${SAIDA}/t2602-${nome}.png` });
  await ctx.close();
}

const subtitulo = (page: Page) => page.locator("[data-titulo-pagina] + p");

test.describe("T2602 — frente (c), PR 2: os textos das páginas partilhadas acompanham o modo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    ids.imovel = await criarImovelPronto(ids.conta, `Apto da Rita t2602 ${sufixo}`);
    // §60 B: a conta do avaliador (parceria publicada, papel ativo Avaliador).
    ids.avaliador = await criarConta(avaliador, senha);
    const { error } = await adm()
      .from("parceiros")
      .insert({
        user_id: ids.avaliador,
        tipo_pessoa: "pj",
        documento: cnpjAleatorio(),
        nome_publico: `Avaliações Beto ${sufixo}`,
        slug: `avaliacoes-beto-${sufixo}`,
        categorias: ["limpeza"],
        cidades: ["Uberlândia"],
        descricao_curta: "Avaliação de imóveis para a Viva.",
        status: "publicado",
        publicado_em: new Date().toISOString(),
      });
    if (error) throw error;
    const papel = await adm().from("profiles").update({ papel_ativo: "parceiro", papel_ativo_escolhido_em: new Date().toISOString() }).eq("id", ids.avaliador);
    if (papel.error) throw papel.error;
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta, ids.avaliador]);
  });

  for (const w of [390, 1280] as const) {
    test(`${w} px — modo morador: Ferramentas, Simulador e Mensagens com o texto do morador`, async ({ browser }) => {
      const { error } = await modo("tenant", "morador");
      if (error) throw error;
      const page = await abrir(browser, w, "/dashboard/ferramentas");
      await expect(subtitulo(page)).toHaveText(SUB_FERR_MORADOR, { timeout: 30_000 });
      await expect(page.getByText("Entenda o retorno antes de anunciar ou de investir em móveis.")).toHaveCount(0);
      await expect(page.getByTestId("ferramentas-grupo-texto").first()).toContainText("Para quem pensa em anunciar");
      await capturar(page, `ferramentas-morador-${w}`);
      await page.goto("/dashboard/simulador", { waitUntil: "domcontentloaded" });
      await expect(subtitulo(page)).toHaveText(SUB_SIM_MORADOR, { timeout: 30_000 });
      await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("mensagens-vazio")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("mensagens-vazio-texto")).toHaveText(CORPO_VAZIO_SEMPRE);
      await expect(page.getByTestId("mensagens-vazio-texto")).toContainText(REGRA_CONTATO);
      // Asserção alterada (Mensagens fatia 1, tela 2 do mockup de 17/12): o botão do morador diz "Buscar um imóvel". Mesma
      // força: o texto exato e, a seguir, o destino /buscar.
      await expect(page.getByTestId("mensagens-vazio-botao")).toHaveText("Buscar um imóvel");
      await expect(page.getByTestId("mensagens-vazio-botao")).toHaveAttribute("href", "/buscar");
      await capturar(page, `mensagens-morador-${w}`);
      // A página partilhada não trocou o modo (§44).
      const { data } = await adm().from("profiles").select("papel_ativo").eq("id", ids.conta).single();
      expect(data?.papel_ativo).toBe("morador");
      await page.context().close();
    });

    test(`${w} px — modo proprietário: Ferramentas, Simulador e Mensagens com o texto do dono`, async ({ browser }) => {
      const { error } = await modo("owner", "proprietario");
      if (error) throw error;
      const page = await abrir(browser, w, "/dashboard/ferramentas");
      await expect(subtitulo(page)).toHaveText(SUB_FERR_DONO, { timeout: 30_000 });
      await expect(page.getByTestId("ferramentas-grupo-texto").first()).toHaveText("Entenda o retorno antes de anunciar ou de investir em móveis.");
      await capturar(page, `ferramentas-proprietario-${w}`);
      await page.goto("/dashboard/simulador", { waitUntil: "domcontentloaded" });
      await expect(subtitulo(page)).toHaveText(SUB_SIM_DONO, { timeout: 30_000 });
      await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("mensagens-vazio")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("mensagens-vazio-texto")).toHaveText(CORPO_VAZIO_SEMPRE);
      await expect(page.getByTestId("mensagens-vazio-texto")).toContainText(REGRA_CONTATO);
      await expect(page.getByTestId("mensagens-vazio-botao")).toHaveText("Ver pedidos de moradia");
      await expect(page.getByTestId("mensagens-vazio-botao")).not.toHaveAttribute("href", "/buscar");
      await expect(page.locator('a[href="/como-funciona#para-proprietarios"]')).toBeVisible();
      await capturar(page, `mensagens-proprietario-${w}`);
      await page.context().close();
    });

    test(`${w} px — §60 B, modo avaliador: Ferramentas e Simulador com o texto do dono; Mensagens vazias sem botão`, async ({ browser }) => {
      const page = await abrir(browser, w, "/dashboard/ferramentas", avaliador.email);
      await expect(subtitulo(page)).toHaveText(SUB_FERR_DONO, { timeout: 30_000 });
      await expect(page.getByTestId("ferramentas-grupo-texto").first()).toHaveText("Entenda o retorno antes de anunciar ou de investir em móveis.");
      await expect(page.getByText("sua estadia")).toHaveCount(0);
      await capturar(page, `ferramentas-avaliador-${w}`);
      await page.goto("/dashboard/simulador", { waitUntil: "domcontentloaded" });
      await expect(subtitulo(page)).toHaveText(SUB_SIM_DONO, { timeout: 30_000 });
      await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("mensagens-vazio")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("mensagens-vazio-texto")).toHaveText(CORPO_VAZIO_AVALIADOR);
      await expect(page.getByTestId("mensagens-vazio-botao")).toHaveCount(0);
      await expect(page.getByTestId("mensagens-vazio").getByRole("link", { name: "Como funciona a conversa" })).toHaveCount(0);
      await capturar(page, `mensagens-avaliador-${w}`);
      // A página partilhada não trocou o papel (§44).
      const { data } = await adm().from("profiles").select("papel_ativo").eq("id", ids.avaliador).single();
      expect(data?.papel_ativo).toBe("parceiro");
      await page.context().close();
    });
  }
});
