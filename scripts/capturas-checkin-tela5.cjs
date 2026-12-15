#!/usr/bin/env node
/* Gera docs/capturas/checkin-tela5 a partir do mockup (ver o LEIA-ME dessa pasta). */
// Gera as capturas de referência da tela 5 a partir do mockup, com a Inter da casa.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- script solto de Node (CommonJS), fora da app
const { chromium } = require("playwright");
const [mockDir, fontDir, outDir] = process.argv.slice(2);
const css = [400,500,600,700,800].map(w=>`@font-face{font-family:InterRef;font-weight:${w};src:url("file://${fontDir}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("")+
  `body,body *{font-family:InterRef !important} .im{background-image:none !important;background:#eef2ef !important}`;
(async () => {
  const b = await chromium.launch();
  for (const [f, w, sel] of [["celular", 390, ".main"], ["desktop", 1280, ".wrap"]]) {
    const p = await b.newPage({ viewport: { width: w, height: 1000 }, deviceScaleFactor: 1 });
    await p.goto(`file://${mockDir}/${f}.html`);
    await p.addStyleTag({ content: css });
    if (f === "celular") await p.addStyleTag({ content: "body{padding:0 !important} .ph{width:390px !important;border-radius:0 !important}" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const frac = await p.evaluate((sel) => { const el = [...document.querySelectorAll(sel)].find(e => e.innerText.includes("O item contestado")); const y = el.getBoundingClientRect().y + scrollY; return y - Math.floor(y); }, sel);
    if (frac > 0) await p.addStyleTag({ content: `html{padding-top:${1 - frac}px}` });
    await p.waitForTimeout(100);
    const box = await p.evaluate((sel) => {
      const el = [...document.querySelectorAll(sel)].find(e => e.innerText.includes("O item contestado"));
      const r = el.getBoundingClientRect();
      const note = el.lastElementChild.getBoundingClientRect();
      const padB = parseFloat(getComputedStyle(el).paddingBottom);
      const ims = [...el.querySelectorAll(".im")].map(i => { const q = i.getBoundingClientRect(); return { x: q.x - r.x, y: q.y - r.y, w: q.width, h: q.height }; });
      const field = el.querySelector(".field").getBoundingClientRect();
      return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: Math.ceil(note.bottom - r.y + padB), ims, field: { x: field.x - r.x, y: field.y - r.y, w: field.width, h: field.height }, texto: el.innerText };
    }, sel);
    await p.screenshot({ path: `${outDir}/tela5-${w}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h }, fullPage: true });
    console.log(f, JSON.stringify(box));
    await p.close();
  }
  await b.close();
})();
