import { test, expect, type Page, type Request } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";

/** Pista 3 — diagnóstico (só leitura) da t2 B3: o que esgota os 45 s, a página ou o ensaio? */
const CONTA = hasAccount("proprietario_pro") ? "proprietario_pro" : "proprietario";

function registrar(page: Page) {
  const t0 = Date.now();
  const linhas: string[] = [];
  const abertas = new Set<Request>();
  page.on("request", (r) => {
    abertas.add(r);
    const pf = r.headers()["next-router-prefetch"] ? " PF" : "";
    linhas.push(`+${Date.now() - t0}ms > ${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, "")}${pf}`);
  });
  const fim = (r: Request, como: string) => {
    abertas.delete(r);
    linhas.push(`+${Date.now() - t0}ms < ${como} ${r.url().replace(/^https?:\/\/[^/]+/, "")}`);
  };
  page.on("requestfinished", async (r) => fim(r, String((await r.response())?.status() ?? "?")));
  page.on("requestfailed", (r) => fim(r, `FALHOU(${r.failure()?.errorText})`));
  return { t0, linhas, abertas };
}

test.describe("P3 diag B3 @criticos", () => {
  test.describe.configure({ mode: "default" });

  test("D1 com sessão: réplica exata da B3 (networkidle)", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile(CONTA) });
    const page = await ctx.newPage();
    const reg = registrar(page);
    let erro = "";
    try {
      await page.goto("/home", { waitUntil: "networkidle", timeout: 30_000 });
    } catch (e) {
      erro = String(e).split("\n")[0];
    }
    console.log(`D1 networkidle: ${erro || "ALCANÇADO"} em ${Date.now() - reg.t0}ms; pedidos=${reg.linhas.filter((l) => l.includes(" > ")).length}`);
    console.log(`D1 abertas no fim: ${[...reg.abertas].map((r) => r.url()).join(" | ") || "nenhuma"}`);
    console.log(reg.linhas.slice(-60).join("\n"));
    await ctx.close();
  });

  test("D2 com sessão: a página aparece e o que corre depois", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile(CONTA) });
    const page = await ctx.newPage();
    const reg = registrar(page);
    await page.goto("/home", { waitUntil: "domcontentloaded" });
    const dcl = Date.now() - reg.t0;
    await expect(page.getByRole("link", { name: /Meu painel/i }).first()).toBeVisible();
    const vis = Date.now() - reg.t0;
    await expect(page.getByRole("link", { name: /^Entrar$/ })).toHaveCount(0);
    const n0 = reg.linhas.length;
    await page.waitForTimeout(15_000);
    const depois = reg.linhas.slice(n0);
    console.log(`D2 domcontentloaded=${dcl}ms; 'Meu painel' visível=${vis}ms; eventos de rede nos 15 s seguintes=${depois.length}`);
    const cont = new Map<string, number>();
    for (const l of depois.filter((x) => x.includes(" > "))) {
      const k = l.replace(/^\+\d+ms > /, "").replace(/([?&]_rsc=)[^&\s]+/, "$1*");
      cont.set(k, (cont.get(k) ?? 0) + 1);
    }
    console.log(`D2 repetidos: ${[...cont].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${v}x ${k}`).join(" || ")}`);
    console.log(depois.slice(0, 40).join("\n"));
    await ctx.close();
  });

  test("D3 com sessão, prefetch de /pedidos/novo abortado: networkidle?", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile(CONTA) });
    const page = await ctx.newPage();
    await page.route(/\/pedidos\/novo/, (r) => (r.request().headers()["next-router-prefetch"] || /_rsc=/.test(r.request().url()) ? r.abort() : r.continue()));
    const reg = registrar(page);
    let erro = "";
    try {
      await page.goto("/home", { waitUntil: "networkidle", timeout: 30_000 });
    } catch (e) {
      erro = String(e).split("\n")[0];
    }
    console.log(`D3 networkidle: ${erro || "ALCANÇADO"} em ${Date.now() - reg.t0}ms`);
    console.log(reg.linhas.slice(-30).join("\n"));
    await ctx.close();
  });

  test("D4 sem sessão (controlo): networkidle?", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const reg = registrar(page);
    let erro = "";
    try {
      await page.goto("/home", { waitUntil: "networkidle", timeout: 30_000 });
    } catch (e) {
      erro = String(e).split("\n")[0];
    }
    console.log(`D4 networkidle: ${erro || "ALCANÇADO"} em ${Date.now() - reg.t0}ms`);
    await ctx.close();
  });
});
