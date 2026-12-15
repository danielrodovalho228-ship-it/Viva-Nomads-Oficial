import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, fotosReais, novaSenha, novoSufixo } from "../fixtures/laboratorio";

// Portão de #1483 (E217) e #1484 (E190 parte 2) (Pista C, 29/10): roda no lab-crítico deste PR.
/*
  T464 — PROP-6: Início do dono como no mockup painel-proprietario. Só no laboratório (contas novas).
   1. Dono com rascunho incompleto (390 e 1280): "Continue seu anúncio", % pronto, "Continuar de onde parou", próximos
      passos, a capa do rascunho, "Peça na Viva" (um botão cheio) e os três atalhos. Nada do lado morador.
   2. Dono sem anúncio: "Anuncie seu primeiro imóvel" SEM foto (a imagem padrão aprovada ainda não foi definida).
  E218-A (29/10): o guia de ativação do dono mora DENTRO do bloco principal, nos "Próximos passos" (um guia só na tela):
  sem rascunho, os 4 passos do guia (2); com rascunho, os passos do rascunho (1); rascunho PRONTO e não publicado →
  "Publique seu anúncio", que leva a revisar ESSE rascunho, nunca a um anúncio novo (3). Nenhum ChecklistAtivacaoBloco
  do dono à parte.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const comRascunho = { email: `dono.p6a.${sufixo}@lab.vivanomads.test`, nome: "Lúcia Rascunho", role: "owner" as const };
const semNada = { email: `dono.p6b.${sufixo}@lab.vivanomads.test`, nome: "Otto Novo", role: "owner" as const };
const comPronto = { email: `dono.p6c.${sufixo}@lab.vivanomads.test`, nome: "Pia Pronta", role: "owner" as const };
const prontoId: { v?: string } = {};
const ids: string[] = [];
const SAIDA = "tests/laboratorio/saida";

test.describe("T464 — PROP-6: Início do dono", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas novas).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.beforeAll(async () => {
    const a = await criarConta(comRascunho, senha);
    ids.push(a);
    // Rascunho que ainda não publica (sem a velocidade da internet e sem o padrão mínimo).
    const rascunho = await criarImovelPronto(a, `Studio PROP-6 ${sufixo}`, { semInternet: true, semConforto: true });
    // E744 (tabela da Fable #3832): as fotos do rascunho viram arquivos de verdade no Storage, para `inicio-dono-foto`
    // carregar (os endereços de exemplo não carregam no laboratório). A asserção da foto fica igual.
    await fotosReais(rascunho, a);
    ids.push(await criarConta(semNada, senha));
    const c = await criarConta(comPronto, senha);
    ids.push(c);
    // Rascunho que já publica (o padrão do laboratório: internet e padrão mínimo confirmados).
    prontoId.v = await criarImovelPronto(c, `Studio pronto PROP-6 ${sufixo}`);
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const w of [390, 1280] as const) {
    test(`1. a ${w} px: Continue seu anúncio, Peça na Viva e os atalhos`, async ({ browser }) => {
      const page = await entrar(browser, comRascunho.email, senha);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const bloco = page.getByTestId("inicio-dono-principal");
      await expect(bloco).toHaveAttribute("data-tipo", "rascunho", { timeout: 30_000 });
      await expect(bloco.getByRole("heading", { name: "Continue seu anúncio" })).toBeVisible();
      await expect(page.getByTestId("inicio-dono-pct")).toContainText("% pronto");
      await expect(page.getByTestId("inicio-dono-linha")).toContainText("Próximo passo:");
      await expect(page.getByTestId("inicio-dono-botao")).toContainText("Continuar de onde parou");
      await expect(page.getByTestId("inicio-dono-passos").locator("li").first()).toBeVisible();
      await expect(page.getByTestId("inicio-dono-foto")).toBeVisible();
      // Asserção alterada (E1391, 11/12): a porta do proprietário é o mural (D6).
      await expect(page.getByTestId("inicio-dono-pedido")).toHaveText("Ver pedidos de moradia");
      await expect(page.getByTestId("inicio-dono-servico")).toHaveText("Pedir um serviço");
      // Asserção alterada (E1467, cura da ronda de produção, 12/12): o 4.º atalho, Ganhos.
      // Asserção alterada (E1471 F1): os atalhos são o conjunto da fonte única (5), com os Ganhos.
      // Asserção alterada (E1471 F2): 7 (entram o Retorno da mobília e os Impostos PF ou PJ).
      // Asserção alterada (E1471 F4): 8 (entra o Comparar casas).
      // Asserção alterada (E1471 F5): com as 20 ferramentas, o Início mostra 4 atalhos curtos (Ganhos dentro) e o link
      // "Todas as ferramentas".
      await expect(page.getByTestId("inicio-dono-atalhos").locator("li")).toHaveCount(4);
      // Asserção alterada (E1472, ponto 1): os Ganhos das ferramentas abrem na URL própria, dentro de Ferramentas.
      await expect(page.getByTestId("inicio-dono-atalho-ganhos")).toHaveAttribute("href", "/dashboard/ferramentas/ganhos");
      await expect(page.getByText("Para encontrar seu imóvel")).toHaveCount(0);
      // E218-A: com rascunho, os passos são os do rascunho; nenhum guia à parte (um guia só na tela).
      await expect(page.locator('[data-testid="checklist-ativacao"]')).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t464-inicio-rascunho-${w}.png`, fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await page.context().close();
    });
  }

  for (const w of [390, 1280] as const) {
    test(`2. a ${w} px: dono sem anúncio — 'Anuncie seu primeiro imóvel', sem foto, com os 4 passos do guia DENTRO do bloco`, async ({ browser }) => {
      const page = await entrar(browser, semNada.email, senha);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const bloco = page.getByTestId("inicio-dono-principal");
      await expect(bloco).toHaveAttribute("data-tipo", "primeiro_anuncio", { timeout: 30_000 });
      await expect(page.getByTestId("inicio-dono-foto")).toHaveCount(0);
      const passos = bloco.getByTestId("inicio-dono-passos").locator("li");
      await expect(passos).toHaveCount(4);
      // RI2 (asserção alterada): a ordem do assistente — as fotos primeiro.
      for (const [i, t] of ["Fotos do imóvel", "Endereço e dados do imóvel", "Valor mensal", "Publicar"].entries()) await expect(passos.nth(i)).toContainText(t);
      await expect(passos.nth(0)).toContainText("Mínimo de 8, de dia e na horizontal.");
      // RI1: sem rascunho, nada está "Em andamento"; o primeiro passo é "Não iniciado".
      await expect(passos.nth(0)).toContainText("Não iniciado");
      await expect(bloco.getByTestId("inicio-dono-passos")).not.toContainText("Em andamento");
      // Um guia só: nada de checklist do dono à parte.
      await expect(page.locator('[data-testid="checklist-ativacao"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await bloco.screenshot({ path: `${SAIDA}/t464-guia-no-bloco-${w}.png` });
      await page.screenshot({ path: `${SAIDA}/t464-inicio-sem-anuncio-${w}.png`, fullPage: true });
      // Cura da Pista 3 (#4662): sem casa, o Início e "Todas as ferramentas" mostram só as de decidir (como o menu).
      const atalhos = page.getByTestId("inicio-dono-atalhos").locator("li");
      // Pista 4, ronda 7: a Análise da carteira só com casa (tela 11). Desde a F5 o Início tem só os 4 atalhos curtos
      // (Simulador, Ganhos, Agenda, Recibos — ATALHOS_DO_INICIO): sem casa, fica o Simulador. As 3 de decidir da tela 11
      // são conferidas logo abaixo, em "Todas as ferramentas".
      await expect(atalhos).toHaveCount(1);
      await expect(page.getByTestId("inicio-dono-atalho-simulador")).toBeVisible();
      for (const id of ["ganhos", "agenda", "recibos"]) await expect(page.getByTestId(`inicio-dono-atalho-${id}`)).toHaveCount(0);
      await page.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
      const grupos = page.getByTestId("ferramentas-grupo");
      await expect(grupos).toHaveCount(1, { timeout: 30_000 });
      await expect(grupos.first()).toHaveAttribute("data-grupo", "decidir");
      await expect(grupos.first().getByTestId("ferramenta-card")).toHaveCount(3);
      await expect(grupos.first()).toContainText("Veja se vale a pena mobiliar antes de anunciar.");
      // Pista 4, ronda 7 (tela 11): o dia a dia por nascer, com o convite; nada de "Também no seu painel" nem "Para operar".
      await expect(page.getByTestId("ferramentas-sem-casa")).toContainText("Anunciar a minha casa");
      await expect(page.getByTestId("ferramentas-tambem")).toHaveCount(0);
      await expect(page.getByTestId("ferramentas-operar")).toHaveCount(0);
      await expect(page.locator('a[href="/dashboard/ferramentas/ganhos"][data-testid="ferramenta-card"]')).toHaveCount(0);
      // E1471 F4: no lugar dos cartões do dia a dia, o aviso e o convite a anunciar.
      await expect(page.getByTestId("ferramentas-sem-casa")).toBeVisible();
      await page.context().close();
    });
  }

  for (const w of [390, 1280] as const) {
    test(`3. a ${w} px: rascunho PRONTO e não publicado — 'Publique seu anúncio' revisa ESSE rascunho`, async ({ browser }) => {
      const page = await entrar(browser, comPronto.email, senha);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const bloco = page.getByTestId("inicio-dono-principal");
      await expect(bloco.getByRole("heading", { name: "Publique seu anúncio" })).toBeVisible({ timeout: 30_000 });
      const botao = page.getByTestId("inicio-dono-botao");
      await expect(botao).toContainText("Revisar e publicar");
      await expect(botao).toHaveAttribute("href", `/dashboard/imoveis/novo?draft=${prontoId.v}&etapa=revisao`);
      await expect(page.locator('[data-testid="checklist-ativacao"]')).toHaveCount(0);
      await bloco.screenshot({ path: `${SAIDA}/t464-pronto-${w}.png` });
      await page.context().close();
    });
  }
});
