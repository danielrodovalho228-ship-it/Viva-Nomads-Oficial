import { test, expect, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels, type ZonaTapada } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2512 — E1487, emenda variante A (decisão do Daniel de 15/12; o mockup A é a lei): o seletor de modo REAL × o bloco
  `.modo` do mockup docs/mockups/troca-modo-morador-proprietario.html, a 390 e a 1280, nos dois modos parados (telas 1 e 2:
  ?still=1 e ?still=prop) e a meio da troca (tela 3: ?f=28&F=100, a mistura 0,5 — a curva é simétrica, por isso o meio da
  transição do produto, parada a metade da duração, tem o polegar no mesmo sítio). Diferença tolerada: 0,5% (a conta da
  trava de fidelidade do cadastro, lib/cadastro-v2/fidelidade.ts).
  Tapado na conta (e conferido à parte): as letras — o mockup usa 'Segoe UI'/system-ui e a casa usa a Inter; os textos são
  conferidos EXATOS —, e as duas marcas de mockup que não são tela: o contorno tracejado (a faixa de 2 px da borda) e a
  etiqueta NOVO. O resto (o tamanho do bloco, a pílula, o polegar e a sua sombra, os ícones e as cores) conta.
  A rota do produto é a do laboratório (/laboratorio/prototipos/seletor-de-modo), pública fora da produção.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const MOCKUP = pathToFileURL(resolve("docs/mockups/troca-modo-morador-proprietario.html")).href;

async function rgba(png: Buffer) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

/** As caixas dos textos (cada nó de texto), relativas ao bloco, com 2 px de folga. */
async function caixasDeTexto(bloco: Locator): Promise<ZonaTapada[]> {
  return bloco.evaluate((raiz) => {
    const r0 = raiz.getBoundingClientRect();
    const zonas: { x: number; y: number; largura: number; altura: number }[] = [];
    const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      if (!(n.textContent ?? "").trim()) continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(n);
      for (const r of Array.from(faixa.getClientRects())) zonas.push({ x: r.left - r0.left - 2, y: r.top - r0.top - 2, largura: r.width + 4, altura: r.height + 4 });
    }
    return zonas;
  });
}

/** A faixa da borda (o tracejado do mockup) e a etiqueta NOVO, que sobe 9 px acima do bloco. */
function marcasDoMockup(largura: number, altura: number, novo: ZonaTapada | null): ZonaTapada[] {
  const b = 2;
  const zonas = [
    { x: 0, y: 0, largura, altura: b },
    { x: 0, y: altura - b, largura, altura: b },
    { x: 0, y: 0, largura: b, altura },
    { x: largura - b, y: 0, largura: b, altura },
    // Os cantos arredondados do tracejado (raio 16): o arco passa por dentro da faixa de 2 px.
    { x: 0, y: 0, largura: 8, altura: 8 },
    { x: largura - 8, y: 0, largura: 8, altura: 8 },
    { x: 0, y: altura - 8, largura: 8, altura: 8 },
    { x: largura - 8, y: altura - 8, largura: 8, altura: 8 },
  ];
  return novo ? [...zonas, novo] : zonas;
}

/*
  Cura LC-1 (Pista 4, comentário 7744614019): as letras estão FORA da conta (tapadas e conferidas à parte), mas a altura da
  linha `normal` do rótulo depende da fonte. O mockup pede 'Segoe UI'/system-ui, que no Linux do CI cai noutra fonte que
  a Inter da casa; o bloco media 117 px num lado e 118 no outro (aqui, 116,1 nos dois). Para a trava medir só o desenho,
  os DOIS blocos são medidos com a MESMA família (a sans-serif da máquina): os mesmos tamanhos e a mesma linha dão a mesma
  altura, em qualquer máquina.
*/
const MESMA_LETRA = (raiz: string) => `${raiz}, ${raiz} * { font-family: sans-serif !important; }`;

/** A folha da mesma letra em CADA carga da página (um script de arranque): uma recarga não a leva. */
async function comMesmaLetra(page: Page, raiz: string) {
  await page.addInitScript((css: string) => {
    const por = () => {
      if (document.getElementById("t2512-mesma-letra")) return;
      const st = document.createElement("style");
      st.id = "t2512-mesma-letra";
      st.textContent = css;
      document.documentElement.appendChild(st);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", por);
    else por();
    new MutationObserver(por).observe(document, { childList: true, subtree: true });
  }, MESMA_LETRA(raiz));
}

async function mockup(page: Page, consulta: string, telefone: string) {
  await comMesmaLetra(page, ".modo");
  await page.goto(`${MOCKUP}?${consulta}`);
  const bloco = page.locator(`#${telefone} .modo`);
  await expect(bloco).toBeVisible();
  const tag = await bloco.locator(".tag").evaluate((t) => {
    const r = t.getBoundingClientRect();
    const r0 = t.parentElement!.getBoundingClientRect();
    return { x: r.left - r0.left - 2, y: r.top - r0.top - 2, largura: r.width + 4, altura: r.height + 4 };
  });
  return { bloco, tag, textos: (await bloco.locator(".lbl, .seg button, .hint").allInnerTexts()).map((t) => t.trim()) };
}

async function produto(page: Page, modo: "morador" | "proprietario") {
  await comMesmaLetra(page, '[data-testid="mu-seletor-modo"]');
  await page.goto(`/laboratorio/prototipos/seletor-de-modo?modo=${modo}`);
  const bloco = page.getByTestId("mu-seletor-modo");
  await expect(bloco).toBeVisible({ timeout: 30_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
  await page.evaluate(() => document.fonts.ready);
  return bloco;
}

async function comparar(nome: string, real: Locator, base: Locator, tag: ZonaTapada) {
  // A mesma letra nos dois blocos no momento da foto (se uma recarga a tivesse levado, a medida seria a da fonte).
  for (const bloco of [real, base]) expect(await bloco.evaluate((m) => getComputedStyle(m).fontFamily), `${nome}: a mesma letra`).toBe("sans-serif");
  const a = await rgba(await real.screenshot({ animations: "allow" }));
  const b = await rgba(await base.screenshot({ animations: "allow" }));
  expect(`${a.largura}×${a.altura}`, `${nome}: o bloco tem o tamanho do mockup`).toBe(`${b.largura}×${b.altura}`);
  const tapadas = [...(await caixasDeTexto(real)), ...(await caixasDeTexto(base)), ...marcasDoMockup(a.largura, a.altura, tag)];
  const d = diferencaDePixels(a.data, b.data, a.largura, a.altura, tapadas);
  test.info().annotations.push({ type: "fidelidade", description: `${nome}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
  expect(d.fracao, `${nome}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
}

test.describe("t2512 — o seletor de modo × o mockup A (0,5%, 390 e 1280) @E1487", () => {
  for (const largura of [390, 1280] as const) {
    for (const [modo, consulta] of [["morador", "still=1"], ["proprietario", "still=prop"]] as const) {
      test(`${largura} px — modo ${modo} parado`, async ({ page, context }) => {
        await page.setViewportSize({ width: largura, height: 900 });
        const m = await mockup(page, consulta, "s1");
        const p2 = await context.newPage();
        await p2.setViewportSize({ width: largura, height: 900 });
        const real = await produto(p2, modo);
        // Os textos, EXATOS (o rótulo em maiúsculas pelo CSS nos dois).
        expect((await real.locator("p, button").allInnerTexts()).map((t) => t.trim())).toEqual(m.textos);
        await comparar(`${largura} ${modo}`, real, m.bloco, m.tag);
      });
    }

    test(`${largura} px — a meio da troca (tela 3, mistura 0,5)`, async ({ page, context }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      const m = await mockup(page, "f=28&F=100", "p3");
      const p2 = await context.newPage();
      await p2.setViewportSize({ width: largura, height: 900 });
      const real = await produto(p2, "morador");
      // A transição dura 450 ms: esticada antes do toque (a mesma curva), para a parar a meio sem corrida com o relógio.
      await real.getByTestId("mu-seletor-polegar").evaluate((el) => ((el as HTMLElement).style.transitionDuration = "600s"));
      // Um toque antes da hidratação perde-se: repete até o Proprietário ficar marcado.
      await expect(async () => {
        await real.getByTestId("mu-seletor-proprietario").click();
        await expect(real.getByTestId("mu-seletor-proprietario")).toHaveAttribute("aria-checked", "true", { timeout: 1000 });
      }).toPass({ timeout: 30_000 });
      // A transição do polegar (CSS) parada a metade da duração: a curva é simétrica, o polegar fica no meio.
      const meio = await real.getByTestId("mu-seletor-polegar").evaluate((el) => {
        const [anim] = el.getAnimations();
        if (!anim) return null;
        anim.pause();
        const total = Number(anim.effect?.getComputedTiming().duration ?? 0);
        anim.currentTime = total / 2;
        return total;
      });
      expect(meio, "a troca anima o polegar").toBeGreaterThan(0);
      expect((await real.locator("p, button").allInnerTexts()).map((t) => t.trim())).toEqual(m.textos);
      await comparar(`${largura} meio da troca`, real, m.bloco, m.tag);
    });
  }
});

/*
  O convite "Anunciar meu imóvel" da conta só de morador (o mockup não o desenha; Pista 4, SM-3): centrado na metade livre
  da pílula, com folga ≥ 8 px ao polegar e à borda, a 360 e a 390. O painel do laboratório (322 px, a largura do mockup)
  é posto na largura do painel REAL do menu (w-5/6 max-w-sm: 5/6 do ecrã, até 384 px) antes de medir.
*/
test.describe("t2512 — o convite cabe na metade livre da pílula (360 e 390) @E1487", () => {
  for (const largura of [360, 390] as const) {
    test(`${largura} px — folga ≥ 8 px dos dois lados, centrado`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/laboratorio/prototipos/seletor-de-modo?modo=morador&conta=morador");
      const anunciar = page.getByTestId("mu-seletor-anunciar");
      await expect(anunciar).toHaveText("Anunciar meu imóvel");
      const painel = Math.min(Math.floor((largura * 5) / 6), 384);
      await page.getByTestId("prototipo-seletor-painel").evaluate((el, w) => ((el as HTMLElement).style.width = `${w}px`), painel);
      const m = await anunciar.evaluate((a) => {
        const faixa = document.createRange();
        faixa.selectNodeContents(a);
        const t = faixa.getBoundingClientRect();
        const pol = document.querySelector('[data-testid="mu-seletor-polegar"]')!.getBoundingClientRect();
        const pil = document.querySelector('[data-testid="mu-seletor-pilula"]')!;
        const cs = getComputedStyle(pil);
        const r = pil.getBoundingClientRect();
        const borda = r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
        return { esquerda: t.left - pol.right, direita: borda - t.right, altura: t.height, alturaPolegar: pol.height };
      });
      expect(m.esquerda, `folga ao polegar: ${m.esquerda.toFixed(1)} px`).toBeGreaterThanOrEqual(8);
      expect(m.direita, `folga à borda: ${m.direita.toFixed(1)} px`).toBeGreaterThanOrEqual(8);
      expect(Math.abs(m.esquerda - m.direita), "centrado na metade livre").toBeLessThanOrEqual(1);
      expect(m.altura, "as duas linhas cabem na altura do polegar").toBeLessThanOrEqual(m.alturaPolegar);
    });
  }
});

/*
  SM-1 e SM-5 (coordenador 15/12): o rótulo "Você está como" tem peso 600 (a trava da casa: só 400 e 600; o 800 do mockup
  cai em 600) e a dica quebra com text-wrap: pretty. A letra NÃO é a da conta de píxeis (tapada): por isso a trava própria.
*/
test.describe("t2512 — o rótulo do seletor pesa 600 e a dica quebra bonita (SM-1, SM-5) @E1487", () => {
  for (const modo of ["morador", "proprietario"] as const) {
    test(`modo ${modo}: rótulo 600, dica pretty`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(`/laboratorio/prototipos/seletor-de-modo?modo=${modo}`);
      const rotulo = page.locator("#mu-seletor-rotulo");
      await expect(rotulo).toHaveText("Você está como");
      expect(await rotulo.evaluate((r) => getComputedStyle(r).fontWeight), "o rótulo pesa 600").toBe("600");
      const dica = page.getByTestId("mu-seletor-dica");
      expect(await dica.evaluate((d) => getComputedStyle(d).getPropertyValue("text-wrap-style") || getComputedStyle(d).getPropertyValue("text-wrap")), "a dica: text-wrap pretty").toMatch(/pretty/);
    });
  }
});
