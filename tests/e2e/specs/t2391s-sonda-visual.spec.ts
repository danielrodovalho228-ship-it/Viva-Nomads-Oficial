import { test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/* Sonda da Pista 3 (ordem 2391): varredura visual das superfícies 2–4 (página inicial, busca, anúncio). Só mede e
   escreve "SONDA2391 …"; não falha. A trava com exceções nasce destes achados. */
test.use({ storageState: { cookies: [], origins: [] } });

async function medir(page: Page, rotulo: string) {
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
  // rola até o fim e volta, para as imagens preguiçosas carregarem
  await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const vis = (e: Element) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0 && !e.closest("[aria-hidden=true]"); };
    const nome = (e: Element) => { const h = e as HTMLElement; const t = h.dataset.testid ? `[data-testid=${h.dataset.testid}]` : h.id ? `#${h.id}` : ""; return `${e.tagName.toLowerCase()}${t}${(h.textContent || h.getAttribute("aria-label") || (h as HTMLImageElement).alt || "").trim().slice(0, 40).replace(/\s+/g, " ") ? ` "${(h.textContent || h.getAttribute("aria-label") || (h as HTMLImageElement).alt || "").trim().slice(0, 40).replace(/\s+/g, " ")}"` : ""}`; };
    const W = window.innerWidth;
    const lateral = document.documentElement.scrollWidth - W;
    const largos = [...document.querySelectorAll("body *")].filter(vis).filter((e) => { const b = e.getBoundingClientRect(); return b.right > W + 1 && !e.closest("[style*=overflow], .overflow-x-auto, .overflow-x-scroll, .overflow-hidden, .snap-x"); }).slice(0, 6).map(nome);
    const imgs = [...document.querySelectorAll("img")];
    const quebradas = imgs.filter((i) => i.complete && i.naturalWidth === 0 && vis(i)).map((i) => `${nome(i)} src=${(i.currentSrc || i.src).slice(0, 90)}`);
    const semAlt = imgs.filter((i) => vis(i) && !i.hasAttribute("alt")).map(nome);
    const cartoes = [...document.querySelectorAll("[data-testid=card-resultado], [data-testid*=card], article")].filter(vis);
    const cartaoSemFoto = cartoes.filter((c) => { const i = c.querySelector("img"); return !i || (i.complete && i.naturalWidth === 0); }).slice(0, 6).map(nome);
    const cortados = [...document.querySelectorAll("h1,h2,h3,h4,p,a,button,span,label,li")].filter(vis).filter((e) => {
      const s = getComputedStyle(e); const h = e as HTMLElement;
      if (s.textOverflow === "ellipsis" || s.webkitLineClamp !== "none" && s.webkitLineClamp !== "" ) return false;
      const corta = (s.overflow === "hidden" || s.overflowX === "hidden" || s.overflowY === "hidden");
      return corta && (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 2) && (h.textContent || "").trim().length > 0 && h.children.length === 0;
    }).slice(0, 8).map(nome);
    const interativos = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, [role=button]")].filter(vis);
    const tapados = interativos.filter((e) => { const b = e.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2; if (x < 0 || y < 0 || x > W || y > window.innerHeight) return false; const t = document.elementFromPoint(x, y); return t && t !== e && !e.contains(t) && !t.contains(e) && !(e as HTMLElement).closest("label")?.contains(t); }).slice(0, 8).map((e) => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)!; return `${nome(e)} sob ${nome(t)}`; });
    const pequenos = W <= 400 ? interativos.filter((e) => { const b = e.getBoundingClientRect(); return b.height < 44 && b.width < 44 || (b.height < 44 && (e.tagName === "BUTTON" || e.getAttribute("role") === "button" || e.tagName === "INPUT" || e.tagName === "SELECT")); }).slice(0, 12).map((e) => { const b = e.getBoundingClientRect(); return `${nome(e)} ${Math.round(b.width)}×${Math.round(b.height)}`; }) : [];
    return { lateral, largos, quebradas, semAlt, cartaoSemFoto, cortados, tapados, pequenos, url: location.pathname };
  });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const axe = violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => `${v.id}(${v.impact})×${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  console.log(`SONDA2391 ${rotulo} ${m.url} ${JSON.stringify({ ...m, axe })}`);
}

for (const largura of [390, 768, 1280]) {
  test(`sonda 2391 a ${largura}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : largura === 768 ? 1024 : 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await medir(page, `inicio-${largura}`);
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await page.locator("[data-testid=card-resultado]").first().waitFor({ timeout: 30_000 }).catch(() => {});
    await medir(page, `busca-${largura}`);
    const href = await page.locator("[data-testid=card-resultado] a[href*='/imoveis/'], a[href*='/imovel/']").first().getAttribute("href").catch(() => null);
    console.log(`SONDA2391 anuncio-href ${href}`);
    if (href) { await page.goto(href, { waitUntil: "domcontentloaded" }); await medir(page, `anuncio-${largura}`); }
  });
}
