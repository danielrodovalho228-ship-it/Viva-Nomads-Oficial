import { test, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
// ENSAIO da Pista 3 (nunca mergear): E1315 — o que o vigia das 24 h faz hoje, por rota, com o carimbo vencido.
const senha = novaSenha(); const suf = novoSufixo(); const ids: string[] = [];
const estado = (p: Page) => p.evaluate(() => { const j = JSON.parse(localStorage.getItem("vivanomads-auth") ?? "{}"); const st = j?.state ?? {}; return { user: !!st.user, idadeMin: st.sessionStartedAt ? Math.round((Date.now() - st.sessionStartedAt) / 60000) : null, url: location.pathname + location.search }; });
test.describe("diag E1315", () => {
  test.skip(!NO_LABORATORIO, "lab");
  test.describe.configure({ timeout: 300_000 });
  test.afterAll(async () => { await apagarContas(ids); });
  for (const rota of ["/", "/buscar", "/dashboard/conta/dados"]) {
    test(`carimbo vencido em ${rota}`, async ({ browser }) => {
      const email = `diag${rota.length}.e1315.${suf}@lab.vivanomads.test`; ids.push(await criarConta({ email, nome: "Diag Sessao", role: "tenant" }, senha));
      const p = await entrar(browser, email, senha);
      await p.context().addInitScript(() => { try { if (localStorage.getItem("diag-vencer") !== "1") return; localStorage.removeItem("diag-vencer"); const j = JSON.parse(localStorage.getItem("vivanomads-auth") ?? "null"); if (!j?.state?.user) return; j.state.sessionStartedAt = Date.now() - 25 * 3600_000; localStorage.setItem("vivanomads-auth", JSON.stringify(j)); (window as unknown as { __diag: string }).__diag = "recuado"; } catch { /* */ } });
      await p.goto(rota, { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(3000);
      await p.evaluate(() => localStorage.setItem("diag-vencer", "1"));
      const ev: string[] = []; p.on("framenavigated", (f) => { if (f === p.mainFrame()) ev.push(f.url()); });
      p.on("console", (m) => { if (/auth|sess/i.test(m.text())) ev.push("console:" + m.text().slice(0, 120)); });
      await p.goto(rota, { waitUntil: "domcontentloaded" });
      console.log(`DIAG|${rota}|recuado=${await p.evaluate(() => (window as unknown as { __diag?: string }).__diag ?? "não")}`);
      for (const t of [0, 2, 5, 10, 20, 70]) { if (t) await p.waitForTimeout(t === 70 ? 50_000 : (t - [0, 2, 5, 10, 20][[0, 2, 5, 10, 20].indexOf(t) - 1]) * 1000).catch(() => {}); try { const e = await estado(p); const ck = (await p.context().cookies()).filter((c) => /auth-token/.test(c.name)).map((c) => c.name).join("+"); console.log(`DIAG|${rota}|t=${t}s|${JSON.stringify(e)}|cookies=${ck}`); } catch (x) { console.log(`DIAG|${rota}|t=${t}s|erro=${String(x).slice(0, 80)}`); } }
      console.log(`DIAG|${rota}|nav=${JSON.stringify(ev)}`);
      await p.context().close();
    });
  }
});
