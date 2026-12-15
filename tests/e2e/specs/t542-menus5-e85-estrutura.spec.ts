import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirConta, barraDoPapel, enderecosDoMenu, faixa } from "../fixtures/menu-unico";

/*
  T542 — MENUS-5 / E85, guarda permanente da Pista C, no desenho aprovado (menus-simples, Daniel 24/10; MENUS-5 #1392):
  abas no topo para os dois papéis e barra de baixo no celular, de uma fonte única por papel.
   1. No máximo 5 destinos principais por papel, e a MESMA lista no topo (1280) e na barra de baixo (390) — morador e
      proprietário.
   2. Conta: cada destino com UM nome só. Juntando as abas do topo, o menu da Conta no avatar, o menu lateral da Conta
      (1280) e os cartões da Conta (390), nenhum endereço aparece com dois nomes diferentes.
  As listas lidas vão nas anotações e no log (a evidência quando falha).
  Asserção alterada (E1427, menu único, Daniel 11/12): o topo de abas do computador e o menu da Conta no avatar saíram. A
  fonte única confere-se agora entre a barra de baixo do computador (no DOM, escondida) e a do celular — os mesmos 5
  destinos, nomes inteiros, sem Conta — e cada destino da barra também está no ≡ da faixa. Na prova 2, o "menu da Conta no
  avatar" dá lugar à parte da pessoa no ≡ (Conta com as suas linhas e Ajuda) e as "abas do topo", à barra de baixo.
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

async function barraEMenu(browser: import("@playwright/test").Browser, email: string) {
  const p = await entrar(browser, email, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
  const comp = barraDoPapel(p);
  await expect(comp.locator("[data-rotulo]").first()).toBeAttached({ timeout: 30_000 });
  const noComputador = (await comp.locator("[data-rotulo]").allTextContents()).map((t) => t.trim());
  const hrefsComputador = await comp.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
  const noMenu = await enderecosDoMenu(p);
  await p.keyboard.press("Escape");
  const hrefBusca = await faixa(p).getByTestId("mu-busca").getAttribute("href");
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(barraDeBaixo(p).locator("a").first()).toBeVisible({ timeout: 15_000 });
  const naBarra = (await barraDeBaixo(p).locator("[data-rotulo]").allInnerTexts()).map((t) => t.trim());
  const hrefsBarra = await barraDeBaixo(p).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
  await p.context().close();
  return { noComputador, naBarra, hrefsComputador, hrefsBarra, noMenu, hrefBusca };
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

  test("1. no máximo 5 destinos por papel, a mesma lista no computador e no celular, e todos no ≡", async ({ browser }) => {
    const menus = {
      morador: await barraEMenu(browser, morador.email),
      proprietario: await barraEMenu(browser, dono.email),
    };
    test.info().annotations.push({ type: "menus", description: JSON.stringify(menus) });
    console.log(`t542 menus ${JSON.stringify(menus)}`);
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404/E1461) a barra de baixo era a lista do topo + a
    // "Conta", com os nomes curtos. O topo de abas saiu: a barra do computador (no DOM) e a do celular são a mesma lista
    // de 5 (fonte única), com os nomes inteiros e sem a Conta; e cada destino da barra também se alcança pelo ≡.
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, todo destino
    // da barra também estava no ≡ (lista vazia de faltas). O ≡ novo não repete a barra: Buscar é a busca da faixa, e
    // Mensagens (e Interessados, do dono) moram só na barra de baixo. Agora a lista de faltas é exatamente essa, e a
    // Busca prova-se na faixa — nenhum destino da barra fica sem segunda porta além dos que o mockup tirou do ≡.
    // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): o Início do ≡ é a "Visão geral" de
    // cada grupo (/dashboard?modo=morador e /dashboard?modo=proprietario: troca o modo e abre o Início), não o /dashboard
    // seco da barra. O /dashboard entra na lista de faltas e as duas Visões gerais provam-se no ≡ — a segunda porta do Início.
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): o Início único (/dashboard) e as Mensagens (em "Mensagens e Ferramentas")
    // voltam ao ≡; ficam só na barra a Busca (na faixa) e os Interessados do dono.
    const SO_NA_BARRA: Record<string, string[]> = { morador: ["/buscar"], proprietario: ["/dashboard/leads"] };
    for (const [papel, { noComputador, naBarra, hrefsComputador, hrefsBarra, noMenu, hrefBusca }] of Object.entries(menus)) {
      expect(naBarra.length, `${papel}: abas ${JSON.stringify(naBarra)}`).toBeGreaterThan(0);
      expect(naBarra.length, `${papel}: abas ${JSON.stringify(naBarra)}`).toBeLessThanOrEqual(5);
      expect(hrefsBarra, `${papel}: a mesma lista no computador e no celular (fonte única)`).toEqual(hrefsComputador);
      expect(naBarra, `${papel}: os nomes da barra de baixo`).toEqual(noComputador);
      expect(hrefsBarra, `${papel}: sem Conta na barra`).not.toContain("/dashboard/conta");
      expect(naBarra.filter((n) => n === "Chat" || n === "Interesse" || n === "Conta"), `${papel}: nomes inteiros`).toEqual([]);
      expect(hrefsBarra.filter((h) => !noMenu.includes(h)).sort(), `${papel}: destinos da barra que o ≡ não tem`).toEqual(SO_NA_BARRA[papel]);
      expect(hrefBusca, `${papel}: a Busca na faixa`).toBe("/buscar");
      expect(noMenu, `${papel}: o Início único no ≡`).toContain("/dashboard");
      expect(noMenu.filter((h) => /[?&]modo=/.test(h)), `${papel}: nenhum ?modo= no ≡`).toEqual([]);
    }
  });

  test("2. Conta: cada destino com um nome só (barra de baixo, Conta no ≡, títulos das telas e cartões)", async ({ browser }) => {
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
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes, as abas do topo e o menu da Conta no avatar (saíram). A
    // Conta mora no ≡: juntam-se as suas linhas e o Ajuda (a parte da pessoa do menu).
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await abrirConta(page);
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, as linhas da
    // lista pessoal (Conta · Ajuda). A lista pessoal saiu: leem-se as folhas do grupo Conta aberto (os mesmos destinos
    // /dashboard de antes; a ajuda do ≡ agora é "Fale com a Viva", fora do /dashboard, e não entrava na conta).
    somar(await links(page, '[data-testid="mu-filhos-conta"]'), "Conta no ≡");
    await page.keyboard.press("Escape");
    // Asserção alterada (cura da casca da Conta, SEQ-1): antes, juntavam-se também os links do menu lateral da Conta. O
    // menu lateral saiu (nenhum, nesta tela da casca): juntam-se os títulos das telas do grupo Conta do ≡, cada um no seu
    // endereço, para o mesmo destino ter o mesmo nome no menu e no título (o ponto 2 da cura).
    await expect(page.locator("[data-conta-casca]")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("conta-menu-lateral")).toHaveCount(0);
    for (const href of ["/dashboard/conta/taxas-e-pagamentos", "/dashboard/conta/documentos-e-verificacao", "/dashboard/conta/dados-fiscais", "/dashboard/notificacoes"]) {
      await page.goto(href, { waitUntil: "domcontentloaded" });
      somar([[href, await page.getByTestId("conta-h1").innerText({ timeout: 30_000 })]], "título da tela");
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("conta-menu")).toBeVisible({ timeout: 30_000 });
    somar(await links(page, '[data-testid="conta-menu"]'), "cartões da Conta");
    // E1427: a barra de baixo (no lugar das abas do topo do computador).
    somar(await links(page, 'nav[aria-label="Navegação principal"]'), "barra de baixo");
    await page.context().close();

    const soNome = (s: string) => s.replace(/ \([^)]*\)$/, "");
    const duplos = [...nomes.entries()].filter(([, v]) => new Set([...v].map(soNome)).size > 1).map(([c, v]) => `${c}: ${[...v].join(" | ")}`);
    test.info().annotations.push({ type: "nomes-duplos", description: JSON.stringify(duplos) });
    console.log(`t542 nomes duplos ${JSON.stringify(duplos)}; destinos lidos ${nomes.size}`);
    expect(nomes.size, "nenhum destino lido (seletores do menu mudaram?)").toBeGreaterThan(3);
    expect(duplos, "destinos alcançáveis por dois nomes diferentes").toEqual([]);
  });
});
