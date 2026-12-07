import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
// ENSAIO Pista 3 (ORDEM-DUET-2169): onde vivem as duas cascas da Conta com o loading.tsx do #4458 e o piloto.
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.s972.${sufixo}@lab.vivanomads.test`, nome: "Sonda Casca", role: "owner" as const };
const ids: string[] = [];
test.describe("SONDA-972", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => { ids.push(await criarConta(dono, senha)); await adm().from("profiles").update({ is_teste: true }).in("id", ids); });
  test.afterAll(async () => { await apagarContas(ids); });
  const raio = (p: import("@playwright/test").Page) => p.evaluate(() => [...document.querySelectorAll('[data-testid="conta-menu-lateral"]')].map((n) => {
    const cad: string[] = []; let e: Element | null = n; let oculto = "";
    while (e && e !== document.body) { const cs = getComputedStyle(e); if (!oculto && cs.display === "none" && e !== n) oculto = `${e.tagName}${e.id ? "#" + e.id : ""}[style=${e.getAttribute("style")}]`; cad.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${e.hasAttribute("hidden") ? "[hidden]" : ""}${(e as HTMLElement).dataset.contaCasca !== undefined ? "[casca:" + (e as HTMLElement).dataset.secao + "]" : ""}`); e = e.parentElement; }
    const casca = n.closest("[data-conta-casca]"); const conteudo = casca?.querySelector(":scope > div.min-w-0");
    return { visivel: (n as HTMLElement).offsetParent !== null, ocultoPor: oculto, conteudoFilhos: conteudo?.childElementCount ?? -1, cadeia: cad.slice(0, 12).join("<") };
  }));
  for (const rota of ["/dashboard/conta/dados", "/dashboard/conta/privacidade"]) {
    test(`1280 carga dura ${rota}`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: 1280, height: 900 });
      await p.goto(rota, { waitUntil: "domcontentloaded" });
      for (const t of [0, 1000, 3000, 8000]) { await p.waitForTimeout(t ? t - (t === 1000 ? 0 : t === 3000 ? 1000 : 3000) : 0); console.log(`SONDA-972 dura ${rota} t=${t} ${JSON.stringify(await raio(p))}`); }
      await p.getByTestId("conta-menu-seguranca").first().click();
      await p.waitForURL(/seguranca/); await p.waitForTimeout(3000);
      console.log(`SONDA-972 macia ${rota}->seguranca ${JSON.stringify(await raio(p))}`);
      expect.soft(await p.getByTestId("conta-menu-lateral").count()).toBe(1);
      await p.context().close();
    });
  }
});
