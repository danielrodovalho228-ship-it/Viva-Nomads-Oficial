import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2499 — menu, tela 5 (mockup menu-destinos-celular.html, ramo mockups, aprovado pelo Daniel): Ferramentas do morador ›
  Minhas verificações. Uma moradora com a identidade confirmada (laudo simulado do laboratório, válido por 12 meses)
  e o e-mail confirmado: a tela mostra a identidade, o telefone, o e-mail e a validade, o "Para que serve" e "Ver a
  minha conta"; a folha do menu chega aqui, e o "← Voltar" é o da casca. Outra moradora sem laudo vê a identidade por
  confirmar e nenhuma validade. A 390 e a 1280 px, sem estouro horizontal.
  Asserções alteradas (item 54 (c), ronda de prova das 03h do Gerente, 19/12): a linha da identidade e a validade ficam
  atrás da chave §34 IDENTIDADE_FORNECEDOR_CONTRATADO (desligada na prévia e no laboratório), como em Documentos
  (t2502): o selo da identidade não sai no perfil, e a tela Selos não o promete. A pílula "ok" do mockup (CD-6) passa a
  ser provada na do e-mail confirmado, com as mesmas medidas.
  Unitários: src/lib/verificacoes/minhas-verificacoes.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ana = { email: `ana.t2499.${sufixo}@lab.vivanomads.test`, nome: "Ana Ribeiro", role: "tenant" as const };
const bia = { email: `bia.t2499.${sufixo}@lab.vivanomads.test`, nome: "Bia Souza", role: "tenant" as const };
const ids: { ana?: string; bia?: string } = {};
const CAPTURAS = process.env.CAPTURAS_MENU;
const validade = new Date(Date.now() + 300 * 86_400_000);
const mesAno = validade.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", month: "2-digit", year: "numeric" });

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2499 — menu tela 5: Minhas verificações", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.ana = await criarConta(ana, senha);
    ids.bia = await criarConta(bia, senha);
    const { error } = await adm()
      .from("tenant_verifications")
      .insert({ tenant_id: ids.ana, caf_result: { identity: true, document: true, liveness: true, light: "green", simulado: true }, traffic_light: "green", valid_until: validade.toISOString() });
    if (error) throw error;
  });
  test.afterAll(async () => {
    await adm().from("tenant_verifications").delete().in("tenant_id", [ids.ana, ids.bia].filter(Boolean) as string[]);
    await apagarContas([ids.ana, ids.bia]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a identidade confirmada, os contactos, a validade, o porquê e a conta`, async ({ browser }) => {
      const p = await entrar(browser, ana.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/verificacoes");
      // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
      await expect(p.getByRole("heading", { level: 1, name: "Selos do perfil" })).toBeVisible({ timeout: 20_000 }); // asserção alterada (§34, PR de textos, 17/12)
      // Asserção alterada (item 54 (c)): com o laudo confirmado, a tela não mostra a linha da identidade (chave §34).
      await expect(p.getByTestId("verificacoes-email-estado")).toHaveText("Confirmado");
      await expect(p.getByTestId("verificacoes-identidade")).toHaveCount(0);
      // CD-6 (Pista 4): a .pill.ok do mockup — sem ícone, 11,5 px, borda contínua de 1,5 px, fundo #EEFAF1.
      // Asserção alterada (item 54 (c)): provada na pílula do e-mail confirmado (tom "ok", a mesma classe).
      await expect(p.getByTestId("verificacoes-email")).toHaveAttribute("data-tom", "ok");
      const pilula = p.getByTestId("verificacoes-email-estado");
      await expect(pilula.locator("svg")).toHaveCount(0);
      await expect(pilula).toHaveCSS("font-size", "11.5px");
      // A borda de 1,5 px do mockup vai na classe. Asserção alterada (lab-critico de e1e922730): o Chromium arredonda a
      // largura calculada da borda para 1px (a própria .pill do mockup também dá 1px), por isso não se compara 1.5px.
      await expect(pilula).toHaveClass(/(^|\s)border-\[1\.5px\](\s|$)/);
      expect(await pilula.evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth))).toBeGreaterThanOrEqual(1);
      await expect(pilula).toHaveCSS("border-top-style", "solid");
      await expect(pilula).toHaveCSS("background-color", "rgb(238, 250, 241)");
      await expect(p.getByTestId("verificacoes-telefone")).toBeVisible();
      // Asserção alterada (item 54 (c)): sem a validade da identidade (atrás da mesma chave); o laudo de 12 meses
      // continua gravado (o "até MM/AAAA" é o da conta, lido do banco).
      await expect(p.getByTestId("verificacoes-validade")).toHaveCount(0);
      const { data: laudo } = await adm().from("tenant_verifications").select("valid_until").eq("tenant_id", ids.ana!).single();
      expect(new Date(String(laudo?.valid_until)).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", month: "2-digit", year: "numeric" })).toBe(mesAno);
      await expect(p.getByTestId("verificacoes-para-que")).toContainText("O selo que viaja com você mostra só o que está confirmado.");
      // Item 54 (c): o "Para que serve" não promete a identidade no perfil.
      await expect(p.getByTestId("verificacoes-para-que")).not.toContainText("identidade");
      await expect(p.getByTestId("verificacoes-ver-conta")).toHaveAttribute("href", "/dashboard/conta");
      // E1492: a tela 5 é o estado das verificações; nenhum documento de casa aqui, e a ponte para a tela 12.
      await expect(p.getByTestId("verificacoes-documentos")).toHaveAttribute("href", "/dashboard/conta/documentos-e-verificacao");
      await expect(p.getByTestId("tela-verificacoes")).not.toContainText("Documento da casa");
      await expect(p.getByRole("link", { name: /Voltar/ }).filter({ visible: true }).first()).toBeVisible();
      await semEstouro(p);
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/tela-5-${largura}.png`, fullPage: true, animations: "disabled" });
      await p.context().close();
    });
  }

  test("390 px — sem laudo, a identidade fica por confirmar e não há validade", async ({ browser }) => {
    const p = await entrar(browser, bia.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/verificacoes");
    // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
    await expect(p.getByRole("heading", { level: 1, name: "Selos do perfil" })).toBeVisible({ timeout: 20_000 }); // asserção alterada (§34, PR de textos, 17/12)
    // Asserção alterada (item 54 (c)): sem laudo também não há linha da identidade (chave §34); nem validade.
    await expect(p.getByTestId("verificacoes-email")).toBeVisible();
    await expect(p.getByTestId("verificacoes-identidade")).toHaveCount(0);
    await expect(p.getByTestId("verificacoes-validade")).toHaveCount(0);
    await semEstouro(p);
    await p.context().close();
  });
});
