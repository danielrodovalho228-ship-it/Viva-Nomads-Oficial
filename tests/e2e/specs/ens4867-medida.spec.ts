import { test, type Browser, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import { authFile } from "../fixtures/auth";

/*
  Ensaio da Pista 3 ao #4867 (pré-carregamento só com intenção no painel). Medida própria, não a da Code 2.
  VARIANTE (antes|depois) e VOLTA vêm do workflow. Cada linha de resultado começa por "[ens4867]".
  1. Ao abrir cada tela (morador, 390 px, toque, sem interação, 4 s): pré-carregamentos vistos no navegador e pedidos
     ao Supabase vistos no kong (GET /auth/v1/user = pergunta ao login; total = todos os pedidos).
  2. Troca de área pela barra de baixo: do toque até ao <h1> novo visível. 1 aquecimento + 5 medidas, mediana.
     "toque" = tap; "intencao" = touchstart, 250 ms, tap. Latência 0 e 130 ms (CDP).
*/
const V = process.env.VARIANTE ?? "?";
const VOLTA = process.env.VOLTA ?? "?";
const CEL = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } as const;
const log = (s: string) => console.log(`[ens4867] ${V} v${VOLTA} ${s}`);
const mediana = (xs: number[]) => { const o = [...xs].sort((a, b) => a - b); return o[Math.floor(o.length / 2)]; };

function kong(desde: number): { user: number; total: number } {
  try {
    const nome = execSync(`docker ps --format '{{.Names}}' | grep -m1 kong`).toString().trim();
    const linhas = execSync(`docker logs --since ${Math.floor(desde / 1000)} ${nome} 2>&1`, { maxBuffer: 64 << 20 }).toString().split("\n");
    const dentro = linhas.filter((l) => /"(GET|POST|PATCH|PUT|DELETE|HEAD) \//.test(l));
    return { user: dentro.filter((l) => /"GET \/auth\/v1\/user/.test(l)).length, total: dentro.length };
  } catch (e) {
    log(`kong ilegível: ${(e as Error).message.split("\n")[0]}`);
    return { user: -1, total: -1 };
  }
}

async function contexto(browser: Browser) {
  return browser.newContext({ ...CEL, storageState: authFile("inquilino"), baseURL: process.env.TESTES_BASE_URL });
}

async function abas(page: Page): Promise<{ rotulo: string; href: string }[]> {
  const nav = page.locator('nav[aria-label="Navegação principal"]').filter({ visible: true }).first();
  await nav.waitFor({ state: "visible", timeout: 20_000 });
  return nav.locator("a[href]").evaluateAll((as) => as.map((a) => ({ rotulo: (a.textContent ?? "").trim(), href: new URL((a as HTMLAnchorElement).href).pathname })));
}

test.describe.configure({ mode: "serial" });

test("1. pré-carregamentos e perguntas ao login ao abrir cada tela", async ({ browser }) => {
  test.setTimeout(600_000);
  const ctx0 = await contexto(browser);
  const p0 = await ctx0.newPage();
  await p0.goto("/dashboard", { waitUntil: "load" });
  const lista = await abas(p0);
  log(`abas: ${JSON.stringify(lista)}`);
  await ctx0.close();
  const telas = [...new Set(["/dashboard", "/dashboard/pedidos", "/dashboard/mensagens", "/dashboard/conta", ...lista.map((a) => a.href).filter((h) => h.startsWith("/dashboard"))])];
  for (const tela of telas) {
    const r: { pre: number; user: number; total: number; final: string }[] = [];
    for (let i = 0; i < 4; i++) {
      const ctx = await contexto(browser);
      const page = await ctx.newPage();
      let pre = 0;
      page.on("request", (q) => { const h = q.headers(); if (h["next-router-prefetch"] || h["next-router-segment-prefetch"]) pre++; });
      await new Promise((ok) => setTimeout(ok, 1100));
      const t0 = Date.now();
      await page.goto(tela, { waitUntil: "load" });
      await page.waitForTimeout(4000);
      const final = new URL(page.url()).pathname;
      await ctx.close();
      await new Promise((ok) => setTimeout(ok, 1500));
      const k = kong(t0);
      if (i > 0) r.push({ pre, ...k, final }); // a 1.ª é aquecimento
    }
    log(`abrir ${tela} → ${r[0].final}: prefetch=${mediana(r.map((x) => x.pre))} getUser=${mediana(r.map((x) => x.user))} supabase=${mediana(r.map((x) => x.total))} (cada: ${r.map((x) => `${x.pre}/${x.user}/${x.total}`).join(" ")})`);
  }
});

test("2. troca de área pela barra de baixo", async ({ browser }) => {
  test.setTimeout(1_500_000);
  for (const lat of [0, 130]) {
    for (const modo of ["toque", "intencao"] as const) {
      const ctx = await contexto(browser);
      const page = await ctx.newPage();
      if (lat) {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: lat, downloadThroughput: -1, uploadThroughput: -1 });
      }
      await page.goto("/dashboard", { waitUntil: "load" });
      const lista = (await abas(page)).filter((a) => a.href.startsWith("/dashboard"));
      for (const alvo of lista) {
        await page.goto(alvo.href, { waitUntil: "load" });
        const final = new URL(page.url()).pathname; // a aba pode redirecionar (Estadia sem contrato → /dashboard)
        const origem = final === "/dashboard" ? (lista.find((a) => a.href !== "/dashboard" && a.href !== alvo.href)?.href ?? "/dashboard/pedidos") : "/dashboard";
        const tempos: number[] = [];
        for (let i = 0; i < 6; i++) {
          await page.goto(origem, { waitUntil: "load" });
          await page.waitForTimeout(2500);
          const antes = await page.locator("h1").filter({ visible: true }).first().textContent({ timeout: 10_000 }).catch(() => "");
          const link = page.locator('nav[aria-label="Navegação principal"]').filter({ visible: true }).first().locator(`a[href="${alvo.href}"]`).first();
          const caixa = await link.boundingBox();
          if (!caixa) throw new Error(`sem a aba ${alvo.href}`);
          const x = caixa.x + caixa.width / 2, y = caixa.y + caixa.height / 2;
          let t0: number;
          if (modo === "intencao") {
            await link.dispatchEvent("touchstart");
            await page.waitForTimeout(250);
          }
          t0 = Date.now();
          await page.touchscreen.tap(x, y);
          await page.waitForFunction(
            ({ destino, antes }) => {
              if (location.pathname !== destino) return false;
              return [...document.querySelectorAll("h1")].some((h) => (h as HTMLElement).offsetParent !== null && (h.textContent ?? "").trim() !== "" && (h.textContent ?? "").trim() !== (antes ?? "").trim());
            },
            { destino: final, antes },
            { timeout: 20_000, polling: "raf" },
          );
          const ms = Date.now() - t0;
          if (i > 0) tempos.push(ms);
        }
        log(`troca lat=${lat} ${modo} ${origem} → ${alvo.href}${final !== alvo.href ? `→${final}` : ""} (${alvo.rotulo}): mediana=${mediana(tempos)} ms (cada: ${tempos.join(" ")})`);
      }
      await ctx.close();
    }
  }
});
