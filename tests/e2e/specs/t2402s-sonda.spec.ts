import { test, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/* Sonda da Pista 3 (ordem 2402): só mede e escreve "SONDA …"; não falha. */
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  morador: { email: `mor.s2402.${sufixo}@lab.vivanomads.test`, nome: "Sonda Morador", role: "tenant" as const },
  dono: { email: `dono.s2402.${sufixo}@lab.vivanomads.test`, nome: "Sonda Dono", role: "owner" as const },
};
const ids: Record<string, string> = {};
const ABAS = ["/dashboard/locacoes", "/dashboard/contratos", "/dashboard/solicitacoes", "/dashboard/servicos", "/dashboard/visitas"];
const FLUXO: Record<string, string[]> = {
  morador: ["/dashboard/pedidos/novo", "/dashboard/comparar", "/dashboard/indicacoes", "/dashboard/carteira", "/dashboard/reembolsos"],
  dono: ["/dashboard/orcamentos/nova", "/dashboard/ferramentas", "/dashboard/respostas-rapidas", "/dashboard/agenda", "/dashboard/simulador", "/dashboard/viabilidade"],
};

async function comoApp(browser: Browser, p: Page): Promise<Page> {
  const estado = await p.context().storageState();
  const ctx = await browser.newContext({ storageState: estado, viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile VivaNomadsApp/1.0 (expo)" });
  return ctx.newPage();
}
async function medir(p: Page, rota: string, modo: string) {
  await p.goto(rota, { waitUntil: "domcontentloaded" }).catch(() => {});
  await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const vis = (e: Element) => { const b = (e as HTMLElement).getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const cab = [...document.querySelectorAll("header.app-only-flex")].find(vis) as HTMLElement | undefined;
    const h1 = [...document.querySelectorAll("main h1, h1")].filter(vis).map((e) => (e.textContent || "").trim());
    const seta = cab ? [...cab.querySelectorAll("button[aria-label='Voltar']")].filter(vis).length : 0;
    const vp = [...document.querySelectorAll("[data-testid='voltar-painel']")].filter(vis).length;
    const outros = [...document.querySelectorAll("main a, main button")].filter(vis).map((e) => (e.textContent || "").trim()).filter((t) => /^(←|‹)|^Voltar\b/.test(t) && !/^← Voltar$/.test(t));
    const subabas = [...document.querySelectorAll("main nav a, [data-testid^='subaba'] a, [data-testid^='subaba']")].filter(vis).map((e) => (e.textContent || "").trim()).filter(Boolean).slice(0, 8);
    return { cab: cab ? (cab.querySelector("p")?.textContent || "").trim() : null, h1, seta, vp, outros, subabas, url: location.pathname };
  });
  console.log(`SONDA ${modo} ${rota} -> ${r.url} | cab=${JSON.stringify(r.cab)} h1=${JSON.stringify(r.h1)} seta=${r.seta} voltarPainel=${r.vp} outros=${JSON.stringify(r.outros)} subabas=${JSON.stringify(r.subabas)}`);
}

test.describe("S2402 sonda", () => {
  test.skip(!NO_LABORATORIO, "lab");
  test.describe.configure({ mode: "serial", timeout: 600_000 });
  test.beforeAll(async () => {
    ids.morador = await criarConta(contas.morador, senha);
    ids.dono = await criarConta(contas.dono, senha);
    await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", ids.morador);
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
  });
  test.afterAll(async () => { await apagarContas(Object.values(ids)); });
  for (const papel of ["morador", "dono"] as const) {
    test(`${papel}: abas e fluxos, app 390 e site 1280`, async ({ browser }) => {
      const site = await entrar(browser, contas[papel].email, senha);
      await site.setViewportSize({ width: 1280, height: 900 });
      for (const r of [...ABAS, ...FLUXO[papel]]) await medir(site, r, `${papel}-1280`);
      await site.setViewportSize({ width: 390, height: 844 });
      for (const r of ABAS) await medir(site, r, `${papel}-390`);
      const app = await comoApp(browser, site);
      for (const r of [...ABAS, ...FLUXO[papel]]) await medir(app, r, `${papel}-app390`);
      await app.context().close();
      await site.context().close();
    });
  }
});
