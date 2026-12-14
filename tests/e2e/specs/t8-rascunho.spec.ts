// Portão pós-#1506/#1507 (Pista C, 29/10): E180 (entrada do anúncio novo, cópia local) e E222-B (renovar = aditivo); roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { esperarSemEsqueleto } from "../fixtures/esqueleto";
import { TITULO_PASSO, doTipoAoEndereco, naParteComodidades, noPasso } from "../fixtures/cadastro";
import { ESSENCIAIS_TRABALHO, OPCIONAIS_TRABALHO } from "../../../src/lib/anuncio/sugestoes-cadastro";

/**
 * T-RASC — RASCUNHO: SALVAMENTO E RETOMADA DE VERDADE (@criticos)
 *
 * Regressão do P0 de perda de dados. O editor autossalva no SERVIDOR (não só no
 * localStorage): o rascunho sobrevive a reload, reaparece na Visão geral e pode
 * ser retomado por qualquer caminho — sem zerar a qualificação (selo 6/6).
 *
 * Requer a migration 0043 (properties.draft_data) aplicada no banco de teste.
 */
test.describe("T-RASC — Rascunho salva e retoma @criticos", () => {
  // Em ordem, num worker só: os testes deste arquivo mexem no MESMO estado da
  // conta (modo preferido / rascunhos) e se atrapalhavam com fullyParallel.
  test.describe.configure({ mode: "default" });
  test.use({ storageState: authFile("proprietario") });

  // A qualificação (elegível) é pré-requisito para abrir o editor. Injetamos o
  // resultado na sessionStorage — com selo + etiqueta "trabalhar de casa" — para
  // provar depois que a retomada não zera esse estado.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem(
          "vivanomads-qualification",
          JSON.stringify({ eligible: true, baseBadge: true, tHome: true, tWork: false, score: 5 })
        );
      } catch {
        /* ambiente sem sessionStorage — ignora */
      }
    });
    // Confirma diálogos (excluir rascunho) automaticamente.
    page.on("dialog", (d) => d.accept());
  });

  /** Sem networkidle (o painel mantém conexões abertas): espera um pouco o aviso de rascunho
   * e, se ele aparecer, começa outro; se não aparecer, segue com o editor em branco. */
  async function comecarOutroSeHouver(page: Page) {
    // E104 (#1319): o Passo 1 não tem mais a barra de fotos (nem o campo de arquivo); o editor pronto é o título do passo (ou o aviso de rascunho).
    const comecarOutro = page.getByRole("button", { name: "Começar outro" });
    // E132-A: o cadastro novo abre na Qualificação (antes do Passo 1); "Responder depois" leva ao Passo 1.
    const qualificacao = page.getByTestId("qualificacao");
    await page.getByTestId("passo-titulo").or(comecarOutro).or(qualificacao).first().waitFor({ state: "visible", timeout: 20_000 });
    try {
      await comecarOutro.waitFor({ state: "visible", timeout: 4_000 });
      await comecarOutro.click();
    } catch {
      /* sem rascunho anterior — editor em branco */
    }
    await page.getByTestId("passo-titulo").or(qualificacao).first().waitFor({ state: "visible", timeout: 20_000 });
    if (await qualificacao.isVisible()) await page.getByTestId("qualificacao-depois").click();
  }

  /** Abre o editor em branco, vai ao passo Endereço e preenche o endereço (dispara o autosave). Devolve
   * a marca única usada no bairro, para conferir a restauração depois. */
  async function novoComEndereco(page: Page): Promise<string> {
    const marca = `QA${Date.now().toString().slice(-6)}`;
    await page.goto("/dashboard/imoveis/novo", { waitUntil: "domcontentloaded" });
    // Se um rascunho anterior for detectado, começa outro para partir do zero.
    await comecarOutroSeHouver(page);
    // Assistente em 10 passos: Tipo → Fotos → Endereço → Detalhes → Comodidades → Regras → Descrição → Preço →
    // Disponibilidade → Revisão. O endereço agora é o 3º passo (as Fotos, antes dele, pedem 1 foto).
    await doTipoAoEndereco(page);
    await page.getByTestId("cadastro-rua").fill(`Rua ${marca}`);
    await page.getByTestId("cadastro-numero").fill("100");
    await page.locator('input[list="novo-bairros"]').fill(marca);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 3, regra W-3): o anúncio novo já não nasce em "Uberlândia"; a cidade
    // é digitada (como no desenho aprovado, o campo começa vazio).
    await page.getByTestId("cadastro-cidade").fill("Uberlândia");
    return marca;
  }

  async function esperarSalvo(page: Page) {
    // Debounce de 2s: um "Salvo" antigo (do autosave anterior) ainda pode estar na tela logo depois da última
    // digitação. Passa o debounce, e só então exige "Salvo" sem "Salvando…" — senão sai da página com o servidor sem o endereço.
    await page.waitForTimeout(2_500);
    await expect(page.getByText("Salvando…")).toHaveCount(0, { timeout: 12_000 });
    await expect(page.getByTestId("estado-salvamento")).toHaveText(/^Guardado/, { timeout: 12_000 }); // E1328 (etapa C), mudança declarada: "Salvo às" → "Guardado há N s" (rodapé)
  }

  /** Link que retoma o rascunho de onde parou (o botão principal agora leva ao próximo passo do checklist). */
  // PROP-6 (#1349): no modo dono o Início é o "Continue seu anúncio" (bloco principal do tipo rascunho); retomar é o
  // "Continuar de onde parou", que abre no primeiro passo que falta, com o mesmo ?draft=.
  const blocoRascunho = (page: Page) => page.locator('[data-testid="inicio-dono-principal"][data-tipo="rascunho"]');
  const retomar = (page: Page) => blocoRascunho(page).getByTestId("inicio-dono-botao");
  /** Depois de retomar, vai ao Endereço pelo nome da etapa, com o mesmo ?draft=. */
  async function noEnderecoDoRascunho(page: Page) {
    await expect(page).toHaveURL(/\/dashboard\/imoveis\/novo\?draft=/, { timeout: 20_000 });
    const url = new URL(page.url());
    url.searchParams.set("etapa", "endereco");
    await page.goto(url.pathname + url.search, { waitUntil: "domcontentloaded" });
  }

  test("T-RASC-1 — autosave mostra 'Salvando…' → 'Guardado' e reload mantém", async ({ page }) => {
    const marca = await novoComEndereco(page);
    await esperarSalvo(page);
    // Reload na mesma URL: o rascunho volta (cinto local + servidor).
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator('input[list="novo-bairros"]')).toHaveValue(marca);
  });

  test("T-RASC-2 — rascunho reaparece na Visão geral e retoma no servidor", async ({ page }) => {
    const marca = await novoComEndereco(page);
    await esperarSalvo(page);
    // Sai do editor SEM publicar; a Visão geral deve oferecer retomar.
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(blocoRascunho(page)).toBeVisible({ timeout: 20_000 });
    await retomar(page).click();
    // "Continuar de onde parou" abre no 1º passo que falta, que pode não ser o Endereço (lab-crítico do #1061, 22/10).
    await noEnderecoDoRascunho(page);
    // Restaurou do SERVIDOR (não do localStorage desta aba): bairro de volta.
    await expect(page.locator('input[list="novo-bairros"]')).toHaveValue(marca, { timeout: 15_000 });
  });

  test("T-RASC-6 — 'Continue seu anúncio' traz os próximos passos: ✓ feito / ○ falta, cada item abre o campo certo (ordem de8761b0, item 1)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await novoComEndereco(page);
    await esperarSalvo(page);
    // O "Salvo" pode ser do autosave das fotos, anterior ao endereço (debounce de 2 s):
    // recarrega o Início até o servidor refletir o endereço, em vez de sair cedo.
    // PROP-6 (#1349): o checklist virou "Próximos passos" do bloco "Continue seu anúncio" (até 3: o feito mais recente
    // e os que faltam, cada um "Concluído" ou "Pendente").
    const lista = page.getByTestId("inicio-dono-passos");
    // Até 3 itens: o feito mais recente e os 2 primeiros que faltam (a ordem é a da prontidão).
    const pendente = lista.getByRole("link", { name: /Pendente/ }).first();
    await expect(async () => {
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(pendente).toBeVisible({ timeout: 5_000 });
      await expect(lista.getByRole("link", { name: /Endereço preenchido.*Pendente/ })).toHaveCount(0);
    }).toPass({ timeout: 40_000, intervals: [2_000, 3_000] });
    // Sem rolagem lateral a 390 px.
    const estouro = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(estouro).toBe(false);
    // O quanto falta vem no bloco (% pronto).
    await expect(blocoRascunho(page).getByTestId("inicio-dono-pct")).toBeVisible();
    // Clicar no item que falta abre o editor JÁ na etapa certa: a do próprio link (?draft=…&etapa=…).
    const destino = await pendente.getAttribute("href");
    expect(destino).toMatch(/\/dashboard\/imoveis\/novo\?draft=.*etapa=/);
    await pendente.click();
    await expect(page).toHaveURL(new RegExp(`etapa=${new URL(destino!, "http://x").searchParams.get("etapa")}`), { timeout: 20_000 });
    // Se o editor não montar a tempo (lab-crítico do #1080), reabre a mesma URL em vez de esperar o tempo todo.
    await expect(async () => {
      await expect(page.getByTestId("passo-titulo"))
        .toBeVisible({ timeout: 8_000 })
        .catch(async (e) => {
          await page.goto(page.url(), { waitUntil: "domcontentloaded" });
          throw e;
        });
    }).toPass({ timeout: 40_000 });
  });

  test("T-RASC-3 — 'Novo anúncio' detecta rascunho e 'Começar outro' limpa", async ({ page }) => {
    const marca = await novoComEndereco(page);
    await esperarSalvo(page);
    // Bug 12: o 1º autosave fixa ?draft=<id> na URL (F5 retoma o mesmo rascunho).
    await expect(page).toHaveURL(/\/dashboard\/imoveis\/novo\?draft=/);
    const id = new URL(page.url()).searchParams.get("draft");
    // Abre o editor de novo, em branco: deve detectar o rascunho anterior, sem
    // aplicar a cópia local nem criar outro rascunho por baixo (bug 12).
    await page.goto("/dashboard/imoveis/novo", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Você tem um anúncio em andamento/i)).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(3_000); // passa o debounce do autosave
    // Asserção alterada (E1436 fatia 1, 13/12: sem a Qualificação, o anúncio novo abre no Passo 1 e a URL acompanha o passo, E615).
    await expect(page).toHaveURL(/\/dashboard\/imoveis\/novo(\?etapa=tipo)?$/);
    await expect(page.getByText(/Você tem um anúncio em andamento/i)).toBeVisible();
    // E180: "Novo anúncio" abre na Qualificação, com o aviso dentro dela; "Continuar de onde parei" retoma o rascunho detectado.
    // Asserção alterada (E1436 fatia 1, 13/12: sem a Qualificação, o aviso mora no Passo 1).
    await expect(page.getByTestId("rascunho-aviso")).toBeVisible();
    await page.getByTestId("rascunho-continuar").click();
    await expect(page).toHaveURL(new RegExp(`\\?draft=${id}`));
    await expect(page.locator('input[list="novo-bairros"]')).toHaveValue(marca);
  });

  test("T-RASC-5 — o cadastro abre pela Qualificação (E132-A) e 'Responder depois' leva ao passo 1 (Tipo); no Endereço o CEP vem em foco (prompt 10)", async ({ page }) => {
    await page.goto("/dashboard/imoveis/novo", { waitUntil: "domcontentloaded" });
    await comecarOutroSeHouver(page);
    // Assistente em 10 passos: o 1º passo é o Tipo; o CEP (antes no 1º passo) segue com foco ao chegar no Endereço.
    await noPasso(page, "tipo");
    await expect(page.getByText("Conclua a qualificação primeiro")).toHaveCount(0);
    await doTipoAoEndereco(page);
    await expect(page.getByTestId("cadastro-cep")).toBeFocused();
    await expect(page.getByText("Conclua a qualificação primeiro")).toHaveCount(0);
  });

  test("T-RASC-4 — retomar não perde etapas já visitadas nem os itens de trabalho marcados (bug 13)", async ({ page }) => {
    await novoComEndereco(page);
    const continuar = page.getByTestId("cadastro-continuar");
    const voltar = page.getByTestId("cadastro-voltar");
    // Asserção alterada (E1436 fatia 1, 12/12): na ordem nova o Endereço segue para as Fotos (que não seguram a
    // navegação, E602) e só depois para os Detalhes.
    await continuar.click(); // → Fotos
    await noPasso(page, "fotos");
    await continuar.click(); // → Detalhes
    await noPasso(page, "detalhes");
    await page.getByTestId("cadastro-banheiros").fill("1");
    await page.getByTestId("cadastro-capacidade").fill("2");
    await page.getByTestId("cadastro-area").fill("30");
    // Asserção alterada (E1436 fatia central, 13/12: detalhes e comodidades são uma tela só no Passo 4; não há Continuar entre eles).
    await noPasso(page, "comodidades");
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 5; decisão do Gerente na ORDEM-DUET-2043): a decisão do coordenador
    // (06/12) tirou o bloco "Para trabalhar de casa" das Comodidades — os itens de trabalho vivem nos extras "Trabalho"
    // (5.3) e a etiqueta nasce da qualificação, intocada. Quem muda é a spec: o que a retomada não pode perder passa a
    // ser os itens de trabalho marcados no grupo "Trabalho" (a perna (a) da trava reformulada), com a mesma força.
    await naParteComodidades(page, 3);
    const trabalho = page.getByTestId("v2-extras-trabalho");
    await trabalho.locator(":scope > summary").click();
    await expect(trabalho).toHaveAttribute("open", "");
    for (const { chave } of ESSENCIAIS_TRABALHO) {
      const caixa = page.getByTestId(`v2-extra-${chave}`).getByRole("checkbox");
      await caixa.check();
      await expect(caixa).toBeChecked();
    }
    // T8b (quinta volta da Pista 3, ORDEM-DUET-2046): só os 4 essenciais deixavam passar quem perde tudo e liga só os 4,
    // e quem liga todos os itens de trabalho. Por isso marca também o PRIMEIRO opcional e deixa o SEGUNDO livre.
    const [opcionalMarcado, opcionalLivre] = OPCIONAIS_TRABALHO;
    const caixaOpcional = page.getByTestId(`v2-extra-${opcionalMarcado.chave}`).getByRole("checkbox");
    await caixaOpcional.check();
    await expect(caixaOpcional).toBeChecked();
    await expect(page.getByTestId(`v2-extra-${opcionalLivre.chave}`).getByRole("checkbox")).not.toBeChecked();
    await naParteComodidades(page, 1);
    // Volta ao Endereço ("Voltar para o passo anterior", 2×) e deixa salvar: o rascunho fica no Endereço.
    // Asserção alterada (E1436 fatia 1, 12/12): a parte 1 do Passo 4 são os Detalhes; antes dele vêm as Fotos.
    await noPasso(page, "detalhes");
    await voltar.click();
    await noPasso(page, "fotos");
    await voltar.click();
    await noPasso(page, "endereco");
    await esperarSalvo(page);
    await page.waitForTimeout(2_500);
    await esperarSalvo(page);
    // Retoma pela Visão geral: abre no Endereço, e os passos seguintes já visitados seguem com o que foi preenchido.
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await retomar(page).click();
    await noEnderecoDoRascunho(page);
    await expect(page.getByTestId("cadastro-rua")).toBeVisible({ timeout: 20_000 });
    // Os 10 passos não têm mais a barra de etapas clicável (nem o "nunca visitado" desabilitado): o caminho para frente
    // é o "Continuar", que valida — e passa porque o rascunho trouxe os Detalhes de volta.
    // Logo depois de retomar, o autosave redesenha a tela; tenta em janelas curtas até a etapa abrir (só clica de novo
    // se ainda estiver no Endereço, para não pular os Detalhes).
    const titulo = page.getByTestId("passo-titulo");
    await expect(async () => {
      if ((await titulo.innerText()).includes(TITULO_PASSO.endereco)) await continuar.click({ timeout: 3_000 });
      // Asserção alterada (E1436 fatia 1, 12/12): entre o Endereço e os Detalhes ficam as Fotos.
      if ((await titulo.innerText()).includes(TITULO_PASSO.fotos)) await continuar.click({ timeout: 3_000 });
      await noPasso(page, "detalhes", 3_000);
    }).toPass({ timeout: 30_000 });
    await expect(page.getByTestId("cadastro-area")).toHaveValue("30");
    // Asserção alterada (E1436 fatia central, 13/12: detalhes e comodidades são uma tela só no Passo 4; não há Continuar entre eles).
    await noPasso(page, "comodidades");
    // Os itens de trabalho marcados antes de sair voltam marcados nos extras "Trabalho" (vieram do rascunho).
    await naParteComodidades(page, 3);
    const trabalhoRetomado = page.getByTestId("v2-extras-trabalho");
    await trabalhoRetomado.locator(":scope > summary").click();
    await expect(trabalhoRetomado).toHaveAttribute("open", "");
    for (const { chave } of ESSENCIAIS_TRABALHO) await expect(page.getByTestId(`v2-extra-${chave}`).getByRole("checkbox"), chave).toBeChecked({ timeout: 20_000 });
    // T8b: o primeiro opcional volta marcado e o segundo, desmarcado (nem perdido, nem ligado sozinho).
    await expect(page.getByTestId(`v2-extra-${opcionalMarcado.chave}`).getByRole("checkbox"), opcionalMarcado.chave).toBeChecked();
    await expect(page.getByTestId(`v2-extra-${opcionalLivre.chave}`).getByRole("checkbox"), opcionalLivre.chave).not.toBeChecked();
  });

  test.afterAll(async ({ browser }, testInfo) => {
    // ORDEM-DUET-2007: a limpeza tem orçamento próprio — na base de teste cada exclusão leva segundos e os 45 s por omissão
    // acabavam a meio da lista (o gancho rebentava e o T-RASC caía, nas duas tentativas).
    testInfo.setTimeout(180_000);
    // Limpeza: remove os rascunhos de teste criados (evita órfãos acumulando).
    const context = await browser.newContext({ storageState: authFile("proprietario") });
    const page = await context.newPage();
    page.on("dialog", (d) => d.accept());
    await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    // A1 (ORDEM-DUET-669): a limpeza só decide "não há mais rascunhos" depois de a lista real estar na tela. Lida ainda no
    // esqueleto, o ciclo saía à 1.ª volta e os rascunhos ficavam por apagar (verde que deixava o terreno sujo).
    await esperarSemEsqueleto(page, "Meus imóveis (limpeza)");
    // Asserção alterada (E1421, ordem 2397): o título é o nome da aba ("Anúncios").
    // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): a lista chama-se "Meus imóveis", como no mockup.
    await expect(page.getByRole("heading", { level: 1, name: "Meus imóveis", exact: true }), "a lista dos imóveis abriu").toBeVisible({ timeout: 30_000 });
    for (let i = 0; i < 20; i++) {
      // ORDEM-DUET-2007: só um botão ATIVO — o do rascunho que ainda está a ser apagado fica desativado (excluindo === p.id),
      // e pegar o primeiro da lista fazia o clique esperar por ele até o gancho rebentar.
      const botao = page.locator('[data-testid="excluir-rascunho"]:not([disabled])').first();
      if (!(await botao.isVisible().catch(() => false))) break;
      const id = await botao.getAttribute("data-excluir-id");
      await botao.click();
      // Confirmação na página (adendo ao prompt 28): o 2º clique exclui.
      await page.getByTestId("excluir-rascunho-confirmar").first().click();
      // Espera o cartão DESTE rascunho sair da lista antes do próximo (a espera fixa de 600 ms não esperava nada).
      await expect(page.locator(`[data-excluir-id="${id}"]`)).toHaveCount(0, { timeout: 20_000 });
    }
    await context.close();
  });
});
