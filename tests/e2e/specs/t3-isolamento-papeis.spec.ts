import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { abrirMenu, barraDeBaixo, enderecosDoMenu, faixa } from "../fixtures/menu-unico";

/**
 * (Lab 36acdb3: as 3 falhas eram timeout de 45 s/240 s em goto("/dashboard", networkidle) — o painel
 * mantém conexões abertas e a rede nunca "silencia". Troca: domcontentloaded + espera explícita do menu.)
 *
 * T3 — ISOLAMENTO DE PAPÉIS E PÁGINAS INTERNAS (@criticos).
 * Não-admin não vê nem alcança área de admin; páginas internas (deck dos sócios)
 * ficam atrás do código dos sócios (porta única, SEM exceção para admin) +
 * noindex. Menu do proprietário (E1427, o menu único): os grupos na ordem, e cada destino do menu
 * abrindo DENTRO da casca (a faixa presente).
 */

// E1427: as páginas públicas (fora da casca) e o assistente do anúncio (tela cheia, sem casca) não contam.
const FORA_DA_CASCA = ["/buscar", "/pedidos/novo", "/dashboard/imoveis/novo"];
// A barra de baixo do dono (celular): os botões de trabalho, na ordem (fonte única config/abas-painel.ts).
// Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
// ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
const OWNER_MENU = ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"];
// Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, o trabalho na ordem v3.1
// (Início, Meus imóveis, Contratos e dinheiro, Mensagens, Ferramentas, Minha moradia). Agora a lista inteira do mockup, na
// ordem, com Sair no fim. "Editar anúncio" só aparece com UM anúncio (depende da conta de teste) e sai da comparação.
// Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Editar anúncio" aparece para todo proprietário
// (/dashboard/imoveis/editar, tela 6) e entra na comparação; Fale, Avalie e Configurações caem nas telas 15, 16 e 17.
// ASSERÇÃO ALTERADA (E1487, v3.1 do coordenador, 14/12): Início único; os grupos do proprietário lidos da lista única
// (Minha moradia, Meus imóveis, Contratos e dinheiro, Mensagens e Ferramentas); Conta e Ajuda; Sair por fim. Os itens
// soltos de 12/12 (Pedidos de moradia, Editar anúncio, Meus imóveis, Favoritos, Buscas, Anuncie, Fale, Avalie,
// Configurações) moram agora dentro dos grupos.
// ASSERÇÃO ALTERADA (E1487, emenda variante A, Daniel 15/12): o menu do proprietário, no modo dele, mostra os grupos do
// modo e os comuns — sem Minha moradia (que é do modo morador, a um toque no seletor de modo).
const ORDEM_DO_MENU = [
  "mu-item:/dashboard",
  "mu-grupo-imoveis",
  "mu-grupo-dinheiro",
  "mu-grupo-mensagens-ferramentas",
  "mu-grupo-conta",
  "mu-grupo-ajuda",
  "mu-sair",
];

// E595/E596 (05/11): /socios e /decisao foram eliminadas (o acesso direto redireciona — t908).
const PAGINAS_INTERNAS = ["/simulacao", "/roi", "/modelodenegocio"];

test.describe("T3 — Não-admin (proprietário) @criticos", () => {
  test.use({ storageState: authFile("proprietario") });

  test("itens Admin/Moderar ausentes do DOM e rota /admin bloqueada", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible(); // a casca carregou (sem isso, "não contém" passaria no vazio)
    const painel = await abrirMenu(page);
    await expect(painel.getByTestId("mu-lista")).toBeVisible(); // E1427 atualizado: uma lista só (antes, mu-lista-trabalho)
    await expect(painel).not.toContainText(/Admin|Moderar|Área da equipe/);
    // Não-admin recebe 404 de verdade (a área de admin não revela que existe): sem redirect, a URL fica em /admin.
    const resposta = await page.goto("/admin", { waitUntil: "domcontentloaded" });
    expect(resposta?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Administração" })).toHaveCount(0);
  });

  test("páginas internas pedem o código dos sócios (redirect)", async ({ page }) => {
    for (const rota of PAGINAS_INTERNAS) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      await expect(page, `esperava redirect fora de ${rota}`).not.toHaveURL(new RegExp(`${rota}$`));
      const url = new URL(page.url());
      expect(url.pathname).toBe("/acesso-socios");
      expect(url.searchParams.get("next")).toBe(rota);
    }
  });

  test("menu do proprietário: a barra de baixo e o menu, na ordem (E1427)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(barraDeBaixo(page).locator("[data-rotulo]")).toHaveText(OWNER_MENU, { timeout: 30_000 });
    await page.setViewportSize({ width: 1280, height: 900 });
    const painel = await abrirMenu(page);
    const ordem = await painel.getByTestId("mu-lista").locator(":scope > li > :first-child").evaluateAll((els) =>
      els.map((e) => (e.getAttribute("data-testid") === "mu-item" ? `mu-item:${e.getAttribute("data-href")}` : e.getAttribute("data-testid")!)),
    );
    expect(ordem).toEqual(ORDEM_DO_MENU);
  });

  test("cada destino do menu abre dentro da casca (faixa presente)", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    const hrefs = await enderecosDoMenu(page);
    expect(hrefs.length).toBeGreaterThanOrEqual(20); // os itens da lista + as folhas dos grupos (E1427 atualizado)
    // E1427 atualizado: "Avalie o aplicativo" leva à loja (fora do site, noutra aba) e não conta.
    // Asserção alterada (E1427 produção): agora a tela 16 é do site; nenhum endereço de fora no menu.
    expect(hrefs.filter((h) => /^https?:/.test(h))).toEqual([]);
    const doSite = hrefs;
    for (const href of doSite.filter((h) => !FORA_DA_CASCA.includes(h.split(/[?#]/)[0]))) {
      await page.goto(href, { waitUntil: "domcontentloaded" });
      await expect(faixa(page), `casca ausente em ${href}`).toBeVisible();
    }
  });
});

test.describe("T3 — Internas: só com o código, e noindex @criticos", () => {
  test.use({ storageState: authFile("admin") });

  test("admin sem o código também é barrado (porta única)", async ({ page }) => {
    await page.goto("/simulacao", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/acesso-socios\?next=%2Fsimulacao/);
  });

  test("com o código dos sócios, as internas abrem e são noindex", async ({ page }) => {
    const codigo = process.env.SOCIOS_ACCESS_CODE;
    test.skip(!codigo, "SOCIOS_ACCESS_CODE não definido neste ambiente");
    await page.goto("/acesso-socios?next=%2Fsimulacao", { waitUntil: "domcontentloaded" });
    await page.locator('input[name="codigo"]').fill(codigo!);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/simulacao$/);
    for (const rota of PAGINAS_INTERNAS) {
      const resp = await page.goto(rota, { waitUntil: "domcontentloaded" });
      await expect(page, `com o código deveria abrir ${rota}`).toHaveURL(new RegExp(`${rota}$`));
      // noindex vem do metadata da página e/ou do header X-Robots-Tag (proxy).
      const meta = await page.locator('meta[name="robots"]').getAttribute("content").catch(() => null);
      const header = resp?.headers()["x-robots-tag"] ?? "";
      expect(`${meta ?? ""} ${header}`.toLowerCase(), `noindex ausente em ${rota}`).toContain("noindex");
    }
  });
});
