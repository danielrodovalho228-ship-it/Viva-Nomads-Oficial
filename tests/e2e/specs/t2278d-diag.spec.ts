import { test, type Page } from "@playwright/test";
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
async function sonda(page: Page) {
  await page.evaluate(() => {
    const w = window as any; w.__log = []; const t0 = performance.now();
    const loc = document.getElementById("localizacao")!;
    const vg = document.getElementById("visao-geral")!;
    const filhos = () => [...vg.parentElement!.children].filter((c) => c.compareDocumentPosition(loc) & Node.DOCUMENT_POSITION_FOLLOWING).map((c) => `${c.id || c.tagName + "." + (c.className + "").slice(0, 20)}:${Math.round(c.getBoundingClientRect().height)}`).join(",");
    w.__marca = (o: string) => w.__log.push(`${Math.round(performance.now() - t0)} ${o} y=${scrollY} sec=${loc.getBoundingClientRect().top.toFixed(1)} H=${document.documentElement.scrollHeight}`);
    addEventListener("scroll", () => w.__marca("scroll"), { passive: true });
    new ResizeObserver(() => w.__marca("resize[" + filhos() + "]")).observe(vg);
    for (const c of [...vg.parentElement!.children]) new ResizeObserver(() => w.__marca("rz " + (c.id || c.tagName))).observe(c);
    w.__marca("inicio " + filhos());
    const orig = window.scrollTo.bind(window);
    (window as any).scrollTo = (...a: any[]) => { const nav = document.querySelector('[data-testid="nav-secoes"]')!.getBoundingClientRect().bottom; w.__marca(`scrollTo(${JSON.stringify(a)}) navFundo=${nav}`); (orig as any)(...a); w.__marca("depois scrollTo"); };
    for (const ev of ["wheel", "touchstart", "keydown", "pointerdown", "mousedown"]) addEventListener(ev, () => w.__marca("EV " + ev), { capture: true, passive: true });
  });
}
for (const modo of ["site", "app"] as const)
  test(`diag ${modo}`, async ({ page, context, baseURL }) => {
    if (modo === "app") await context.addCookies([{ name: "vn_app", value: "1", url: baseURL ?? "http://localhost:3000" }]);
    await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    await page.getByTestId("nav-secoes").waitFor();
    await page.evaluate(() => window.scrollTo(0, document.getElementById("localizacao")!.getBoundingClientRect().top + scrollY - 300));
    await page.waitForTimeout(400);
    await sonda(page);
    await page.evaluate(() => (window as any).__marca("clique"));
    await page.locator('[data-testid="nav-secoes"] a[href="#localizacao"]').click();
    await page.waitForTimeout(1600);
    const abas = await page.evaluate(() => document.querySelector('[data-testid="nav-secoes"]')!.getBoundingClientRect().bottom);
    const log = await page.evaluate(() => (window as any).__log as string[]);
    const fim = log.filter((l) => / scroll /.test(l)).pop();
    console.log(`DIAG ${modo} abasFundo=${abas} ${fim}\n  ` + log.join("\n  "));
  });
