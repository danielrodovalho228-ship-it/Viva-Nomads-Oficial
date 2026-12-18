import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirMenu, contagemDoSino, faixa, painelDoMenu, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t2563 — fecho do menu, frente (b) (§45/§46 de 18/12/2026): os achados da auditoria de cobertura do Gerente
  (auditoria-menu-cobertura-18-12) que caem no cabeçalho e no cartão do perfil, sem tocar no seletor (esse é da frente a):
  - achado 14: o Sair do menu abre a confirmação (não só fecha o menu), nas duas contas e nos dois modos, a 390 e a 1280;
  - achado 9: o cabeçalho e o cartão do perfil no computador, a 1280 e a 1680 (e a 390), sem nada cortado nem rolagem de lado;
  - achado 7, a parte do cabeçalho: o número do sino é o mesmo em todas as páginas do painel, na mesma sessão e em cada modo;
  - achado 12, a parte do cabeçalho: só com o teclado, a faixa recebe o foco pela ordem em que se vê (logo, no computador as abas e a busca, sino, foto, ≡),
    e o foco vê-se.
  As capturas ficam em test-results/t2563 para o lado a lado com o mockup (menus-laterais-celular).
*/
const SAIDA = "test-results/t2563";
const senha = novaSenha();
const sufixo = novoSufixo();
// Um nome longo de propósito: o cartão do perfil mostra-o inteiro (§45 b).
const NOME_LONGO = "Maria Aparecida dos Santos Albuquerque Figueiredo";
const dono = { email: `dono.t2563.${sufixo}@lab.vivanomads.test`, nome: NOME_LONGO, role: "owner" as const };
const morador = { email: `morador.t2563.${sufixo}@lab.vivanomads.test`, nome: "Rui Morador", role: "tenant" as const };
const ids: string[] = [];
const PAGINAS = ["/dashboard", "/dashboard/favoritos", "/dashboard/mensagens", "/dashboard/configuracoes"] as const;

async function entrar(browser: Browser, email: string, largura: number): Promise<Page> {
  const p = await (await browser.newContext()).newPage();
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  await entrarNaPagina(p, email, senha);
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
  return p;
}

async function semRolagemDeLado(p: Page) {
  const largura = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(largura, "sem rolagem de lado").toBeLessThanOrEqual(0);
}

/** Achado 14: um toque em Sair abre a confirmação (tela 18); Ficar na Viva volta para a mesma página, com a sessão. */
async function sairAbreAConfirmacao(p: Page, rotulo: string) {
  await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
  await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
  await abrirMenu(p);
  await painelDoMenu(p).getByTestId("mu-sair").click();
  const tela = p.getByTestId("tela-sair");
  await expect(tela, `${rotulo}: o Sair abre a confirmação`).toBeVisible({ timeout: 30_000 });
  await expect(p).toHaveURL(/\/dashboard\/sair/);
  await expect(tela.getByTestId("sair-confirmar")).toBeVisible();
  await tela.getByTestId("sair-ficar").click();
  await expect(p, `${rotulo}: Ficar na Viva volta à página`).toHaveURL(/\/dashboard\/favoritos/, { timeout: 30_000 });
  await expect(faixa(p)).toBeVisible();
}

test.describe("t2563 — fecho do menu (b): os achados do cabeçalho e do cartão @E1427", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas reais com sessão).");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    // Com um imóvel, o dono tem os dois papéis (o seletor mostra Morador e Proprietário).
    await criarImovelPronto(ids[0], `Studio T2563 ${sufixo}`, { ativo: true });
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => apagarContas(ids));

  for (const largura of [390, 1280] as const) {
    test(`achado 14 — ${largura} px: o Sair abre a confirmação nas duas contas e nos dois modos`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, largura);
      await trocarPapelPeloMenu(p, "proprietario");
      await sairAbreAConfirmacao(p, "dono, modo Proprietário");
      await trocarPapelPeloMenu(p, "morador");
      await sairAbreAConfirmacao(p, "dono, modo Morador");
      await p.context().close();
      const q = await entrar(browser, morador.email, largura);
      await sairAbreAConfirmacao(q, "conta só de morador");
      // E o Sair confirmado sai de facto: o painel volta a pedir a entrada.
      await abrirMenu(q);
      await painelDoMenu(q).getByTestId("mu-sair").click();
      await q.getByTestId("sair-confirmar").click();
      await expect(q).toHaveURL((u) => u.pathname === "/", { timeout: 30_000 });
      await q.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(q).toHaveURL(/\/auth/, { timeout: 30_000 });
      await q.context().close();
    });
  }

  for (const largura of [390, 1280, 1680] as const) {
    test(`achado 9 — ${largura} px: o cabeçalho e o cartão do perfil inteiros, sem rolagem de lado`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, largura);
      const f = faixa(p);
      for (const id of ["mu-logo", "mu-foto", "mu-abrir-menu"]) {
        const caixa = await f.getByTestId(id).boundingBox();
        expect(caixa, `${id} visível`).not.toBeNull();
        expect(caixa!.x, `${id} dentro da tela`).toBeGreaterThanOrEqual(0);
        expect(caixa!.x + caixa!.width, `${id} dentro da tela`).toBeLessThanOrEqual(largura);
      }
      await expect(f.getByTestId("mu-logo")).toHaveAttribute("href", "/");
      await semRolagemDeLado(p);
      await p.screenshot({ path: `${SAIDA}/cabecalho-${largura}.png`, animations: "disabled" });
      await abrirMenu(p);
      const cartao = painelDoMenu(p).getByTestId("mu-cartao-perfil");
      await expect(cartao).toBeVisible();
      await expect(cartao).toContainText(NOME_LONGO);
      const nomeCortado = await cartao.evaluate((el, alvo) => {
        const nome = Array.from(el.querySelectorAll("span")).find((s) => s.childElementCount === 0 && s.textContent === alvo);
        if (!nome) return "sem o nome";
        const r = nome.getBoundingClientRect();
        const painel = el.getBoundingClientRect();
        return nome.scrollWidth > nome.clientWidth || r.right > painel.right + 0.5 ? "cortado" : "inteiro";
      }, NOME_LONGO);
      expect(nomeCortado, "o nome do cartão não se corta").toBe("inteiro");
      const painel = await painelDoMenu(p).boundingBox();
      expect(painel!.x + painel!.width, "o painel cabe na tela").toBeLessThanOrEqual(largura + 0.5);
      await semRolagemDeLado(p);
      await p.screenshot({ path: `${SAIDA}/cartao-${largura}.png`, animations: "disabled" });
      await p.context().close();
    });
  }

  test("achado 7 (cabeçalho) — 390 px: o número do sino é o mesmo em todas as páginas, em cada modo", async ({ browser }) => {
    for (const n of [1, 2]) {
      const { error } = await adm().from("avisos").insert({ usuario_id: ids[0], evento: "dica", prioridade: "normal", titulo: `Aviso t2563 ${n}`, url: "/dashboard" });
      expect(error).toBeNull();
    }
    const p = await entrar(browser, dono.email, 390);
    for (const modo of ["proprietario", "morador"] as const) {
      await trocarPapelPeloMenu(p, modo);
      const vistos: string[] = [];
      for (const h of PAGINAS) {
        await p.goto(h, { waitUntil: "domcontentloaded" });
        await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
        await expect(contagemDoSino(p)).toBeVisible({ timeout: 30_000 });
        vistos.push(`${h}=${(await contagemDoSino(p).textContent())?.trim()}`);
      }
      expect(new Set(vistos.map((v) => v.split("=")[1])).size, `modo ${modo}: o mesmo número em ${vistos.join(", ")}`).toBe(1);
      expect(vistos[0].split("=")[1], `modo ${modo}: os dois avisos por ler`).toBe("2");
    }
    await p.context().close();
  });

  for (const largura of [390, 1280] as const) {
    test(`achado 12 (cabeçalho) — ${largura} px: só com o teclado, a faixa pela ordem em que se vê (logo … sino, foto, ≡), com o foco à vista`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, largura);
      await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const ordem: string[] = [];
      for (let i = 0; i < 40 && !ordem.includes("mu-abrir-menu"); i++) {
        await p.keyboard.press("Tab");
        const visto = await p.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || !el.closest('[data-testid="mu-faixa"]')) return null;
          const alvo = el.closest("[data-testid]") as HTMLElement;
          const id = alvo.getAttribute("data-testid");
          const s = getComputedStyle(el);
          const temAnel = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
          return { id, temAnel };
        });
        if (!visto) continue;
        if (ordem.includes(visto.id!)) continue;
        expect(visto.temAnel, `${visto.id}: o foco do teclado vê-se`).toBeTruthy();
        ordem.push(visto.id!);
      }
      // No computador, a faixa leva também as abas e a busca (E1488, E1489), entre o logo e o sino, pela ordem em que se veem.
      expect(ordem).toEqual(
        largura === 390
          ? ["mu-logo", "sino-faixa", "mu-foto", "mu-abrir-menu"]
          : ["mu-logo", "mu-faixa-aba", "mu-busca", "sino-faixa", "mu-foto", "mu-abrir-menu"],
      );
      await p.context().close();
    });
  }
});
