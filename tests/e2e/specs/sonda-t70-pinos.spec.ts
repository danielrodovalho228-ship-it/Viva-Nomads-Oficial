import { test, expect, type Page } from "@playwright/test";

/*
  SONDA (ORDEM-DUET-2252, autorizada pelo Gerente) — NÃO MESCLAR.
  Reproduz o fluxo do teste 2 da t70 (/buscar a 1440: hover no pin livre → cartão → hover no cartão) e regista a
  posição dos pinos antes e depois do deslocamento do mapa, os eventos de rato que a página recebe e o pin sob o rato.
  Duas variantes, com os mesmos dados do laboratório:
   - "real": a página como está na main;
   - "sem-caixa-do-zoom": a mesma página com os botões de zoom escondidos (largura 0 = não viram obstáculo no
     afastamento dos pinos, a mudança do #4449). Contra-prova do mecanismo.
  A sonda não falha: escreve tudo no log (linhas "SONDA-T70 …").
*/

const id6 = (s: string | null | undefined) => (s ? s.slice(0, 6) : null);

async function abrir(page: Page, semCaixaDoZoom: boolean) {
  if (semCaixaDoZoom) {
    await page.addInitScript(() => {
      const st = document.createElement("style");
      st.textContent = ".leaflet-control-zoom,.mapboxgl-ctrl-group{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st));
    });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/buscar", { waitUntil: "networkidle" });
}

async function pinsLivres(page: Page): Promise<string[]> {
  await expect(page.getByTestId("pin-mapa").first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(500);
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-testid="pin-mapa"]'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.width > 0 && !!topo && el.contains(topo);
      })
      .map((el) => el.dataset.id!)
  );
}

/** Foto do estado: pinos (centro, margens do afastamento), deslocamento do mapa, cartão, pin sob o ponto P. */
async function foto(page: Page, P: { x: number; y: number } | null) {
  return page.evaluate((P) => {
    const s6 = (s?: string | null) => (s ? s.slice(0, 6) : null);
    const pinos = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="pin-mapa"], [data-testid="pin-mapa-agrupado"]')).map((el) => {
      const r = el.getBoundingClientRect();
      return { id: s6(el.dataset.id), tid: el.dataset.testid, cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height), ml: el.style.marginLeft || "0", mt: el.style.marginTop || "0" };
    });
    const pane = document.querySelector<HTMLElement>(".leaflet-map-pane");
    const card = document.querySelector<HTMLElement>('[data-testid="card-pin-mapa"]');
    const cr = card?.getBoundingClientRect();
    const zoom = document.querySelector<HTMLElement>(".leaflet-control-zoom, .mapboxgl-ctrl-group");
    const zr = zoom?.getBoundingClientRect();
    const mapa = document.querySelector<HTMLElement>('[data-testid="mapa-busca"]')?.getBoundingClientRect();
    let sobP: string | null = null;
    if (P) {
      const t = document.elementFromPoint(P.x, P.y) as HTMLElement | null;
      const pin = t?.closest<HTMLElement>('[data-testid="pin-mapa"]');
      const noCard = t?.closest('[data-testid="card-pin-mapa"]');
      sobP = pin ? `pin:${s6(pin.dataset.id)}` : noCard ? "cartao" : t ? `${t.tagName.toLowerCase()}.${String(t.className).slice(0, 40)}` : null;
    }
    return {
      motor: document.querySelector(".leaflet-container") ? "leaflet" : document.querySelector(".mapboxgl-map") ? "mapbox" : "?",
      pane: pane?.style.transform ?? null,
      cartao: card ? { id: s6(card.dataset.id), x: Math.round(cr!.left), y: Math.round(cr!.top), w: Math.round(cr!.width), h: Math.round(cr!.height) } : null,
      zoom: zr ? { x: Math.round(zr.left), y: Math.round(zr.top), w: Math.round(zr.width), h: Math.round(zr.height) } : null,
      mapa: mapa ? { x: Math.round(mapa.left), y: Math.round(mapa.top), w: Math.round(mapa.width), h: Math.round(mapa.height) } : null,
      sobP,
      pinos,
    };
  }, P);
}

for (const variante of ["real", "sem-caixa-do-zoom"] as const) {
  test(`sonda t70 — ${variante}`, async ({ page }) => {
    test.setTimeout(120_000);
    const log = (rotulo: string, dado: unknown) => console.log(`SONDA-T70 ${variante} ${rotulo} ${JSON.stringify(dado)}`);
    await abrir(page, variante === "sem-caixa-do-zoom");
    const cards = page.getByTestId("card-resultado");
    await expect(page.getByTestId("pin-mapa").first()).toBeVisible({ timeout: 15_000 });
    // O mesmo caminho da t70: hover no 1.º card, rato para (5,5), pinos livres, o último.
    await cards.first().hover();
    await page.mouse.move(5, 5);
    await expect(page.locator('[data-testid="pin-mapa"][data-ativo="1"]')).toHaveCount(0);
    const livres = await pinsLivres(page);
    const idPin = livres[livres.length - 1];
    log("livres", { n: livres.length, livres: livres.map(id6), idPin: id6(idPin) });
    const pin = page.locator(`[data-testid="pin-mapa"][data-id="${idPin}"]`);
    const b = (await pin.boundingBox())!;
    const P = { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    log("A_antes", { P, ...(await foto(page, P)) });

    // Gravador: eventos de rato que a página recebe (com o tempo) e mudanças no deslocamento do mapa.
    await page.evaluate(() => {
      const w = window as unknown as { __sonda: unknown[]; __t0: number };
      w.__sonda = [];
      w.__t0 = performance.now();
      const s6 = (s?: string | null) => (s ? s.slice(0, 6) : null);
      const quem = (t: EventTarget | null) => {
        const el = t as HTMLElement | null;
        const p = el?.closest?.<HTMLElement>('[data-testid="pin-mapa"]');
        if (p) return `pin:${s6(p.dataset.id)}`;
        if (el?.closest?.('[data-testid="card-pin-mapa"]')) return "cartao";
        return el?.tagName?.toLowerCase() ?? "?";
      };
      for (const tipo of ["mouseover", "mouseout", "mousemove"]) {
        document.addEventListener(tipo, (e) => {
          const me = e as MouseEvent;
          w.__sonda.push({ t: Math.round(performance.now() - w.__t0), tipo, alvo: quem(e.target), x: me.clientX, y: me.clientY, real: e.isTrusted });
        }, true);
      }
      const pane = document.querySelector<HTMLElement>(".leaflet-map-pane");
      if (pane) new MutationObserver(() => w.__sonda.push({ t: Math.round(performance.now() - w.__t0), tipo: "pane", tr: pane.style.transform })).observe(pane, { attributes: true, attributeFilter: ["style"] });
      const card = () => document.querySelector<HTMLElement>('[data-testid="card-pin-mapa"]')?.dataset.id;
      let ult: string | undefined;
      new MutationObserver(() => {
        const c = card();
        if (c !== ult) { ult = c; w.__sonda.push({ t: Math.round(performance.now() - w.__t0), tipo: "cartao", id: s6(c) }); }
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-id"] });
    });

    await pin.hover();
    const abriu = await expect(page.getByTestId("card-pin-mapa")).toHaveAttribute("data-id", idPin, { timeout: 10_000 }).then(() => true, () => false);
    await page.waitForTimeout(800);
    log("B_cartao_aberto", { abriu, ...(await foto(page, P)) });

    await page.getByTestId("card-pin-mapa").hover();
    await page.waitForTimeout(1500);
    const C = await foto(page, P);
    log("C_rato_no_cartao", C);
    const eventos = await page.evaluate(() => (window as unknown as { __sonda: unknown[] }).__sonda);
    // mousemove repetidos no mesmo ponto: resume (só a primeira e a última de cada série).
    log("eventos", eventos.filter((e, i, a) => {
      const ev = e as { tipo: string; x?: number; y?: number };
      const ant = a[i - 1] as { tipo: string; x?: number; y?: number } | undefined;
      return !(ev.tipo === "mousemove" && ant?.tipo === "mousemove" && ant.x === ev.x && ant.y === ev.y);
    }));
    log("veredito", { idPin: id6(idPin), cartaoNoFim: C.cartao?.id ?? null, trocou: (C.cartao?.id ?? null) !== id6(idPin) });
  });
}
