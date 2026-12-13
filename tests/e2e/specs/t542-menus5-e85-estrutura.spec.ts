import { test, expect, type Page } from "@playwright/test";
import { abrirMenuUnico, painelMenu } from "../fixtures/menu-unico";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T542 — MENUS-5 / E85, guarda permanente da Pista C, no desenho aprovado (menus-simples, Daniel 24/10; MENUS-5 #1392):
  abas no topo para os dois papéis e barra de baixo no celular, de uma fonte única por papel.
   1. No máximo 5 destinos principais por papel, e a MESMA lista no topo (1280) e na barra de baixo (390) — morador e
      proprietário.
   2. Conta: cada destino com UM nome só. Juntando as abas do topo, o menu da Conta no avatar, o menu lateral da Conta
      (1280) e os cartões da Conta (390), nenhum endereço aparece com dois nomes diferentes.
  As listas lidas vão nas anotações e no log (a evidência quando falha).
  ASSERÇÕES ALTERADAS (E1427, menu único): no computador as abas do topo e o "Conta ▾" saíram — tudo está no ≡. O item 1
  passa a ser: no máximo 5 destinos de trabalho na barra de baixo, e cada um alcançável no ≡ (a mesma fonte); o item 2 lê
  o ≡ inteiro (todos os grupos) no lugar das abas e do menu do avatar.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.t542.${sufixo}@lab.vivanomads.test`, nome: "Mara Menu", role: "tenant" as const };
const dono = { email: `dono.t542.${sufixo}@lab.vivanomads.test`, nome: "Dino Menu", role: "owner" as const };
const ids: Record<string, string> = {};

const caminho = (href: string) => new URL(href, "http://x").pathname.replace(/\/$/, "") || "/";
const primeiraLinha = (t: string) => t.split("\n").map((s) => s.trim()).filter(Boolean)[0] ?? "";
const barraDeBaixo = (p: Page) => p.getByRole("navigation", { name: "Navegação principal" });

async function links(page: Page, raiz: string): Promise<[string, string][]> {
  return page.locator(`${raiz} a[href]`).evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => [e.getAttribute("href") ?? "", (e as HTMLElement).innerText] as [string, string]),
  );
}

/** Todos os links do ≡ (itens e as folhas de cada grupo, um grupo de cada vez). */
async function linksDoMenu(page: Page): Promise<[string, string][]> {
  const p = await abrirMenuUnico(page);
  const ler = (l: import("@playwright/test").Locator) => l.evaluateAll((els) => els.map((e) => [e.getAttribute("href") ?? "", (e as HTMLElement).innerText] as [string, string]));
  const pares = await ler(p.locator("[data-testid='menu-unico-item']"));
  for (const g of await p.locator("[data-testid^='menu-unico-grupo-']").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("menu-unico-grupo-", "")))) {
    await p.getByTestId(`menu-unico-grupo-${g}`).click();
    pares.push(...(await ler(p.getByTestId(`menu-unico-filhos-${g}`).locator("a"))));
  }
  await page.keyboard.press("Escape");
  await expect(painelMenu(page)).toHaveCount(0);
  return pares;
}

async function menuEBarra(browser: import("@playwright/test").Browser, email: string) {
  const p = await entrar(browser, email, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  const noMenu = (await linksDoMenu(p)).map(([h]) => caminho(h));
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(barraDeBaixo(p).locator("a").first()).toBeVisible({ timeout: 15_000 });
  const naBarra = (await barraDeBaixo(p).locator("a").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""))).map(caminho).filter((c) => c !== "/dashboard/conta");
  await p.context().close();
  return { noMenu, naBarra };
}

test.describe("T542 — MENUS-5 / E85: 5 destinos, fonte única e um nome por destino", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.morador, ids.dono]);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio dos menus t542 ${sufixo}`, { ativo: true });
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.morador, ids.dono]);
  });

  test("1. no máximo 5 destinos de trabalho na barra de baixo, e cada um alcançável no ≡ (fonte única)", async ({ browser }) => {
    const menus = {
      morador: await menuEBarra(browser, morador.email),
      proprietario: await menuEBarra(browser, dono.email),
    };
    test.info().annotations.push({ type: "menus", description: JSON.stringify(menus) });
    console.log(`t542 menus ${JSON.stringify(menus)}`);
    for (const [papel, { noMenu, naBarra }] of Object.entries(menus)) {
      expect(naBarra.length, `${papel}: barra ${JSON.stringify(naBarra)}`).toBeGreaterThan(0);
      expect(naBarra.length, `${papel}: barra ${JSON.stringify(naBarra)}`).toBeLessThanOrEqual(5);
      expect(naBarra.filter((c) => !noMenu.includes(c)), `${papel}: destinos da barra fora do ≡`).toEqual([]);
    }
  });

  test("2. Conta: cada destino com um nome só (menu único, menu lateral e cartões)", async ({ browser }) => {
    // E85 resolvido pelo E176 (D2): o avatar virou atalho curto (Minha conta · Modo · Ajuda · Sair) e não espelha mais a
    // Conta — "Pagamentos" tem um nome só.
    const nomes = new Map<string, Set<string>>();
    const somar = (pares: [string, string][], onde: string) => {
      for (const [href, texto] of pares) {
        if (!href.startsWith("/dashboard")) continue;
        const nome = primeiraLinha(texto);
        if (!nome) continue;
        const c = caminho(href);
        if (!nomes.has(c)) nomes.set(c, new Set());
        nomes.get(c)!.add(`${nome} (${onde})`);
      }
    };
    const page = await entrar(browser, morador.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard/conta/notificacoes", { waitUntil: "domcontentloaded" });
    somar(await linksDoMenu(page), "menu único");
    await expect(page.getByTestId("conta-menu-lateral")).toBeVisible({ timeout: 20_000 });
    somar(await links(page, '[data-testid="conta-menu-lateral"]'), "menu lateral da Conta");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("conta-menu")).toBeVisible({ timeout: 30_000 });
    somar(await links(page, '[data-testid="conta-menu"]'), "cartões da Conta");
    await page.context().close();

    const soNome = (s: string) => s.replace(/ \([^)]*\)$/, "");
    const duplos = [...nomes.entries()].filter(([, v]) => new Set([...v].map(soNome)).size > 1).map(([c, v]) => `${c}: ${[...v].join(" | ")}`);
    test.info().annotations.push({ type: "nomes-duplos", description: JSON.stringify(duplos) });
    console.log(`t542 nomes duplos ${JSON.stringify(duplos)}; destinos lidos ${nomes.size}`);
    expect(nomes.size, "nenhum destino lido (seletores do menu mudaram?)").toBeGreaterThan(3);
    expect(duplos, "destinos alcançáveis por dois nomes diferentes").toEqual([]);
  });
});
