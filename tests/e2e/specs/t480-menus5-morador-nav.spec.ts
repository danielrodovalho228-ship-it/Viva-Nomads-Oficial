import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo, tornarContratoVigente } from "../fixtures/laboratorio";
import { abrirMenu, barraDeBaixo, barraDoPapel, faixa, esperarInicioDoPapel, painelDoMenu, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  T480 — MENUS-5 + MORADOR-NAV + E167 (prioridade do Daniel, 25/10): nenhum menu com mais de 5 destinos; as abas do
  topo (computador) e a barra de baixo (celular) saem da MESMA lista por papel; a Conta abre no avatar; a área do
  morador não mostra blocos nem menus do proprietário (E167).
  Vizinha do E1072 (#4084, ORDEM-DUET-1095): corre também no portão do #4084, porque o registro do pagamento do bloco
  passou a conferir o teto também no 1º registro (não passa do que o contrato diz que o bloco custa).
  Asserção alterada (E1427, menu único, Daniel 11/12): o topo de abas do computador e o avatar da Conta saíram (e a 6.ª
  aba Conta do E1404 também). A navegação é a faixa (sino · foto · ≡) e o menu do ≡ em todas as larguras; a barra de baixo
  do celular fica só com os 5 botões de trabalho do papel (os nomes de sempre). A barra de baixo, no DOM também no
  computador (escondida), leva o papel ativo (data-papel) e a aba acesa (aria-current).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t480.${sufixo}@lab.vivanomads.test`, nome: "Otávio Topo", role: "owner" as const };
const morador = { email: `morador.t480.${sufixo}@lab.vivanomads.test`, nome: "Marina Menus", role: "tenant" as const };
const semContrato = { email: `semcontrato.t480.${sufixo}@lab.vivanomads.test`, nome: "Sérgio Simples", role: "tenant" as const };
const ids: Record<string, string> = {};

const MORADOR_5 = ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"];
// Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
// ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
const DONO_5 = ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"];
const rotulos = (p: import("@playwright/test").Page) => barraDoPapel(p).locator("[data-rotulo]");
const acesa = (p: import("@playwright/test").Page) => barraDoPapel(p).locator('a[aria-current="page"] [data-rotulo]');

test.describe("T480 — MENUS-5: abas por papel, Conta no avatar, morador sem nada do dono", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    ids.semContrato = await criarConta(semContrato, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.morador, ids.semContrato]);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio menus t480 ${sufixo}`, { ativo: true });
    const lead = await criarLead(ids.dono, ids.morador, ids.imovel, true);
    const { data, error } = await adm()
      .from("contratos")
      .insert({ property_id: ids.imovel, tenant_id: ids.morador, lead_id: lead, owner_plan: "pro", faixa: "temporada", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.08, comissao_valor: 512, qtd_ocupantes: 1, status: "ativo", garantia: "caucao" })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = data.id as string;
    await tornarContratoVigente(ids.contrato, ids.dono, 3200);
  });
  test.afterAll(async () => {
    if (ids.contrato) await adm().from("contratos").delete().eq("id", ids.contrato);
    await apagarContas([ids.dono, ids.morador, ids.semContrato]);
  });

  test("morador com contrato, 1280 px: a faixa e o menu, sem barra lateral; subabas na página; menu sem Ferramentas", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });
    await expect(rotulos(p)).toHaveText(MORADOR_5);
    await expect(p.getByTestId("barra-lateral")).toHaveCount(0);
    await expect(p.getByTestId("inicio-proprietario")).toHaveCount(0);
    await p.screenshot({ path: `${SAIDA}/t480-morador-inicio-1280.png` });

    await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("subabas-morador")).toHaveAttribute("data-aba", "buscar", { timeout: 30_000 });
    await expect(p.getByTestId("subabas-morador").locator("a")).toHaveText(["Buscar", "Favoritos", "Buscas salvas"]);
    await expect(acesa(p)).toHaveText("Buscar");
    await p.goto("/dashboard/candidaturas", { waitUntil: "domcontentloaded" });
    await expect(acesa(p)).toHaveText("Pedidos", { timeout: 30_000 });
    await expect(p.getByTestId("subaba-morador-candidaturas")).toHaveAttribute("aria-current", "page");
    await p.screenshot({ path: `${SAIDA}/t480-morador-pedidos-1280.png` });

    // O menu do ≡: Conta e Sair no fim.
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, o morador não via Ferramentas (são do
    // dono). Agora os dois grupos de ferramentas vivem juntos para toda a conta (caiu o "Ver como"); "nada do dono"
    // prova-se nos itens só do dono: Meus imóveis e Editar anúncio ficam fora do menu do morador.
    const painel = await abrirMenu(p);
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): só os grupos dos papéis da conta — o morador vê Minha moradia e Mensagens
    // e Ferramentas; os grupos do dono (Meus imóveis, Contratos e dinheiro) não aparecem.
    await expect(painel.getByTestId("mu-grupo-moradia")).toBeVisible();
    await expect(painel.getByTestId("mu-grupo-mensagens-ferramentas")).toBeVisible();
    await expect(painel.getByTestId("mu-grupo-imoveis")).toHaveCount(0);
    await expect(painel.getByTestId("mu-grupo-dinheiro")).toHaveCount(0);
    await expect(painel.locator('[data-href="/dashboard/imoveis"]')).toHaveCount(0);
    await expect(painel.locator('[data-href$="/editar"]')).toHaveCount(0);
    await expect(painel.getByTestId("mu-grupo-conta")).toBeVisible();
    await expect(painel.getByTestId("mu-sair")).toHaveText(/Sair/);
    await p.screenshot({ path: `${SAIDA}/t480-morador-menu-1280.png` });
    await p.keyboard.press("Escape");

    // E167: Contratos no modo morador falam como quem mora (nada de "registrar recebimento").
    await p.goto("/dashboard/contratos", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("contratos-modo-morador")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("registrar-recebimento")).toHaveCount(0);
    await expect(acesa(p)).toHaveText("Estadia");
    await p.context().close();
  });

  for (const w of [390, 360] as const) {
    test(`morador com contrato, ${w} px: os 5 botões de trabalho na barra de baixo (sem Conta); o ≡ com 44 px`, async ({ browser }) => {
      const p = await entrar(browser, morador.email, senha);
      await p.setViewportSize({ width: w, height: 844 });
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(barraDeBaixo(p).locator("[data-rotulo]")).toHaveText(MORADOR_5, { timeout: 30_000 });
      await expect(barraDeBaixo(p).getByRole("link", { name: /Conta$/ })).toHaveCount(0);
      // "Estadia" cabe sem cortar (MENUS-5, item 4).
      const cortado = await barraDeBaixo(p)
        .locator("[data-rotulo]", { hasText: "Estadia" })
        .evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(cortado, `"Estadia" cortado a ${w} px`).toBe(false);
      const menu = faixa(p).getByTestId("mu-abrir-menu");
      const caixa = (await menu.boundingBox())!;
      expect(caixa.width).toBeGreaterThanOrEqual(44);
      expect(caixa.height).toBeGreaterThanOrEqual(44);
      await p.screenshot({ path: `${SAIDA}/t480-morador-inicio-${w}.png` });
      const painel = await abrirMenu(p);
      // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): a Ajuda do menu (/dashboard/conta/ajuda) →
      // "Fale com a Viva" (o item de ajuda do mockup), que tem de estar à vista no celular.
      // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Fale com a Viva" cai na tela 15.
      // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): "Fale com a Viva" mora no grupo Ajuda, à vista ao abri-lo.
      await expect(painel.getByTestId("mu-grupo-ajuda")).toBeVisible();
      await painel.getByTestId("mu-grupo-ajuda").click();
      await expect(painel.locator('[data-href="/dashboard/fale-com-a-viva"]')).toBeVisible();
      await p.screenshot({ path: `${SAIDA}/t480-morador-menu-${w}.png` });
      await p.context().close();
    });
  }

  test("morador sem contrato: as mesmas 5 abas — a Estadia aparece sempre (E176 D1)", async ({ browser }) => {
    const p = await entrar(browser, semContrato.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(rotulos(p)).toHaveText(MORADOR_5, { timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t480-sem-contrato-1280.png` });
    await p.setViewportSize({ width: 390, height: 844 });
    await expect(barraDeBaixo(p).locator("[data-rotulo]")).toHaveText(MORADOR_5, { timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t480-sem-contrato-390.png` });
    await p.context().close();
  });

  test("dono: as mesmas 5 abas no celular; Ferramentas no Início e no menu (fora da Conta); modo morador sem nada do dono (E167)", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(rotulos(p)).toHaveText(DONO_5, { timeout: 30_000 });
    await expect(p.getByTestId("inicio-dono-todas-ferramentas")).toBeVisible();
    const painel = await abrirMenu(p);
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): o grupo "Ferramentas" → "Ferramentas do
    // proprietário"; continua fora da Conta.
    // ASSERÇÃO ALTERADA (E1487): as ferramentas moram em "Mensagens e Ferramentas", fora da Conta.
    await expect(painel.getByTestId("mu-grupo-mensagens-ferramentas")).toBeVisible();
    await painel.getByTestId("mu-grupo-conta").click();
    await expect(painel.getByTestId("mu-filhos-conta")).not.toContainText("Ferramentas");
    await p.screenshot({ path: `${SAIDA}/t480-dono-1280.png` });
    await p.keyboard.press("Escape");
    await expect(painelDoMenu(p)).toBeHidden();
    await p.goto("/dashboard/garantias", { waitUntil: "domcontentloaded" });
    await expect(acesa(p)).toHaveText("Contratos", { timeout: 30_000 });

    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(barraDeBaixo(p).locator("[data-rotulo]")).toHaveText(DONO_5, { timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t480-dono-390.png` });

    // Modo morador pela Conta (≡ → Configurações → Como você usa a Viva): o Início é só do morador.
    await trocarPapelPeloMenu(p, "morador");
    await expect(p.getByTestId("inicio-so-morador")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("inicio-proprietario")).toHaveCount(0);
    await expect(p.getByText("Como proprietário")).toHaveCount(0);
    // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): as abas de trabalho são as da CONTA e não
    // mudam com o papel em uso; o Início, sim, é só do morador. Antes: a barra trocava para as 5 do morador (MORADOR_5,
    // data-papel "morador").
    await expect(barraDeBaixo(p).locator("[data-rotulo]")).toHaveText(DONO_5, { timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t480-dono-em-modo-morador-390.png` });
    await p.setViewportSize({ width: 1280, height: 900 });
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario");
    await p.screenshot({ path: `${SAIDA}/t480-dono-em-modo-morador-1280.png` });
    // Volta ao modo dono (para não deixar a conta de teste no modo morador).
    await trocarPapelPeloMenu(p, "proprietario");
    await esperarInicioDoPapel(p, "proprietario");
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
    await p.context().close();
  });
});
