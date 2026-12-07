import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  SONDA Pista 3 (ORDEM-DUET-2163, E972) — só em ramo de ensaio. Amostra, a cada mutação e a cada quadro, EM TODOS os
  documentos da navegação (sessionStorage), três coisas: o esqueleto da ROTA (loading.tsx do painel: role=status
  aria-label="Carregando"), qualquer bloco .animate-pulse visível, e o esqueleto da PRÉVIA (espelho-carregando, o único
  que a t1666 olha). Entradas: /dashboard/conta e /dashboard/conta/perfil; com e sem o cookie da largura (vn-tela).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.s972.${sufixo}@lab.vivanomads.test`, nome: "Mara Sonda", role: "tenant" as const };
const dono = { email: `dono.s972.${sufixo}@lab.vivanomads.test`, nome: "Davi Sonda", role: "owner" as const };
const ids: { morador?: string; dono?: string } = {};
const SAIDA = "tests/laboratorio/saida/e972";

async function amostrar(page: Page) {
  await page.addInitScript(() => {
    const t0 = performance.timeOrigin;
    const vis = (e: Element) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
    let ultimo = "";
    const ver = () => {
      const ag = [...document.querySelectorAll('[data-testid="auth-guard-carregando"]')].some(vis) ? 1 : 0;
      const ld = [...document.querySelectorAll('[role="status"][aria-label="Carregando"]')].some((e) => vis(e) && !e.closest('[data-testid="auth-guard-carregando"]')) ? 1 : 0;
      const casca = [...document.querySelectorAll('[data-testid="barra-lateral"], [data-testid="topo-celular"]')].some(vis) ? 1 : 0;
      const rota = ag ? 2 : ld;
      const pulse = [...document.querySelectorAll(".animate-pulse")].filter(vis).length;
      const espCarr = [...document.querySelectorAll('[data-testid="espelho-carregando"]')].some(vis) ? 1 : 0;
      const papel = [...document.querySelectorAll('[data-testid="espelho-papel"]')].find(vis)?.getAttribute("data-papel") ?? "-";
      const h1 = (document.querySelector("main h1")?.textContent ?? "").trim().slice(0, 20);
      const chave = `${location.pathname}|${rota}|${pulse}|${espCarr}|${papel}|${h1}|${casca}`;
      if (chave === ultimo) return;
      ultimo = chave;
      try {
        const a = JSON.parse(sessionStorage.getItem("__s972") ?? "[]");
        a.push(`${Math.round(t0 + performance.now())}|${chave}`);
        sessionStorage.setItem("__s972", JSON.stringify(a));
      } catch {}
    };
    new MutationObserver(ver).observe(document, { childList: true, subtree: true, attributes: true });
    const q = () => {
      ver();
      requestAnimationFrame(q);
    };
    q();
  });
}

test.describe("SONDA E972 — /dashboard/conta em esqueleto", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });
  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
    await criarImovelPronto(ids.dono, `Studio sonda ${sufixo}`, { ativo: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.morador, ids.dono]);
  });

  for (const largura of [1280, 390]) {
    for (const c of [{ quem: "dono", conta: dono }]) {
      for (const entrada of ["/dashboard/conta", "/dashboard/conta/perfil"]) {
        for (const cookie of ["com-store", "sem-store"]) {
          const nome = `${largura}-${c.quem}-${entrada.replace(/\//g, "_")}-${cookie}`;
          test(nome, async ({ page, context }) => {
            await page.setViewportSize({ width: largura, height: 900 });
            await entrarNaPagina(page, c.conta.email, senha);
            await page.goto("/dashboard", { waitUntil: "load" });
            await page.waitForTimeout(800);
            // sem-store: a sessão segue nos cookies, mas o navegador não tem o usuário guardado (robô de ronda, perfil novo).
            if (cookie === "sem-store") await page.evaluate(() => localStorage.removeItem("vivanomads-auth"));
            const temCookie = (await context.cookies()).find((k) => k.name === "vn-tela")?.value ?? "(nenhum)";
            await page.evaluate(() => sessionStorage.removeItem("__s972")).catch(() => {});
            await amostrar(page);
            mkdirSync(SAIDA, { recursive: true });
            const ini = Date.now();
            const nav = page.goto(entrada, { waitUntil: "commit" });
            const fotos: string[] = [];
            for (let i = 0; i < 14; i++) {
              await page.waitForTimeout(i === 0 ? 50 : 200);
              const f = `${SAIDA}/${nome}-${String(i).padStart(2, "0")}.png`;
              await page.screenshot({ path: f, fullPage: false }).catch(() => {});
              fotos.push(f);
            }
            await nav.catch(() => {});
            await page.waitForTimeout(1500);
            const linhas: string[] = await page.evaluate(() => JSON.parse(sessionStorage.getItem("__s972") ?? "[]"));
            const pts = linhas.map((l) => {
              const [t, path, rota, pulse, esp, papel, h1, casca] = l.split("|");
              return { t: Number(t) - ini, path, ag: rota === "2", rota: rota === "1", pulse: Number(pulse), esp: esp === "1", papel, h1, casca: casca === "1" };
            });
            // Duração (ms) com o esqueleto da rota visível e com blocos cinzentos (pulse) visíveis.
            const dur = (f: (p: (typeof pts)[number]) => boolean) => {
              let s = 0;
              for (let i = 0; i < pts.length - 1; i++) if (f(pts[i])) s += pts[i + 1].t - pts[i].t;
              return s;
            };
            const resumo = {
              nome,
              cookieAntes: temCookie,
              mudancas: pts.length,
              urls: [...new Set(pts.map((p) => p.path))],
              msEsqueletoRota: dur((p) => p.rota),
              msAuthGuardPaginaInteira: dur((p) => p.ag),
              msCascaVisivelComEsqueleto: dur((p) => (p.ag || p.rota) && p.casca),
              msComPulse: dur((p) => p.pulse > 0),
              maxPulse: Math.max(0, ...pts.map((p) => p.pulse)),
              amostrasEspelhoCarregando: pts.filter((p) => p.esp).length,
              papelFinal: pts.at(-1)?.papel,
              primeiroPapelEm: pts.find((p) => p.papel !== "-")?.t ?? null,
            };
            console.log("SONDA-E972 " + JSON.stringify(resumo));
            console.log("SONDA-E972-LINHA " + nome + " " + pts.map((p) => `${p.t}:${p.path.replace("/dashboard/conta", "C")}:ag${+p.ag}:r${+p.rota}:c${+p.casca}:p${p.pulse}:e${+p.esp}:${p.papel}`).join(" "));
            await test.info().attach("resumo", { body: JSON.stringify({ resumo, pts }, null, 1), contentType: "application/json" });
            expect.soft(resumo.msAuthGuardPaginaInteira, `${nome}: ms com a PÁGINA INTEIRA em esqueleto (AuthGuard)`).toBe(0);
            expect.soft(resumo.msEsqueletoRota, `${nome}: ms com o esqueleto da ROTA (loading.tsx) visível`).toBe(0);
            expect.soft(resumo.amostrasEspelhoCarregando, `${nome}: amostras com espelho-carregando (critério da t1666)`).toBe(0);
          });
        }
      }
    }
  }
});
