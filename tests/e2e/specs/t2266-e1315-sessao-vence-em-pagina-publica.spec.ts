import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2266 — E1315 (folha do coordenador, resposta-coordenador-04-12-e1315.md; ORDEM-DUET-1820). A sessão continua a acabar às
  24 h em qualquer página; o que muda é o que acontece a seguir:
   S2: numa página pública (/, /buscar, um anúncio) a sessão termina, a página atualiza-se (pedido RSC do router.refresh)
       e não há navegação — a pessoa fica onde está, como visitante (o cabeçalho volta a "Entrar").
   S3: em /dashboard/... vai para /auth?expired=1 com redirect = a página onde estava.
   S4: depois da saída em silêncio, entrar numa área protegida mostra o aviso uma vez; na vez seguinte, já não.
   S5: sem sessionStorage (o acesso rebenta), nada rebenta: a saída em silêncio acontece; só falta o aviso.
   S6: relógio simulado — com sessão na página inicial, passam 24 h: continua na inicial como visitante; ao abrir o
       painel vai à entrada com o aviso, entra, e volta ao painel.
  As 24 h simulam-se recuando o carimbo da sessão (vivanomads-auth.sessionStartedAt) antes da carga (S2–S5), ou com o
  relógio do Playwright (S6). Contas próprias. 1280 px (o cabeçalho com "Meu painel"/"Entrar"). Só no laboratório.
  Vermelha na main 321388844 (antes da correção do E1315).
*/
const AVISO = "Sua sessão de 24h expirou. Entre novamente para continuar.";
const DIA = 24 * 60 * 60 * 1000;
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = ["s2", "s3", "s4", "s5", "s6"].map((k) => ({ k, email: `${k}.t2266.${sufixo}@lab.vivanomads.test`, nome: `Teo Sessao ${k.toUpperCase()}`, role: "tenant" as const }));
const ids: string[] = [];
const conta = (k: string) => contas.find((c) => c.k === k)!;

async function logado(browser: import("@playwright/test").Browser, k: string): Promise<Page> {
  const p = await entrar(browser, conta(k).email, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  return p;
}

/**
 * Recua o carimbo da sessão para 24 h + 5 min atrás NA PRÓXIMA CARGA. Gravar direto no localStorage perdia a corrida: a
 * página ainda aberta regravava o estado em memória por cima. Por isso o recuo faz-se num script de arranque, antes de a
 * app ler o armazenamento, comandado por uma marca de uso único (t2266-vencer) que a página viva não toca.
 */
async function vencerNaProximaCarga(p: Page) {
  if (!(p as unknown as { __t2266?: boolean }).__t2266) {
    await p.context().addInitScript((dia) => {
      try {
        if (localStorage.getItem("t2266-vencer") !== "1") return;
        localStorage.removeItem("t2266-vencer");
        const j = JSON.parse(localStorage.getItem("vivanomads-auth") ?? "null");
        if (!j?.state?.user) return;
        j.state.sessionStartedAt = Date.now() - dia - 5 * 60_000;
        localStorage.setItem("vivanomads-auth", JSON.stringify(j));
      } catch {
        /* o S5 nega o sessionStorage, não o localStorage */
      }
    }, DIA);
    (p as unknown as { __t2266?: boolean }).__t2266 = true;
  }
  await p.evaluate(() => localStorage.setItem("t2266-vencer", "1"));
}

/**
 * Carregamentos de DOCUMENTO do quadro principal a partir de agora (a carga pedida conta como a 1.ª). As navegações na
 * mesma página (history/replaceState do router.refresh) não são navegação: não entram.
 */
function vigiarNavegacoes(p: Page): string[] {
  const nav: string[] = [];
  p.on("request", (r) => {
    if (r.isNavigationRequest() && r.resourceType() === "document" && r.frame() === p.mainFrame()) nav.push(new URL(r.url()).pathname + new URL(r.url()).search);
  });
  return nav;
}

async function sessaoTerminou(p: Page, ctx: BrowserContext) {
  console.log(`T2266|cookies|${new URL(p.url()).pathname}|${(await ctx.cookies()).map((c) => c.name).join(",")}`);
  // O cookie da sessão (sb-…-auth-token, partido em .0/.1); o do PKCE (…-code-verifier) não é sessão.
  const daSessao = async () => (await ctx.cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).map((c) => c.name);
  await expect.poll(daSessao, { timeout: 15_000, message: "os cookies da sessão saem" }).toEqual([]);
  await expect.poll(() => p.evaluate(() => JSON.parse(localStorage.getItem("vivanomads-auth") ?? "{}")?.state?.user ?? null), { timeout: 15_000 }).toBeNull();
  await expect(p.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
  await expect(p.getByTestId("nav-meu-painel")).toHaveCount(0);
}

async function umAnuncio(p: Page): Promise<string> {
  await p.goto("/buscar", { waitUntil: "domcontentloaded" });
  const link = p.locator('a[href^="/imoveis/"]').first();
  await expect(link).toBeVisible({ timeout: 30_000 });
  return new URL((await link.getAttribute("href"))!, "http://x").pathname;
}

test.describe("T2266 — E1315: a sessão que vence numa página pública", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 240_000 });

  test.beforeAll(async () => {
    for (const c of contas) ids.push(await criarConta(c, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("S2: em /, /buscar e num anúncio, a sessão termina, a página atualiza-se e não há navegação", async ({ browser }) => {
    const p = await logado(browser, "s2");
    const anuncio = await umAnuncio(p);
    await p.context().close();
    // Uma entrada nova por rota: cada uma começa com a sessão viva.
    for (const rota of ["/", "/buscar", anuncio]) {
      const q = await logado(browser, "s2");
      await correrS2(q, rota);
      await q.context().close();
    }
  });

  test("S3: em /dashboard/... vai para /auth?expired=1 com redirect = a página onde estava", async ({ browser }) => {
    const p = await logado(browser, "s3");
    await p.goto("/dashboard/conta/dados", { waitUntil: "domcontentloaded" });
    await vencerNaProximaCarga(p);
    await p.goto("/dashboard/conta/dados", { waitUntil: "domcontentloaded" });
    await p.waitForURL((u) => u.pathname === "/auth", { timeout: 30_000 });
    const u = new URL(p.url());
    console.log(`T2266|S3|${u.pathname}${u.search}`);
    expect(u.searchParams.get("expired")).toBe("1");
    expect(u.searchParams.get("redirect")).toBe("/dashboard/conta/dados");
    await expect(p.getByText(AVISO)).toBeVisible({ timeout: 15_000 });
    // A sessão TERMINA (lab, main 321388844: o signOut era cortado pela navegação e a sessão seguia viva em /auth).
    await expect.poll(async () => (await p.context().cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).length, { timeout: 15_000, message: "S3: o cookie da sessão sai" }).toBe(0);
    await p.waitForTimeout(3_000);
    expect(await p.evaluate(() => JSON.parse(localStorage.getItem("vivanomads-auth") ?? "{}")?.state?.user ?? null), "S3: a entrada não volta a ter utilizador").toBeNull();
    await p.context().close();
  });

  test("S4: depois da saída em silêncio, a área protegida mostra o aviso uma vez", async ({ browser }) => {
    const p = await logado(browser, "s4");
    await p.goto("/", { waitUntil: "domcontentloaded" });
    await vencerNaProximaCarga(p);
    await p.goto("/", { waitUntil: "domcontentloaded" });
    await sessaoTerminou(p, p.context());
    expect(new URL(p.url()).pathname, "continua na página inicial").toBe("/");
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await p.waitForURL((u) => u.pathname === "/auth", { timeout: 30_000 });
    await expect(p.getByText(AVISO), "1.ª vez: o aviso").toBeVisible({ timeout: 15_000 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await p.waitForURL((u) => u.pathname === "/auth", { timeout: 30_000 });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(p.getByText(AVISO), "2.ª vez: a marca já se apagou").toHaveCount(0);
    await p.context().close();
  });

  test("S5: sem sessionStorage, nada rebenta — a saída em silêncio acontece, só falta o aviso", async ({ browser }) => {
    const p = await logado(browser, "s5");
    const erros: string[] = [];
    p.on("pageerror", (e) => erros.push(e.message));
    await p.context().addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", { configurable: true, get() { throw new DOMException("armazenamento negado (T2266 S5)", "SecurityError"); } });
    });
    await p.goto("/", { waitUntil: "domcontentloaded" });
    await vencerNaProximaCarga(p);
    const nav = vigiarNavegacoes(p);
    await p.goto("/", { waitUntil: "domcontentloaded" });
    await sessaoTerminou(p, p.context());
    await p.waitForTimeout(3_000);
    console.log(`T2266|S5|nav=${JSON.stringify(nav)}|erros=${JSON.stringify(erros)}`);
    expect(nav, "sem navegação além da carga pedida").toEqual(["/"]);
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await p.waitForURL((u) => u.pathname === "/auth", { timeout: 30_000 });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(p.getByText(AVISO), "sem armazenamento, sem aviso").toHaveCount(0);
    expect(erros.filter((m) => /T2266 S5|sessionStorage/.test(m)), "nenhum erro do armazenamento negado").toEqual([]);
    await p.context().close();
  });

  test("S6: relógio simulado — passa das 24 h na inicial, fica como visitante; o painel pede a entrada com o aviso e volta", async ({ browser }) => {
    const p = await logado(browser, "s6");
    await p.clock.install();
    await p.goto("/", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 30_000 });
    const nav = vigiarNavegacoes(p);
    await p.clock.fastForward("24:01:00");
    await sessaoTerminou(p, p.context());
    await p.clock.setSystemTime(Date.now());
    console.log(`T2266|S6|nav=${JSON.stringify(nav)}|url=${p.url()}`);
    expect(new URL(p.url()).pathname, "continua na página inicial").toBe("/");
    expect(nav.filter((n) => n.startsWith("/auth")), "não foi levada à entrada").toEqual([]);
    // "Painel": quem quer voltar ao painel abre-o.
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await p.waitForURL((u) => u.pathname === "/auth", { timeout: 30_000 });
    await expect(p.getByText(AVISO)).toBeVisible({ timeout: 15_000 });
    const destino = new URL(p.url()).searchParams.get("redirect");
    expect(destino, "o destino guardado").toBe("/dashboard");
    await p.goto(`/auth?senha=1&redirect=${encodeURIComponent(destino!)}`, { waitUntil: "domcontentloaded" });
    await p.locator('input[name="email"], input[type="email"]').first().fill(conta("s6").email);
    await p.locator('input[name="password"], input[type="password"]').first().fill(senha);
    await p.locator("form").getByRole("button", { name: /^entrar$/i }).click();
    await p.waitForURL((u) => u.pathname.startsWith("/dashboard"), { timeout: 30_000 });
    await p.context().close();
  });
});

async function correrS2(p: Page, rota: string) {
  await p.goto(rota, { waitUntil: "domcontentloaded" });
  await expect(p.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 30_000 });
  await vencerNaProximaCarga(p);
  const rsc: string[] = [];
  p.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname === new URL(rota, "http://x").pathname && (r.headers()["rsc"] === "1" || u.searchParams.has("_rsc"))) rsc.push(u.pathname);
  });
  const nav = vigiarNavegacoes(p);
  await p.goto(rota, { waitUntil: "domcontentloaded" });
  await sessaoTerminou(p, p.context());
  await p.waitForTimeout(3_000);
  console.log(`T2266|S2|${rota}|nav=${JSON.stringify(nav)}|rsc=${rsc.length}`);
  expect(new URL(p.url()).pathname, `${rota}: continua onde estava`).toBe(new URL(rota, "http://x").pathname);
  expect(nav.length, `${rota}: sem navegação além da carga pedida`).toBe(1);
  expect(rsc.length, `${rota}: a página atualiza-se (router.refresh)`).toBeGreaterThan(0);
}
