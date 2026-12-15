import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupo, abrirMenu, itemAtualNoMenu } from "../fixtures/menu-unico";

/*
  T2520 — cura da casca da Conta no computador (SEQ-1 a SEQ-11; MU-1, MU-4, MU-5; ordem do Gerente, 15/12).
  1. A 1280 e a 1024 px (e a 390), nenhuma tela da Conta tem o menu lateral "Conta"; a casca segue (o título é o H1).
  2. Um nome por destino: o título da tela 10, 11, 12 e 13 é o mesmo texto da folha do grupo Conta do menu único
     (ambos lidos de src/lib/conta/secoes.ts: Taxas e pagamentos, Notificações, Documentos e verificação, Dados fiscais).
  3. O "ativo" é do menu: aberto, o menu único marca (aria-current="page", peso 600) o item da tela atual — as folhas
     da Conta, as Configurações e o cartão do Perfil; uma tela da Conta fora do menu não marca nada.
  4. Os endereços antigos (apelidos) continuam a abrir a tela certa.
  A fidelidade de 0,5% contra os mockups a 390 e 1280 é da matriz da Pista 4. Unitários: src/lib/conta/conta-sem-lateral.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2520.${sufixo}@lab.vivanomads.test`, nome: "Lia Casca", role: "owner" as const };
const ids: string[] = [];

/** Toda tela que a casca da Conta desenha (o título da casca, data-secao), pelo endereço de cada uma. */
const TELAS_DA_CONTA: readonly { rota: string; secao: string }[] = [
  { rota: "/dashboard/conta/perfil", secao: "perfil" },
  { rota: "/dashboard/conta/papeis", secao: "papeis" },
  { rota: "/dashboard/avaliacoes", secao: "avaliacoes" },
  { rota: "/dashboard/conta/dados", secao: "dados" },
  { rota: "/dashboard/conta/privacidade", secao: "privacidade" },
  { rota: "/dashboard/conta/seguranca", secao: "seguranca" },
  { rota: "/dashboard/notificacoes", secao: "notificacoes" },
  { rota: "/dashboard/conta/pagamentos", secao: "pagamentos" },
  { rota: "/dashboard/conta/ajuda", secao: "ajuda" },
  { rota: "/dashboard/conta/excluir", secao: "privacidade" },
  { rota: "/dashboard/conta/apagar", secao: "privacidade" },
  { rota: "/dashboard/conta/taxas-e-pagamentos", secao: "taxas-e-pagamentos" },
  { rota: "/dashboard/conta/documentos-e-verificacao", secao: "documentos-e-verificacao" },
  { rota: "/dashboard/conta/dados-fiscais", secao: "dados-fiscais" },
];

/** Telas do mapa do menu (10 a 13) e o endereço da folha do grupo Conta que as abre. */
const FOLHAS_DA_CONTA = [
  { tela: 10, rota: "/dashboard/conta/taxas-e-pagamentos", nome: "Taxas e pagamentos" },
  { tela: 11, rota: "/dashboard/notificacoes", nome: "Notificações" },
  { tela: 12, rota: "/dashboard/conta/documentos-e-verificacao", nome: "Documentos e verificação" },
  { tela: 13, rota: "/dashboard/conta/dados-fiscais", nome: "Dados fiscais" },
] as const;

async function naLargura(p: Page, largura: number) {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
}

test.describe("T2520 — Conta sem menu lateral; o nome de secoes.ts; o atual marcado no menu único", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    await adm().from("profiles").update({ is_teste: true }).in("id", ids);
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const largura of [1280, 1024, 390] as const) {
    test(`${largura} px: nenhuma tela da Conta tem o menu lateral; a casca e o título seguem`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      for (const t of TELAS_DA_CONTA) {
        await test.step(t.rota, async () => {
          await p.goto(t.rota, { waitUntil: "domcontentloaded" });
          await expect(p.locator("[data-conta-casca]"), t.rota).toHaveAttribute("data-secao", t.secao, { timeout: 30_000 });
          await expect(p.getByTestId("conta-menu-lateral"), t.rota).toHaveCount(0);
          await expect(p.locator('[data-conta-casca] nav[aria-label="Conta"]'), t.rota).toHaveCount(0);
          await expect(p.locator("h1:visible"), t.rota).toHaveCount(1);
        });
      }
      await p.context().close();
    });
  }

  for (const largura of [1280, 390] as const) {
    test(`${largura} px: telas 10 a 13 — o título é o nome da folha do menu, e o menu aberto marca essa folha`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      for (const f of FOLHAS_DA_CONTA) {
        await test.step(`tela ${f.tela}: ${f.rota}`, async () => {
          await p.goto(f.rota, { waitUntil: "domcontentloaded" });
          await expect(p.getByTestId("conta-h1").filter({ visible: true })).toHaveText(f.nome, { timeout: 30_000 });
          await abrirMenu(p);
          const grupo = await abrirGrupo(p, "conta");
          const folha = grupo.locator(`[data-href="${f.rota}"]`);
          await expect(folha).toHaveCount(1);
          // Um nome por destino: o texto da folha (sem o contador) é o título da tela.
          expect((await folha.innerText()).split("\n")[0].trim(), `tela ${f.tela}: menu × título`).toBe(f.nome);
          // O atual: aria-current="page" só nesta folha, e a marca do mockup (peso 600).
          await expect(folha).toHaveAttribute("aria-current", "page");
          await expect(p.getByTestId("mu-painel").locator('[aria-current="page"]')).toHaveCount(1);
          await expect(folha).toHaveCSS("font-weight", "600");
          await expect(grupo.locator(':scope [data-href]:not([aria-current="page"])').first()).toHaveCSS("font-weight", "500");
          await p.keyboard.press("Escape");
        });
      }
      await p.context().close();
    });
  }

  test("1280 px: o atual no menu — o grupo da tela vem aberto; Perfil marca o cartão; Configurações e Início; fora do menu, nada", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await naLargura(p, 1280);
    // Ao abrir numa tela do grupo Conta, o grupo dela vem aberto (sem o tocar).
    await p.goto("/dashboard/conta/dados-fiscais", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("conta-h1")).toHaveText("Dados fiscais", { timeout: 30_000 });
    await abrirMenu(p);
    await expect(p.getByTestId("mu-grupo-conta")).toHaveAttribute("aria-expanded", "true");
    await expect(p.getByTestId("mu-filhos-conta").locator('[aria-current="page"]')).toHaveAttribute("data-href", "/dashboard/conta/dados-fiscais");
    await p.keyboard.press("Escape");

    const casos: { rota: string; atual: string | null }[] = [
      { rota: "/dashboard/conta/perfil", atual: "perfil" },
      { rota: "/dashboard/configuracoes", atual: "/dashboard/configuracoes" },
      { rota: "/dashboard", atual: "/dashboard" },
      // Telas da Conta que o menu único (v3.1) não tem: nenhum item a fingir de atual.
      { rota: "/dashboard/conta/dados", atual: null },
      { rota: "/dashboard/conta/privacidade", atual: null },
      { rota: "/dashboard/conta/seguranca", atual: null },
    ];
    for (const c of casos) {
      await test.step(c.rota, async () => {
        await p.goto(c.rota, { waitUntil: "domcontentloaded" });
        await expect(p.getByTestId("mu-faixa")).toBeVisible({ timeout: 30_000 });
        await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        expect(await itemAtualNoMenu(p), c.rota).toBe(c.atual);
      });
    }
    await p.context().close();
  });

  test("1280 px: os endereços antigos (apelidos) abrem a tela certa", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await naLargura(p, 1280);
    const apelidos = [
      { rota: "/dashboard/conta/plano", caminho: "/dashboard/conta/plano", h1: "Pagamentos", secao: "pagamentos" },
      { rota: "/dashboard/conta/excluir", caminho: "/dashboard/conta/excluir", h1: "Sair da Viva", secao: "privacidade" },
      { rota: "/dashboard/conta/notificacoes", caminho: "/dashboard/notificacoes", h1: "Notificações", secao: "notificacoes" },
      { rota: "/dashboard/conta/perfil-publico", caminho: "/dashboard/conta/perfil", h1: "Perfil", secao: "perfil" },
      { rota: "/dashboard/conta/avaliacoes", caminho: "/dashboard/avaliacoes", h1: "Avaliações", secao: "avaliacoes" },
    ];
    for (const a of apelidos) {
      await test.step(a.rota, async () => {
        await p.goto(a.rota, { waitUntil: "domcontentloaded" });
        await expect.poll(() => new URL(p.url()).pathname, { timeout: 30_000 }).toBe(a.caminho);
        await expect(p.locator("h1:visible")).toHaveText([a.h1], { timeout: 30_000 });
        await expect(p.locator("[data-conta-casca]")).toHaveAttribute("data-secao", a.secao);
        await expect(p.getByTestId("conta-menu-lateral")).toHaveCount(0);
      });
    }
    await p.context().close();
  });
});
