import { test, expect, type Page } from "@playwright/test";
import { abrirMaisDetalhes, irAoPassoDoPedido } from "../fixtures/pedido";

/*
  Rodada da vigia 24/10 (Pista C): confirmação no lab-crítico do L-57 corrigido no #1284 (campo "Outro local" com 48 px).
  T188 — /pedidos/novo no layout do prompt 12, a 390 e 1280 px, sem login.
  1280: imagem à esquerda (~45%) e formulário à direita começando até 120 px abaixo do header, sem cartão
        centralizado (sem sombra nem borda em volta do formulário); campos todos com 48 px.
  390:  faixa de 200 px com o título; sem rolagem lateral; cidade com autocomplete grava cidade + UF; contador de
        pessoas −/+; R$ com máscara de milhar; contador "0/500" da apresentação; publicar sem login leva ao login
        por código voltando para o pedido; texto legal no rodapé com "Como a Viva funciona".
  Asserções alteradas (E1418 F1, mockup pedido-moradia aprovado a 12/12/2026): o formulário passou a ter passos — o
  começo ("Pedir uma moradia"), 1 Onde e quando, 2 Quanto e quem vai (o resto em "Mais detalhes"), 3 Os motivos (até 3,
  em botões), 4 Rever e publicar. Cada asserção de antes vale no passo onde o campo agora está, com a mesma força.
*/
const SAIDA = "tests/laboratorio/saida";

test.use({ storageState: { cookies: [], origins: [] } });

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

// Asserção alterada (E1418 conformidade, mockup pedido-moradia telas 2 e 3, 17/12): os campos de cidade, datas e
// orçamento são cartões com o rótulo dentro; mede-se o cartão (pelo menos 48 px), e os outros campos continuam com 48.
async function alturasDosCampos(page: Page): Promise<number[]> {
  return page
    .locator("form input:not([type=hidden]), form select, form button[aria-pressed], form [data-testid=pedido-pessoas]")
    .evaluateAll((els) =>
      els
        .filter((e) => (e as HTMLElement).offsetParent !== null && !e.closest("[data-cartao-campo]"))
        .map((e) => Math.round(e.getBoundingClientRect().height)),
    );
}

async function cartoesComPeloMenos48(page: Page) {
  const alturas = await page
    .locator("form [data-cartao-campo]")
    .evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(alturas.length).toBeGreaterThan(0);
  for (const a of alturas) expect(a, `cartões ${alturas.join(",")}`).toBeGreaterThanOrEqual(48);
}

// Asserções alteradas (E1418 conformidade, mockup pedido-moradia telas 1 a 5, 17/12): sem herói — a faixa e a imagem
// lateral saem; o formulário fica numa coluna só, centrada, a começar perto do header.
test("1280px — sem herói, formulário no topo numa coluna, sem cartão centralizado", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pedidos/novo", { waitUntil: "networkidle" });
  const titulo = page.getByRole("heading", { name: "Pedir uma moradia" });
  await expect(titulo).toBeVisible();
  await expect(page.getByText("Diga o que procura. Os proprietários com casas que combinam recebem o seu pedido.")).toBeVisible();

  const header = (await page.locator("header:visible").first().boundingBox())!;
  const t = (await titulo.boundingBox())!;
  expect(t.y - (header.y + header.height), "formulário longe do header").toBeLessThanOrEqual(120);

  await expect(page.getByTestId("pedido-lateral")).toHaveCount(0);
  const f = (await page.getByTestId("pedido-formulario").boundingBox())!;
  expect(f.width).toBeLessThanOrEqual(600);
  // Asserção alterada (E1418 conformidade, peça 2, mockup …-desktop.html d1, 17/12): ao lado do formulário, o cartão
  // «É isto que os proprietários veem»; o par (formulário + cartão) é que fica centrado.
  const lado = (await page.getByTestId("pedido-o-que-veem").boundingBox())!;
  expect(lado.x, "o cartão à direita do formulário").toBeGreaterThan(f.x + f.width);
  expect(Math.abs((f.x + lado.x + lado.width) / 2 - 640), "par centrado").toBeLessThanOrEqual(24);
  await expect(page.getByTestId("pedido-passos-comeco").getByRole("listitem")).toHaveCount(3);

  // Sem cartão flutuante: nada de sombra/borda em volta do formulário.
  const caixa = await page.getByTestId("pedido-formulario").evaluate((el) => {
    const s = getComputedStyle(el);
    return { sombra: s.boxShadow, borda: s.borderTopWidth };
  });
  expect(caixa.sombra).toBe("none");
  expect(caixa.borda).toBe("0px");

  // Os grupos de cada passo, nessa ordem; todos os campos com 48 px.
  await irAoPassoDoPedido(page, 1);
  expect((await page.locator("form legend").allInnerTexts()).map((g) => g.trim().toUpperCase())).toEqual(["ONDE E QUANDO"]);
  await cartoesComPeloMenos48(page);
  await page.getByTestId("pedido-cidade").fill("uberl");
  await page.getByRole("listbox", { name: "Cidades" }).getByRole("option", { name: "Uberlândia – MG" }).click();
  await page.getByTestId("pedido-data").fill("2027-03-01");
  await irAoPassoDoPedido(page, 2);
  expect((await page.locator("form legend").allInnerTexts()).map((g) => g.trim().toUpperCase())).toEqual(["QUANTO", "QUEM VAI MORAR"]);
  await abrirMaisDetalhes(page);
  const alturas2 = await alturasDosCampos(page);
  expect(alturas2.length).toBeGreaterThanOrEqual(7);
  expect(new Set(alturas2), `alturas ${alturas2.join(",")}`).toEqual(new Set([48]));
  await page.getByTestId("pedido-orcamento").fill("3500");
  await irAoPassoDoPedido(page, 3);
  const alturas3 = await alturasDosCampos(page);
  expect(new Set(alturas3), `alturas ${alturas3.join(",")}`).toEqual(new Set([48]));
  await irAoPassoDoPedido(page, 4);
  await expect(page.getByTestId("pedido-o-que-veem")).toContainText("Uberlândia · MG");
  await expect(page.getByTestId("pedido-o-que-veem")).toContainText("R$ 3.500 por mês");
  await expect(page.getByTestId("pedido-o-que-veem")).toContainText("Sem telefone, sem e-mail.");
  const botao = (await page.getByTestId("pedido-publicar").boundingBox())!;
  expect(Math.round(botao.height)).toBe(52);
  await semRolagemLateral(page);
  await page.screenshot({ path: `${SAIDA}/t188-pedido-novo-1280.png`, fullPage: false });
});

test("1920px — print da tela larga: sem herói, formulário no topo, sem vão", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/pedidos/novo", { waitUntil: "networkidle" });
  const header = (await page.locator("header:visible").first().boundingBox())!;
  const t = (await page.getByRole("heading", { name: "Pedir uma moradia" }).boundingBox())!;
  expect(t.y - (header.y + header.height)).toBeLessThanOrEqual(120);
  await expect(page.getByTestId("pedido-lateral")).toHaveCount(0);
  await semRolagemLateral(page);
  await page.screenshot({ path: `${SAIDA}/t188-pedido-novo-1920.png`, fullPage: false });
});

test("390px — sem faixa, autocomplete de cidade, pessoas, R$, contador e login por código", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pedidos/novo", { waitUntil: "networkidle" });
  await expect(page.getByTestId("pedido-lateral")).toHaveCount(0);
  await expect(page.getByTestId("pedido-voltar-comeco")).toBeVisible();
  await expect(page.getByTestId("pedido-o-que-veem")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Pedir uma moradia" })).toBeInViewport();
  await semRolagemLateral(page);
  await page.screenshot({ path: `${SAIDA}/t188-pedido-novo-390.png`, fullPage: true });
  await irAoPassoDoPedido(page, 1);

  // Cidade: digitar sem acento, escolher na lista → grava "Cidade – UF".
  const cidade = page.getByTestId("pedido-cidade");
  await cidade.fill("uberl");
  const lista = page.getByRole("listbox", { name: "Cidades" });
  await expect(lista.getByRole("option").first()).toHaveText(/Uberlândia\s*– MG/);
  await page.screenshot({ path: `${SAIDA}/t188-cidade-autocomplete-390.png`, fullPage: false });
  await lista.getByRole("option", { name: "Uberlândia – MG" }).click();
  await expect(cidade).toHaveValue("Uberlândia – MG");
  await expect(cidade).toHaveAttribute("data-cidade-escolhida", "1");
  await expect(lista).toHaveCount(0);

  await expect(page.getByTestId("pedido-data")).toHaveAttribute("placeholder", "dd/mm/aaaa");
  await page.getByTestId("pedido-data").fill("2027-03-01");
  await expect(page.getByTestId("pedido-data")).toHaveValue("01/03/2027");
  await cartoesComPeloMenos48(page);
  await irAoPassoDoPedido(page, 2);

  // Pessoas: −/+ (mínimo 1).
  const pessoas = page.getByRole("spinbutton", { name: "Quantas pessoas vão morar" });
  await expect(pessoas).toHaveValue("1");
  await expect(page.getByRole("button", { name: "Menos uma pessoa" })).toBeDisabled();
  await page.getByRole("button", { name: "Mais uma pessoa" }).click();
  await page.getByRole("button", { name: "Mais uma pessoa" }).click();
  await expect(pessoas).toHaveValue("3");
  await page.getByRole("button", { name: "Menos uma pessoa" }).click();
  await expect(pessoas).toHaveValue("2");
  await page.getByTestId("pedido-pet").click();
  await expect(page.getByTestId("pedido-pet")).toHaveAttribute("aria-pressed", "true");

  // R$ com máscara de milhar.
  const orcamento = page.getByTestId("pedido-orcamento");
  await orcamento.fill("3500");
  await expect(orcamento).toHaveValue("3.500");
  await expect(page.getByText("É o total do mês: aluguel, condomínio e contas fixas. Os proprietários só veem o total.")).toBeVisible();

  // Apresentação com contador (em "Mais detalhes").
  await abrirMaisDetalhes(page);
  await expect(page.getByTestId("pedido-apresentacao-contador")).toHaveText("0/500");
  await page.getByPlaceholder(/Conte um pouco do seu perfil/i).fill("Analista em projeto de seis meses.");
  await expect(page.getByTestId("pedido-apresentacao-contador")).toHaveText("34/500");
  const alturas = await alturasDosCampos(page);
  expect(new Set(alturas), `alturas ${alturas.join(",")}`).toEqual(new Set([48]));

  // Motivos: botões, nenhum escolhido de início; a partilha vem desligada.
  await irAoPassoDoPedido(page, 3);
  await expect(page.getByTestId("pedido-motivos").locator('button[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByTestId("pedido-partilhar")).toHaveAttribute("aria-checked", "false");
  await irAoPassoDoPedido(page, 4);

  // Rodapé: aviso numa linha só sob o botão + texto legal com "Como a Viva funciona".
  const aviso = page.getByTestId("aviso-antigolpe");
  await expect(aviso).toContainText("Ao publicar, você entra com um código enviado por e-mail.");
  await expect(aviso).toContainText("A Viva nunca pede PIX ou pagamento fora do contrato — Dicas de segurança.");
  await expect(aviso.getByRole("link", { name: "Dicas de segurança" })).toHaveAttribute("href", "/seguranca");
  const legal = page.getByTestId("pedido-rodape-legal");
  await expect(legal).toContainText("A Viva Nomads conecta e documenta; não é locadora, fiadora nem intermediária de pagamento.");
  await expect(legal.getByRole("link", { name: "Como a Viva funciona" })).toHaveAttribute("href", "/como-funciona");
  await semRolagemLateral(page);
  await page.getByTestId("pedido-publicar").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SAIDA}/t188-rodape-390.png`, fullPage: false });

  // Publicar sem login → entrada única com o porquê (Prompt 49), voltando para o pedido com o que foi preenchido.
  await page.getByTestId("pedido-publicar").click();
  await page.waitForURL(/\/auth\?motivo=pedido&redirect=/, { timeout: 15_000 });
  await expect(page.getByTestId("entrada-motivo")).toHaveText("Para enviar seu pedido, entre com seu e-mail.");
  const destino = new URL(page.url()).searchParams.get("redirect")!;
  expect(destino).toMatch(/^\/pedidos\/novo\?/);
  const volta = new URLSearchParams(destino.split("?")[1]);
  expect(volta.get("cidade")).toBe("Uberlândia");
  expect(volta.get("uf")).toBe("MG");
  expect(volta.get("orcamento")).toBe("3500");
  expect(volta.get("adultos")).toBe("2");
  await expect(page.getByTestId("login-por-codigo")).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `${SAIDA}/t188-login-codigo-390.png`, fullPage: false });

  // Voltando pelo link do redirect, cidade e valor vêm preenchidos.
  await page.goto(destino, { waitUntil: "networkidle" });
  await irAoPassoDoPedido(page, 1);
  await expect(page.getByTestId("pedido-cidade")).toHaveValue("Uberlândia – MG");
  await irAoPassoDoPedido(page, 2);
  await expect(page.getByTestId("pedido-orcamento")).toHaveValue("3.500");
});

test("390px — cidade digitada sem escolher na lista não publica", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pedidos/novo", { waitUntil: "networkidle" });
  await irAoPassoDoPedido(page, 1);
  await page.getByTestId("pedido-cidade").fill("Bom Jesus");
  await page.getByTestId("pedido-cidade").blur();
  await page.getByTestId("pedido-data").fill("2027-03-01");
  // Bom Jesus existe em vários estados: sem escolher na lista, o passo não avança (nunca se adivinha o estado).
  await page.getByTestId("pedido-continuar").click();
  await expect(page.getByTestId("pedido-erro")).toHaveText(/Escolha a cidade na lista de sugestões/);
  await expect(page.getByTestId("pedido-formulario")).toHaveAttribute("data-passo", "1");
  await expect(page).toHaveURL(/\/pedidos\/novo/);
});
