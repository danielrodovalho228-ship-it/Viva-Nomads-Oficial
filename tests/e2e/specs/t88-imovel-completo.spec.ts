import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/** Build sem base de mapa (sem chave): o quadro mostra o aviso do E419 e "Ampliar mapa" não aparece. */
async function semBaseDeMapa(page: Page) {
  // Asserção alterada (E1454 fatia 1, 12/12): sem base de mapa, a página mostra o mapa da ZONA (desenho do mockup) no lugar
  // do quadro do E419; o "Ampliar mapa" continua só com o mapa real.
  const zona = page.getByTestId("mapa-zona");
  const quadro = page.getByTestId("mapa-imovel").first();
  await zona.or(quadro).first().waitFor({ state: "attached", timeout: 30_000 }).catch(() => {});
  if (await zona.count()) return true;
  return (await quadro.getAttribute("data-mapa-base").catch(() => null)) === "sem-chave";
}

/**
 * T88 — ordem d943f893: página do imóvel COMPLETA (computador e celular).
 *  Galeria · abas âncora presas (Visão geral, Comodidades, Disponibilidade, Avaliações,
 *  Proprietário, Localização) · sinais de confiança só com dado real · comodidades ·
 *  calendário · avaliações (estado vazio honesto) · proprietário · mapa aproximado em tela
 *  cheia · barra fixa de preço/contato com status de disponibilidade (celular).
 *
 * ORDEM-DUET-2038 (E1322, "nada nasce decidido"): sem data declarada pelo dono o anúncio já não afirma disponibilidade
 * nenhuma. O anúncio de teste declara a data como o dono faz no Passo 9 ("Já está livre" grava a data do dia), e as
 * asserções de "Disponível …" continuam com a mesma força. Um segundo anúncio SEM data prova a regra nova: nem o sinal
 * de confiança nem a barra fixa dizem "Disponível".
 */
const senha = novaSenha();
const dono = { email: `dono.completo.${novoSufixo()}@lab.vivanomads.test`, nome: "Clara Completa", role: "owner" as const };
const ids: { dono?: string; imovel?: string; semData?: string } = {};
/** A data de hoje em Brasília (AAAA-MM-DD), a mesma que o "Já está livre" grava. */
const hojeBrasilia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function conferirSecoes(page: Page) {
  const nav = page.getByTestId("nav-secoes");
  await expect(nav).toBeVisible();
  // No celular as abas rolam na horizontal: cada uma existe, mesmo fora da faixa visível.
  for (const r of ["Visão geral", "Comodidades", "Disponibilidade", "Avaliações", "Proprietário", "Localização"])
    await expect(nav.getByRole("link", { name: new RegExp(`^${r}`) })).toHaveCount(1);
  for (const id of ["visao-geral", "comodidades", "disponibilidade", "avaliacoes", "proprietario", "localizacao"])
    await expect(page.locator(`#${id}`)).toHaveCount(1);
}

test.describe("T88 — Página do imóvel completa", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, "Apartamento completo de teste", { ativo: true, preco: 3100 });
    // E1322: a data declarada pelo dono (Passo 9, "Já está livre"); sem ela, o anúncio não diz "Disponível".
    const { error } = await adm().from("properties").update({ available_from: hojeBrasilia() }).eq("id", ids.imovel);
    if (error) throw error;
    ids.semData = await criarImovelPronto(ids.dono, "Apartamento sem data de teste", { ativo: true, preco: 3100 });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("computador: abas presas ao rolar, aba ativa acompanha, sinais de confiança e mapa em tela cheia", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "networkidle" });
    await conferirSecoes(page);

    const sinais = page.getByTestId("sinais-confianca");
    // MUDANÇA DECLARADA (Superfície 4, H16 + L-382 — decisão do Gerente de 07/12): a data mora no cartão do preço, com o
    // rótulo dos cartões da busca; o topo já não a repete.
    await expect(sinais).not.toContainText(/Disponível|Livre/);
    await expect(page.locator("#cartao-preco").getByTestId("preco-livre")).toHaveText(/Livre (agora|a partir de \d{2}\/\d{2})/);
    await expect(sinais).toContainText(/Código VN-[A-Z0-9]{1,6}/);

    // Clicar numa aba leva à seção; a aba fica marcada e presa sob o cabeçalho.
    const nav = page.getByTestId("nav-secoes");
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await expect(nav.getByRole("link", { name: /^Avaliações/ })).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("avaliacoes-vazio")).toBeInViewport();
    const caixaNav = (await nav.boundingBox())!;
    expect(Math.round(caixaNav.y), "abas presas logo abaixo do cabeçalho").toBeLessThanOrEqual(80);
    await page.screenshot({ path: "tests/laboratorio/saida/t88-avaliacoes-1440.png" });

    // Cartão de preço lateral não fica por baixo das abas. Medido enquanto a coluna
    // ainda está na tela: ao rolar para além da grade (Localização), o cartão sai junto
    // com ela e y negativo é esperado, não é defeito.
    const cartao = (await page.locator("#cartao-preco").boundingBox())!;
    // Folga de 4 px: perto do fim da grade o cartão sobe junto com a coluna (sticky), e o vídeo/níveis
    // mudaram a altura da página em ~2 px; o defeito que importa é o cartão ENTRAR por baixo das abas.
    // E528 (06/11, já na main): o cartão só fica PRESO quando cabe na janela; mais alto que ela, rola com a página (posição
    // "relative") e sai da tela junto com o conteúdo — aí y negativo é o esperado. Este passo media sempre e falhava na main
    // (esperado >= 115, recebido -2869) com o cartão alto do anúncio de teste. A regra do E528 é guardada pelo t843; aqui a
    // medida vale quando o cartão está preso, que é quando ele poderia entrar por baixo das abas.
    const preso = await page.locator("#cartao-preco").evaluate((c) => getComputedStyle(c).position === "sticky");
    if (preso) expect(cartao.y).toBeGreaterThanOrEqual(caixaNav.y + caixaNav.height - 4);

    // Rolar até a localização muda a aba ativa sozinho.
    await page.locator("#localizacao").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await expect(nav.getByRole("link", { name: "Localização" })).toHaveAttribute("aria-current", "true");

    // Mapa aproximado em tela cheia; Esc fecha. Sem base de mapa (build sem chave), não há "Ampliar mapa" (varredura 01/11).
    if (!(await semBaseDeMapa(page))) {
      await page.getByTestId("ampliar-mapa").click();
      const mapa = page.getByTestId("mapa-tela-cheia");
      await expect(mapa).toBeVisible();
      // Asserção alterada (A21, 16/12): a frase fechada pelo coordenador (contrato assinado; visita presencial confirmada).
      await expect(mapa).toContainText("O endereço exato só aparece depois que o contrato é assinado pelas duas partes.");
      await page.screenshot({ path: "tests/laboratorio/saida/t88-mapa-1440.png" });
      await page.keyboard.press("Escape");
      await expect(mapa).toHaveCount(0);
    }

    expect(await semRolagem(page)).toBeLessThanOrEqual(1);
  });

  // E1402 (Pista 3, 11/12): depois do toque na aba, a conferência do E781 voltava a rolar até a seção 4 vezes, de 350 em
  // 350 ms, e puxava de volta quem rolava logo a seguir. A página não luta com a rolagem de quem a usa.
  test("E1402: clica em Avaliações e rola logo a seguir — a página fica onde a pessoa a pôs", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "networkidle" });
    const nav = page.getByTestId("nav-secoes");
    const y = () => page.evaluate(() => Math.round(window.scrollY));
    // A rolagem da aba é suave (html scroll-smooth): espera o deslize acabar antes de medir onde a aba deixou a página.
    const assentou = () =>
      expect.poll(() => page.evaluate(async () => { const a = scrollY; await new Promise((r) => setTimeout(r, 120)); return Math.abs(scrollY - a); }), { timeout: 5_000 }).toBe(0);

    // a) Com a roda do rato, logo depois do toque.
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await expect(page.getByTestId("avaliacoes-vazio")).toBeInViewport();
    await assentou();
    const naSecao = await y();
    // Para cima (Avaliações fica perto do fim da página: para baixo pode não haver por onde rolar).
    await page.mouse.move(16, 450); // na margem: longe do mapa e de caixas que rolam por dentro
    await page.mouse.wheel(0, -900);
    await expect.poll(y, { timeout: 1_000 }).toBeLessThan(naSecao - 200); // a roda também desliza: espera-a sair do lugar
    await assentou(); // ainda dentro da janela das conferências (4 × 350 ms depois do toque)
    const ondeParou = await y();
    expect(ondeParou, "a roda rolou a página").toBeLessThan(naSecao - 200);
    await page.waitForTimeout(1_800); // mais que as 4 conferências (4 × 350 ms)
    expect(Math.abs((await y()) - ondeParou), "a página não puxa de volta para Avaliações").toBeLessThanOrEqual(2);

    // b) Rolando por código logo depois do toque (como o passo do teste do computador, sem a pausa da captura): depois
    //    do deslize da aba e antes de acabarem as conferências, a página vai para o topo do anúncio e fica lá.
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await expect(nav.getByRole("link", { name: /^Avaliações/ })).toHaveAttribute("aria-current", "true");
    await assentou();
    await page.locator("#visao-geral").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const noTopo = await y();
    await page.waitForTimeout(1_800);
    expect(Math.abs((await y()) - noTopo), "continua na Visão geral").toBeLessThanOrEqual(2);
    await expect(nav.getByRole("link", { name: /^Visão geral/ })).toHaveAttribute("aria-current", "true");

    // d) Pista 3 (mordida do #4545, 11/12): nenhuma rolagem que não seja a da própria aba é anulada, venha de onde vier
    //    (código, arrasto da barra, botão do meio). Toca em Avaliações e, logo a seguir — sem esperar o fim do deslize —,
    //    rola por código até a Localização: a página fica na Localização.
    await page.locator("#visao-geral").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await assentou();
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await page.locator("#localizacao").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const naLocalizacao = await y();
    await page.waitForTimeout(1_800);
    expect(Math.abs((await y()) - naLocalizacao), "continua na Localização").toBeLessThanOrEqual(2);
    await expect(nav.getByRole("link", { name: "Localização" })).toHaveAttribute("aria-current", "true");

    // e) O mesmo, rolando para um ponto NO CAMINHO entre onde a página estava e Avaliações (Comodidades): também fica.
    await page.locator("#visao-geral").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await assentou();
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await page.locator("#comodidades").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const nasComodidades = await y();
    await page.waitForTimeout(1_800);
    expect(Math.abs((await y()) - nasComodidades), "continua nas Comodidades").toBeLessThanOrEqual(2);
    await expect(nav.getByRole("link", { name: /^Comodidades/ })).toHaveAttribute("aria-current", "true");

    // c) O que o E781 garante continua: tocar na aba, sem rolar, leva e deixa a seção logo abaixo das abas presas.
    await nav.getByRole("link", { name: /^Avaliações/ }).click();
    await page.waitForTimeout(1_800);
    const topo = await page.locator("#avaliacoes").evaluate((el) => Math.round(el.getBoundingClientRect().top));
    const base = await nav.evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    expect(Math.abs(topo - (base + 8)), "seção logo abaixo das abas").toBeLessThanOrEqual(3);
    await expect(nav.getByRole("link", { name: /^Avaliações/ })).toHaveAttribute("aria-current", "true");
  });

  for (const largura of [360, 390]) {
    test(`${largura} px: abas roláveis, todas as seções e barra fixa com status`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 844 });
      await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "networkidle" });
      await conferirSecoes(page);
      const barra = page.getByTestId("barra-fixa-imovel");
      await expect(barra).toBeVisible();
      // MUDANÇA DECLARADA (Superfície 4, H16 — decisão do Gerente de 07/12): a barra fica só com o preço e o botão; a data
      // mora no cartão do preço ("Livre …").
      await expect(barra.getByTestId("barra-status")).toHaveCount(0);
      await expect(barra).not.toContainText(/Disponível|Livre/);
      await expect(page.locator("#cartao-preco").getByTestId("preco-livre")).toHaveText(/Livre (agora|a partir de \d{2}\/\d{2})/);
      await expect(barra).toContainText(/R\$\s?3\.100/);

      await page.getByTestId("nav-secoes").getByRole("link", { name: "Localização" }).click();
      await expect(page.getByTestId("nav-secoes").getByRole("link", { name: "Localização" })).toHaveAttribute("aria-current", "true");
      await expect(page.getByTestId("nav-secoes").getByRole("link", { name: "Localização" })).toBeInViewport();
      if (!(await semBaseDeMapa(page))) {
        await page.getByTestId("ampliar-mapa").click();
        await expect(page.getByTestId("mapa-tela-cheia")).toBeVisible();
        await page.getByRole("button", { name: "Fechar mapa" }).click();
        await expect(page.getByTestId("mapa-tela-cheia")).toHaveCount(0);
      }
      expect(await semRolagem(page)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `tests/laboratorio/saida/t88-imovel-${largura}.png`, fullPage: false });
    });
  }

  test("E1322: sem data declarada, nem o sinal de confiança nem a barra fixa dizem 'Disponível'", async ({ page }) => {
    const { data, error } = await adm().from("properties").select("available_from").eq("id", ids.semData!).single();
    if (error) throw error;
    expect(data.available_from, "o anúncio de controle nasce sem data").toBeNull();
    for (const largura of [1440, 390]) {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto(`/imoveis/${ids.semData}`, { waitUntil: "networkidle" });
      const sinais = page.getByTestId("sinais-confianca");
      await expect(sinais).toContainText(/Código VN-[A-Z0-9]{1,6}/);
      await expect(sinais).not.toContainText(/Disponível/);
      if (largura === 390) {
        const barra = page.getByTestId("barra-fixa-imovel");
        await expect(barra).toBeVisible();
        await expect(barra.getByTestId("barra-status")).toHaveCount(0);
        await expect(barra).not.toContainText(/Disponível/);
      }
    }
  });

  test("anúncio de exemplo: avaliações ilustrativas marcadas (prompt 9) e barra em demonstração", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
    await expect(page.getByTestId("nav-secoes")).toBeVisible();
    // Exemplo: avaliações ILUSTRATIVAS, sempre com o selo; nunca o estado vazio nem avaliação "real".
    await expect(page.getByTestId("avaliacoes-exemplo")).toHaveCount(1);
    // E926: o selo diz "Anúncio de exemplo", o mesmo termo do cartão (antes: "Exemplo ilustrativo").
    await expect(page.getByTestId("avaliacoes-exemplo").getByTestId("selo-exemplo")).toHaveText("Anúncio de exemplo");
    // O exemplo mostra a barra em demonstração (ordem 4f8023d1); nada é enviado.
    await expect(page.getByTestId("barra-fixa-imovel")).toHaveCount(1);
    await expect(page.getByTestId("barra-demo")).toBeVisible();
  });
});
