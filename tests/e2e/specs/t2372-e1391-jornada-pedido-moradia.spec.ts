import { test, expect, type Page, type Browser } from "@playwright/test";
import { escolherMotivosERever, irAoPassoDoPedido } from "../fixtures/pedido";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2372 — E1391 (ORDEM-DUET-2283), a perna da automação da revisão do pedido de moradia: a jornada de ponta a ponta,
  pelas telas reais, dos dois lados. Contas próprias do laboratório (como a t232), um dono compatível em Uberlândia e
  um dono noutra cidade (Patos de Minas), para provar que o aviso e o mural vão só a quem combina.
    1. o morador publica o pedido pelo formulário e depois edita-o (o banco guarda a edição);
    2. o pedido aparece onde tem de aparecer: no mural do dono compatível ("Novos para você"); não no mural do dono de
       outra cidade; nunca em público (a /pedidos de quem não entrou vai para a entrada; a home não o lista);
    3. o dono compatível recebe o aviso de compatibilidade (pedido_avisos + o sino "Pedido de moradia compatível com
       o seu imóvel"); o dono de outra cidade não;
    4. o dono abre o pedido a partir do aviso: o clique no sino leva ao mural com o cartão do pedido; o link do e-mail
       (/dashboard/pedidos-cidade?pedido=&imovel=, o formato que a t711 prova no corpo do e-mail) abre o cartão já a
       oferecer o imóvel;
    5. o dono oferece o imóvel; o morador aceita para conversa; a conversa fica criada entre os dois (a mesma
       conversation_id nas duas mensagens) e os dois a vêem e escrevem em /dashboard/mensagens.
  Se um passo partir no produto, a trava fica vermelha nesse passo: é um defeito da jornada (bloqueador de 15/12).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2372.${sufixo}@lab.vivanomads.test`, nome: "Heitor Jornada Prado", role: "owner" as const };
const donoLonge = { email: `longe.t2372.${sufixo}@lab.vivanomads.test`, nome: "Iara Jornada Campos", role: "owner" as const };
const morador = { email: `mor.t2372.${sufixo}@lab.vivanomads.test`, nome: "Júlia Jornada Ramos", role: "tenant" as const };
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const ENTRADA = dia(20);
const TITULO = `Studio Jornada T2372 ${sufixo}`;
const RESPOSTA_DONO = `O studio está livre na sua data. ${sufixo}`;

const cartaoDono = (p: Page, pedidoId: string) => p.locator(`[data-testid="pedido-dono-cartao"][data-pedido="${pedidoId}"]`);

test.describe("T2372 — E1391: a jornada do pedido de moradia, de ponta a ponta", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

  let pMorador: Page;
  let pDono: Page;
  let pLonge: Page;

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    await adm().from("chaves_plataforma").upsert({ chave: "SMS_ATIVO", ligada: false, ligada_em: null });
    ids.dono = await criarConta(dono, senha);
    ids.longe = await criarConta(donoLonge, senha);
    ids.morador = await criarConta(morador, senha);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { ativo: true, preco: 3200 });
    ids.imovelLonge = await criarImovelPronto(ids.longe, `Loft Longe T2372 ${sufixo}`, { ativo: true, preco: 2800 });
    await adm().from("properties").update({ city: "Patos de Minas", address: "Centro" }).eq("id", ids.imovelLonge);
    pMorador = await entrar(browser, morador.email, senha);
    pDono = await entrar(browser, dono.email, senha);
    pLonge = await entrar(browser, donoLonge.email, senha);
  });

  test.afterAll(async () => {
    if (ids.morador) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.morador);
    await apagarContas([ids.dono, ids.longe, ids.morador]);
  });

  test("1. o morador publica o pedido pelo formulário e edita-o", async () => {
    const p = pMorador;
    await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${ENTRADA}&meses=3&orcamento=3500`, { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): os passos até à revisão.
    await irAoPassoDoPedido(p, 1);
    await expect(p.getByTestId("pedido-cidade")).toHaveAttribute("data-cidade-escolhida", "1");
    await escolherMotivosERever(p, ["trabalho_remoto"]);
    await p.getByTestId("pedido-publicar").click();
    await expect(p.getByRole("heading", { name: "Pedido publicado" })).toBeVisible({ timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t2372-1-publicado.png`, fullPage: true });

    const { data: pedido } = await adm().from("pedidos_moradia").select("id, status, cidade, uf, orcamento_mensal").eq("inquilino_id", ids.morador!).single();
    ids.pedido = pedido!.id as string;
    expect([pedido!.status, pedido!.cidade, pedido!.uf, Number(pedido!.orcamento_mensal)]).toEqual(["ativo", "Uberlândia", "MG", 3500]);

    // Editar: pela lista "Meus pedidos", o mesmo formulário, e o banco guarda o valor novo.
    await p.goto("/dashboard/pedidos", { waitUntil: "domcontentloaded" });
    const meu = p.locator(`[data-testid="meu-pedido"][data-pedido="${ids.pedido}"]`);
    await expect(meu).toBeVisible();
    await meu.getByTestId("pedido-editar").click();
    // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): a edição abre no passo 1, com
    // "Editar seu pedido" por cima do título; o orçamento está no passo 2 e "Salvar alterações" na revisão.
    await expect(p.getByText("Editar seu pedido", { exact: true })).toBeVisible();
    await expect(p.getByTestId("pedido-formulario")).toHaveAttribute("data-passo", "1");
    await expect(p.getByText("Carregando o pedido…")).toHaveCount(0, { timeout: 45_000 });
    await irAoPassoDoPedido(p, 2);
    await expect(p.getByTestId("pedido-orcamento")).toHaveValue("3.500", { timeout: 20_000 });
    await p.getByTestId("pedido-orcamento").fill("3800");
    await irAoPassoDoPedido(p, 3);
    // O motivo escolhido ao publicar volta escolhido na edição.
    await expect(p.getByTestId("pedido-motivo-trabalho_remoto")).toHaveAttribute("aria-pressed", "true");
    await irAoPassoDoPedido(p, 4);
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForURL(/\/dashboard\/pedidos\?editado=1/, { timeout: 30_000 });
    await expect(p.getByTestId("pedidos-aviso")).toContainText("Pedido atualizado");
    await expect.poll(async () => Number((await adm().from("pedidos_moradia").select("orcamento_mensal").eq("id", ids.pedido!).single()).data?.orcamento_mensal)).toBe(3800);
    const { count } = await adm().from("pedidos_moradia").select("id", { count: "exact", head: true }).eq("inquilino_id", ids.morador!);
    expect(count, "editar não cria um segundo pedido").toBe(1);
  });

  test("2. o pedido aparece no mural do dono compatível, não no do dono de outra cidade, e nunca em público", async ({ browser }) => {
    await pDono.goto("/dashboard/pedidos-cidade", { waitUntil: "domcontentloaded" });
    await expect(pDono.getByTestId("aba-novos")).toHaveAttribute("aria-selected", "true");
    const cartao = cartaoDono(pDono, ids.pedido!);
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    await expect(cartao.getByTestId("pedido-nome")).toHaveText("Inquilino(a)");
    await expect(cartao).not.toContainText(morador.email);
    await pDono.screenshot({ path: `${SAIDA}/t2372-2-mural-dono.png`, fullPage: true });

    await pLonge.goto("/dashboard/pedidos-cidade", { waitUntil: "domcontentloaded" });
    await expect(pLonge.getByTestId("abas-pedidos-dono")).toBeVisible({ timeout: 30_000 });
    await expect(cartaoDono(pLonge, ids.pedido!)).toHaveCount(0);

    // Em público: a /pedidos de quem não entrou leva à entrada; a home pública não lista pedidos (só a porta "Publicar").
    const anon = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await anon.goto("/pedidos", { waitUntil: "domcontentloaded" });
    await expect(anon).toHaveURL(/\/(auth|entrar)/, { timeout: 30_000 });
    await anon.goto("/", { waitUntil: "domcontentloaded" });
    await expect(anon.getByTestId("home-publicar-pedido")).toBeVisible();
    await expect(anon.locator(`[data-pedido="${ids.pedido}"]`)).toHaveCount(0);
    await anon.context().close();
  });

  test("3. o dono compatível recebe o aviso de compatibilidade; o dono de outra cidade não", async () => {
    const avisoDe = async (donoId: string) =>
      (await adm().from("pedido_avisos").select("id").eq("pedido_id", ids.pedido!).eq("dono_id", donoId)).data?.length ?? 0;
    await expect.poll(() => avisoDe(ids.dono!), { timeout: 30_000 }).toBe(1);
    expect(await avisoDe(ids.longe!)).toBe(0);
    const sinoDe = async (usuarioId: string) =>
      (await adm().from("avisos").select("id").eq("usuario_id", usuarioId).eq("evento", "pedido_compativel")).data?.length ?? 0;
    await expect.poll(() => sinoDe(ids.dono!), { timeout: 30_000 }).toBe(1);
    expect(await sinoDe(ids.longe!)).toBe(0);

    // Asserção alterada (E1404, 11/12): o topo do painel (com o sino) saiu do celular; a 390 o aviso conta na aba Conta e
    // mora em Notificações. O sino lê-se a 768, onde o topo do celular segue; o caso 4 volta aos 390.
    await pDono.setViewportSize({ width: 768, height: 1024 });
    await pDono.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const topo = pDono.getByTestId("topo-celular");
    await topo.getByTestId("sino-dono-celular").click();
    const aviso = topo.getByTestId("sino-dono-celular-painel").getByTestId("sino-aviso").filter({ hasText: "Pedido de moradia compatível com o seu imóvel" });
    await expect(aviso).toHaveCount(1);
    await pDono.screenshot({ path: `${SAIDA}/t2372-3-sino.png`, fullPage: true });
  });

  test("4. o dono abre o pedido a partir do aviso (o sino e o link do e-mail)", async () => {
    const topo = pDono.getByTestId("topo-celular");
    await topo.getByTestId("sino-dono-celular-painel").getByTestId("sino-aviso").filter({ hasText: "Pedido de moradia compatível com o seu imóvel" }).click();
    await expect(pDono).toHaveURL(/\/dashboard\/pedidos-cidade/, { timeout: 30_000 });
    await pDono.setViewportSize({ width: 390, height: 844 }); // E1404: de volta aos 390 depois do sino (caso 3)
    await expect(cartaoDono(pDono, ids.pedido!)).toBeVisible({ timeout: 30_000 });

    // O link do botão "Responder ao pedido" do e-mail: o cartão abre já a oferecer, com o imóvel escolhido.
    await pDono.goto(`/dashboard/pedidos-cidade?pedido=${ids.pedido}&imovel=${ids.imovel}`, { waitUntil: "domcontentloaded" });
    const cartao = cartaoDono(pDono, ids.pedido!);
    await expect(cartao.getByTestId("oferta-form")).toBeVisible({ timeout: 30_000 });
    // Asserção alterada (E1391 D8, 11/12): o imóvel da oferta escolhe-se em cartões de rádio (nome e preço inteiros); o
    // escolhido lê-se no data-valor do grupo e no rádio marcado.
    await expect(cartao.getByTestId("oferta-imovel")).toHaveAttribute("data-valor", ids.imovel!);
    await expect(cartao.getByTestId(`oferta-imovel-${ids.imovel}`)).toBeChecked();
    await pDono.screenshot({ path: `${SAIDA}/t2372-4-aberto-do-aviso.png`, fullPage: true });
  });

  test("5. o dono oferece, o morador aceita e a conversa fica criada entre os dois", async () => {
    const cartao = cartaoDono(pDono, ids.pedido!);
    await cartao.getByTestId("oferta-enviar").click();
    await expect(cartaoDono(pDono, ids.pedido!)).toHaveCount(0, { timeout: 20_000 });
    await pDono.getByTestId("aba-respondidos").click();
    await expect(cartaoDono(pDono, ids.pedido!).getByTestId("pedido-status-conversa")).toContainText("Oferta enviada");
    await expect.poll(async () => (await adm().from("respostas_pedido").select("status").eq("pedido_id", ids.pedido!).eq("imovel_id", ids.imovel!).maybeSingle()).data?.status).toBe("enviada");

    // O morador aceita para conversa.
    await pMorador.goto("/dashboard/pedidos", { waitUntil: "domcontentloaded" });
    const meu = pMorador.locator(`[data-testid="meu-pedido"][data-pedido="${ids.pedido}"]`);
    await meu.getByRole("button", { name: "Aceitar para conversa" }).click();
    await expect(meu).toContainText("Conversa aberta", { timeout: 20_000 });

    // A conversa: a primeira mensagem do morador para o dono, sobre o imóvel.
    const conversaDe = async () =>
      (await adm().from("messages").select("conversation_id, sender_id, receiver_id, property_id, body").or(`sender_id.eq.${ids.morador},sender_id.eq.${ids.dono}`).order("created_at")).data ?? [];
    await expect.poll(async () => (await conversaDe()).length, { timeout: 20_000 }).toBe(1);
    const [primeira] = await conversaDe();
    expect([primeira.sender_id, primeira.receiver_id, primeira.property_id]).toEqual([ids.morador, ids.dono, ids.imovel]);

    // O dono vê "Conversa aberta", abre a conversa e responde.
    await pDono.goto("/dashboard/pedidos-cidade", { waitUntil: "domcontentloaded" });
    await pDono.getByTestId("aba-respondidos").click();
    const respondido = cartaoDono(pDono, ids.pedido!);
    await expect(respondido.getByTestId("pedido-status-conversa")).toContainText("Conversa aberta");
    await respondido.getByRole("link", { name: "Abrir a conversa" }).click();
    await expect(pDono).toHaveURL(/\/dashboard\/mensagens/, { timeout: 30_000 });
    await pDono.getByRole("button", { name: new RegExp(TITULO) }).first().click();
    await expect(pDono.getByText(String(primeira.body)).last()).toBeVisible();
    await pDono.getByPlaceholder("Escreva uma mensagem...").fill(RESPOSTA_DONO);
    await pDono.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect.poll(async () => (await conversaDe()).length, { timeout: 20_000 }).toBe(2);
    const mensagens = await conversaDe();
    expect(mensagens[1].sender_id).toBe(ids.dono);
    expect(new Set(mensagens.map((m) => m.conversation_id)).size, "as duas mensagens na MESMA conversa").toBe(1);
    await pDono.screenshot({ path: `${SAIDA}/t2372-5-conversa-dono.png`, fullPage: true });

    // O morador lê a resposta na mesma conversa.
    await pMorador.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
    await pMorador.getByRole("button", { name: new RegExp(TITULO) }).first().click();
    await expect(pMorador.getByText(RESPOSTA_DONO).last()).toBeVisible({ timeout: 30_000 });
    await pMorador.screenshot({ path: `${SAIDA}/t2372-5-conversa-morador.png`, fullPage: true });
  });
});
