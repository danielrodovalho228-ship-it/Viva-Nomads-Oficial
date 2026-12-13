import { abrirGrupo, abrirMenuUnico } from "../fixtures/menu-unico";
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo, tornarContratoVigente } from "../fixtures/laboratorio";

/*
  T480 — MENUS-5 + MORADOR-NAV + E167 (prioridade do Daniel, 25/10): nenhum menu com mais de 5 destinos; as abas do
  topo (computador) e a barra de baixo (celular) saem da MESMA lista por papel; a Conta abre no avatar; a área do
  morador não mostra blocos nem menus do proprietário (E167).
  Vizinha do E1072 (#4084, ORDEM-DUET-1095): corre também no portão do #4084, porque o registro do pagamento do bloco
  passou a conferir o teto também no 1º registro (não passa do que o contrato diz que o bloco custa).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t480.${sufixo}@lab.vivanomads.test`, nome: "Otávio Topo", role: "owner" as const };
const morador = { email: `morador.t480.${sufixo}@lab.vivanomads.test`, nome: "Marina Menus", role: "tenant" as const };
const semContrato = { email: `semcontrato.t480.${sufixo}@lab.vivanomads.test`, nome: "Sérgio Simples", role: "tenant" as const };
const ids: Record<string, string> = {};

// Asserção alterada (E1404, 11/12): no celular a barra de baixo ganhou a 6ª aba (Conta, no lugar do avatar do topo, que
// saiu) e, com mais de cinco abas, os nomes curtos ("Chat", "Interesse"). O topo do computador segue com as 5 de sempre.
const MORADOR_BAIXO = ["Início", "Buscar", "Pedidos", "Chat", "Estadia", "Conta"];
const DONO_BAIXO = ["Início", "Anúncios", "Interesse", "Contratos", "Chat", "Conta"];

const barraDeBaixo = (p: Page) => p.getByRole("navigation", { name: "Navegação principal" });

async function rotulosDaBarra(p: Page): Promise<string[]> {
  // E1404: a aba Conta pode trazer a contagem de avisos (um número) junto ao nome — fica de fora do nome.
  // E1427: a troca de modo navega; se a página muda a meio da leitura, devolve vazio e o poll tenta de novo (como na t489).
  return (await barraDeBaixo(p).locator("a").allInnerTexts().catch(() => [] as string[])).map((t) => t.replace(/\d+\+?/g, "").trim());
}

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

  // ASSERÇÕES ALTERADAS (E1427, menu único): no computador as abas do topo e o "Conta ▾" saíram — tudo no ≡.
  test("morador com contrato, 1280 px: o ≡ com Minha moradia, sem barra lateral; subabas acendem; a Conta do ≡ sem Ferramentas", async ({ browser }) => {
    const p = await entrar(browser, morador.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("topo-morador")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("abas-morador")).toHaveCount(0);
    await expect(p.getByTestId("barra-lateral")).toHaveCount(0);
    await expect(p.getByTestId("inicio-proprietario")).toHaveCount(0);
    await p.screenshot({ path: `${SAIDA}/t480-morador-inicio-1280.png` });

    await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("subabas-morador").locator("a")).toHaveText(["Buscar", "Favoritos", "Buscas salvas"], { timeout: 30_000 });
    await p.goto("/dashboard/candidaturas", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("subaba-morador-candidaturas")).toHaveAttribute("aria-current", "page", { timeout: 30_000 });
    await p.screenshot({ path: `${SAIDA}/t480-morador-pedidos-1280.png` });

    const menu = await abrirMenuUnico(p, p.getByTestId("topo-morador"));
    await expect(await abrirGrupo(p, "moradia")).toContainText("Candidaturas");
    await expect(menu.getByTestId("menu-unico-grupo-ferramentas")).toHaveCount(0);
    await expect(await abrirGrupo(p, "conta")).not.toContainText("Ferramentas");
    await expect(menu.getByRole("button", { name: /Sair/ })).toBeVisible();
    await p.screenshot({ path: `${SAIDA}/t480-morador-conta-1280.png` });

    // E167: Contratos no modo morador falam como quem mora (nada de "registrar recebimento").
    await p.goto("/dashboard/contratos", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("contratos-modo-morador")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("registrar-recebimento")).toHaveCount(0);
    await p.context().close();
  });

  for (const w of [390, 360] as const) {
    test(`morador com contrato, ${w} px: a mesma lista na barra de baixo (sem "Perfil"); Conta na aba de 44 px`, async ({ browser }) => {
      const p = await entrar(browser, morador.email, senha);
      await p.setViewportSize({ width: w, height: 844 });
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect.poll(() => rotulosDaBarra(p), { timeout: 30_000 }).toEqual(MORADOR_BAIXO); // Asserção alterada (E1404, 11/12)
      // "Estadia" cabe sem cortar (o "Minha estadia" cortava a 390/360 px — MENUS-5, item 4).
      const cortado = await barraDeBaixo(p)
        .locator("a", { hasText: "Estadia" })
        .locator("span.truncate")
        .evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(cortado, `"Estadia" cortado a ${w} px`).toBe(false);
      // Asserção alterada (E1404, 11/12): o avatar do topo saiu no celular; a Conta é a 6ª aba da barra de baixo e abre
      // a tela Conta, que absorveu o menu do avatar (Ajuda nos Atalhos).
      const avatar = barraDeBaixo(p).getByRole("link", { name: /Conta$/ });
      const caixa = (await avatar.boundingBox())!;
      expect(caixa.width).toBeGreaterThanOrEqual(44);
      expect(caixa.height).toBeGreaterThanOrEqual(44);
      await expect(p.getByRole("button", { name: "Abrir menu" })).toHaveCount(0);
      await p.screenshot({ path: `${SAIDA}/t480-morador-inicio-${w}.png` });
      await avatar.click();
      await expect(p).toHaveURL(/\/dashboard\/conta$/);
      const menu = p.getByTestId("conta-menu");
      await expect(menu).toBeVisible();
      await expect(menu.locator('[data-grupo="atalhos"]')).toContainText("Ajuda");
      await p.screenshot({ path: `${SAIDA}/t480-morador-conta-${w}.png` });
      await p.context().close();
    });
  }

  test("morador sem contrato: as mesmas 5 abas — a Estadia aparece sempre (E176 D1)", async ({ browser }) => {
    const p = await entrar(browser, semContrato.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await abrirMenuUnico(p, p.getByTestId("topo-morador"));
    // ASSERÇÃO ALTERADA (E1427): no menu único a folha chama-se "Minha estadia".
    await expect(await abrirGrupo(p, "moradia")).toContainText("Minha estadia");
    await p.screenshot({ path: `${SAIDA}/t480-sem-contrato-1280.png` });
    await p.keyboard.press("Escape");
    await p.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => rotulosDaBarra(p), { timeout: 30_000 }).toEqual(MORADOR_BAIXO); // Asserção alterada (E1404, 11/12)
    await p.screenshot({ path: `${SAIDA}/t480-sem-contrato-390.png` });
    await p.context().close();
  });

  test("dono: as mesmas 5 abas no topo e no celular; Ferramentas no Início; modo morador sem nada do dono (E167)", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("inicio-dono-todas-ferramentas")).toBeVisible({ timeout: 30_000 });
    await abrirMenuUnico(p, p.getByTestId("topo-dono"));
    await expect(await abrirGrupo(p, "conta")).not.toContainText("Ferramentas");
    await p.screenshot({ path: `${SAIDA}/t480-dono-1280.png` });
    await p.keyboard.press("Escape");
    await p.goto("/dashboard/garantias", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("subaba-dono-caucao")).toHaveAttribute("aria-current", "page", { timeout: 30_000 });

    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect.poll(() => rotulosDaBarra(p), { timeout: 30_000 }).toEqual(DONO_BAIXO); // Asserção alterada (E1404, 11/12)
    await p.screenshot({ path: `${SAIDA}/t480-dono-390.png` });

    // Modo morador pela Conta: o Início é só do morador.
    // Asserção alterada (E1404, 11/12): no celular o avatar do topo saiu; o "Modo morador" mora nos Atalhos da tela Conta.
    await barraDeBaixo(p).getByRole("link", { name: /Conta$/ }).click();
    await p.getByTestId("conta-menu").getByRole("button", { name: /Modo morador/ }).click();
    await expect(p.getByTestId("inicio-so-morador")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("inicio-proprietario")).toHaveCount(0);
    await expect(p.getByText("Como proprietário")).toHaveCount(0);
    await expect.poll(() => rotulosDaBarra(p), { timeout: 30_000 }).not.toContain("Anúncios");
    await p.screenshot({ path: `${SAIDA}/t480-dono-em-modo-morador-390.png` });
    await p.setViewportSize({ width: 1280, height: 900 });
    await expect(p.getByTestId("topo-morador")).toBeVisible();
    await p.screenshot({ path: `${SAIDA}/t480-dono-em-modo-morador-1280.png` });
    // Volta ao modo dono (para não deixar a conta de teste no modo morador), pelos Atalhos da tela Conta.
    await p.setViewportSize({ width: 390, height: 844 });
    await barraDeBaixo(p).getByRole("link", { name: /Conta$/ }).click();
    await p.getByTestId("conta-menu").getByRole("button", { name: /Modo proprietário/ }).click();
    await expect.poll(() => rotulosDaBarra(p), { timeout: 30_000 }).toContain("Anúncios");
    await p.context().close();
  });
});
