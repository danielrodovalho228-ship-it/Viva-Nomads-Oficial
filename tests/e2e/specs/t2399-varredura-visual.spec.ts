import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { bloqueantes, type ViolacaoAxe } from "../../../src/lib/lab/axe-regras";
import { ALVO_MINIMO_PX } from "../../../src/lib/lab/alvos-toque";
import { areaDeToque } from "../fixtures/area-toque";
import { LARGURAS_VARREDURA, PAGINAS_VARREDURA, conferirAchados, descreverAchados, textoCortado, type Achado, type MedidaCorte } from "../../../src/lib/lab/varredura-visual";
import { recursoFicticioDoLab } from "../../../src/lib/varredura-texto";
import { pngDeTeste } from "../fixtures/laboratorio";

/*
  Foto fictícia do laboratório: specs que correm ao mesmo tempo (a t2157 na mesma corrida do lab-critico) publicam
  anúncios com fotos em https://lab.vivanomads.test/…, host que não existe e que o Next recusa (400 em /_next/image);
  o cartão cai em "Foto indisponível". Não é defeito do site (mesma exceção da t48, recursoFicticioDoLab). Aqui a
  foto fictícia recebe um PNG de verdade — a checagem segue estrita para toda foto de host real.
*/
const PNG_FICTICIO = pngDeTeste(0, 64, 48);
const fotoFicticiaDoLab = (u: URL) => u.hostname === "lab.vivanomads.test" || recursoFicticioDoLab(u.href);

/*
  T2399 — varredura visual (ordem 2391, Pista 3) @varredura-visual. Superfícies 1–4: o visitante (página inicial e as
  institucionais), a busca e o anúncio, a 390, 768 e 1280 px, deslogado. Em cada tela: imagem quebrada, cartão sem foto,
  controle tapado por outro elemento (rolado até o meio da tela, o toque no centro dele não chega nele), texto cortado
  sem reticências, rolagem lateral, alvo de toque < 44 px (a 390) e axe sério ou crítico. Os achados conhecidos estão
  em src/lib/lab/varredura-visual.ts (EXCECOES_VISUAIS), cada um com o motivo e a pista; achado novo cai, exceção que
  deixou de acontecer também cai. A guarda não fecha item visual sozinha (E780): cada tela anexa a captura.
*/
test.use({ storageState: { cookies: [], origins: [] } });

type Bruto = {
  lateral: number;
  vazamento: string[];
  quebradas: string[];
  semFoto: string[];
  tapados: string[];
  cortes: { alvo: string; m: MedidaCorte }[];
  alvos: { alvo: string; indice: number; largura: number; altura: number }[];
};

async function medir(page: Page): Promise<Bruto> {
  return page.evaluate(async (ALVO) => {
    const quadro = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const vis = (e: Element) => {
      const b = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      // Conteúdo de um <details> fechado (o "Índice" recolhido dos Termos e da Privacidade abaixo de lg) não é
      // desenhado: tem caixa, mas o dedo não chega nele. checkVisibility() cobre o content-visibility do Chrome.
      const fechado = e.closest("details:not([open])");
      if (fechado && !e.closest("summary")) return false;
      if (typeof (e as HTMLElement).checkVisibility === "function" && !(e as HTMLElement).checkVisibility()) return false;
      return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0 && !e.closest("[aria-hidden=true], [inert]");
    };
    const texto = (e: Element) => ((e as HTMLElement).innerText || e.getAttribute("aria-label") || (e as HTMLImageElement).alt || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const nome = (e: Element) => {
      const h = e as HTMLElement;
      const t = h.dataset.testid ? `[data-testid=${h.dataset.testid}]` : h.id ? `#${h.id}` : "";
      const x = texto(e);
      return `${e.tagName.toLowerCase()}${t}${x ? ` "${x}"` : ""}`;
    };
    // Rola até o fim e volta: as imagens preguiçosas carregam.
    for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(window.innerHeight * 0.8)) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 800));
    // A foto do cartão ainda a baixar (já pedida na rolagem) não é "cartão sem foto": espera até 10 s que nenhuma
    // esteja em "carregando". Foto presa em "carregando" depois disso continua achado.
    for (let t = 0; t < 40 && document.querySelector("[data-testid=cartao-foto] [data-foto-estado=carregando]"); t++)
      await new Promise((r) => setTimeout(r, 250));
    const W = window.innerWidth;
    // html e body têm overflow-x: clip (globals.css): a página nunca rola de lado, o excesso some cortado. Por isso a
    // medida é o elemento que passa da borda da janela sem um ancestral que role ou corte (carrossel com overflow-x
    // auto não conta); só o mais de fora entra.
    const rolaOuCorta = (e: Element) => {
      for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        const st = getComputedStyle(p);
        // Gaveta fixa fora da tela (menu do celular) também não é rolagem lateral.
        if (st.overflowX !== "visible" || st.position === "fixed") return true;
      }
      return false;
    };
    const vazados = [...document.body.querySelectorAll("*")].filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || (r.right <= W + 1 && r.left >= -1)) return false;
      if (getComputedStyle(e).position === "fixed") return false;
      return vis(e) && !rolaOuCorta(e);
    });
    const lateral = Math.max(0, document.documentElement.scrollWidth - W);
    const vazamento = vazados
      .filter((e) => !vazados.includes(e.parentElement as Element))
      .slice(0, 5)
      .map((e) => {
        const r = e.getBoundingClientRect();
        return `${nome(e)} ${Math.round(r.left)}..${Math.round(r.right)}`;
      });
    const quebradas = [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0 && vis(i)).map((i) => `${nome(i)} src=${(i.currentSrc || i.src).split("?")[0].slice(-60)}`);
    const semFoto = [...document.querySelectorAll("[data-testid=cartao-foto]")]
      .filter(vis)
      .filter((f) => ![...f.querySelectorAll("img")].some((i) => i.complete && i.naturalWidth > 0))
      .map((f) => {
        const imgs = [...f.querySelectorAll("img")].map((i) => `${i.complete ? "c" : "-"}${i.naturalWidth}:${(i.currentSrc || i.src).slice(0, 160)}`);
        const est = [...f.querySelectorAll("[data-foto-estado]")].map((x) => x.getAttribute("data-foto-estado")).join(",");
        const r = f.getBoundingClientRect();
        console.log(`DIAG semFoto ${nome(f.closest("[data-testid=cartao-imovel]") ?? f)} estado=${est} caixa=${Math.round(r.left)},${Math.round(r.top + window.scrollY)} ${Math.round(r.width)}x${Math.round(r.height)} imgs=${JSON.stringify(imgs)}`);
        return nome(f.closest("[data-testid=cartao-imovel]") ?? f);
      });
    const cortes = [...document.querySelectorAll("h1,h2,h3,h4,h5,p,a,button,span,label,li,dt,dd,strong,small")]
      .filter(vis)
      .filter((e) => e.children.length === 0 && (e.textContent || "").trim().length > 0)
      .map((e) => {
        const s = getComputedStyle(e);
        const h = e as HTMLElement;
        const m = {
          cortaFora: [s.overflow, s.overflowX, s.overflowY].some((o) => o === "hidden" || o === "clip"),
          reticencias: s.textOverflow === "ellipsis",
          limiteLinhas: !!s.webkitLineClamp && s.webkitLineClamp !== "none",
          largura: h.clientWidth,
          altura: h.clientHeight,
          scrollLargura: h.scrollWidth,
          scrollAltura: h.scrollHeight,
          clipado: (s.clip && s.clip !== "auto") || (s.clipPath && s.clipPath !== "none") ? true : false,
        };
        return { alvo: nome(e), m };
      });
    // O que está só para o leitor de tela (sr-only: 1 px, recortado) não é alvo de toque nem pode ficar "tapado".
    const soLeitor = (e: Element) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width <= 1 || r.height <= 1 || (s.clip && s.clip !== "auto") || (s.clipPath && s.clipPath !== "none");
    };
    const controles = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, [role=button]")].filter(vis).filter((e) => !soLeitor(e));
    const alvos = controles
      .filter((e) => e.tagName !== "A")
      .map((e) => {
        const r = e.getBoundingClientRect();
        const tipo = e.getAttribute("type");
        const rot = (tipo === "checkbox" || tipo === "radio") && e.closest("label") ? e.closest("label")!.getBoundingClientRect() : r;
        return { e, alvo: nome(e), largura: rot.width, altura: rot.height };
      })
      // Caixa desenhada abaixo da regra da casa: candidato. O veredito é da área de toque REAL (E1033, helper
      // areaDeToque no teste), porque a área da casa pode crescer por um ::after com inset negativo.
      .filter((x) => x.altura < ALVO - 1 && x.largura < ALVO * 3)
      .slice(0, 40)
      .map((x, i) => {
        x.e.setAttribute("data-varredura-alvo", String(i));
        return { alvo: x.alvo, indice: i, largura: x.largura, altura: x.altura };
      });
    const tapados: string[] = [];
    for (const e of controles.slice(0, 160)) {
      const r0 = e.getBoundingClientRect();
      if (r0.height > window.innerHeight * 0.6 || r0.width < 2 || r0.height < 2) continue;
      e.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" as ScrollBehavior });
      await quadro();
      const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > W || y > window.innerHeight) continue;
      const t = document.elementFromPoint(x, y);
      if (!t || t === e || e.contains(t) || t.contains(e) || e.closest("label")?.contains(t)) continue;
      tapados.push(`${nome(e)} sob ${nome(t)}`);
    }
    window.scrollTo(0, 0);
    return { lateral, vazamento, quebradas, semFoto, tapados, cortes, alvos };
  }, ALVO_MINIMO_PX);
}

function achadosDe(b: Bruto, largura: number, axe: ViolacaoAxe[], pequenos: { alvo: string; detalhe: string }[]): Achado[] {
  const a: Achado[] = [];
  if (b.lateral > 1) a.push({ checagem: "rolagem-lateral", alvo: "página", detalhe: `${b.lateral} px a mais que a janela` });
  for (const v of b.vazamento) a.push({ checagem: "rolagem-lateral", alvo: v.replace(/ -?\d+\.\.-?\d+$/, ""), detalhe: `passa da borda da janela (${largura} px): ${v}` });
  for (const q of b.quebradas) a.push({ checagem: "imagem-quebrada", alvo: q.split(" src=")[0], detalhe: q });
  for (const s of b.semFoto) a.push({ checagem: "cartao-sem-foto", alvo: s, detalhe: "o cartão abre sem foto carregada" });
  for (const t of [...new Set(b.tapados)]) a.push({ checagem: "sobreposto", alvo: t.split(" sob ")[0], detalhe: t });
  for (const c of b.cortes) if (textoCortado(c.m)) a.push({ checagem: "texto-cortado", alvo: c.alvo, detalhe: `${c.m.largura}x${c.m.altura} mostra ${c.m.scrollLargura}x${c.m.scrollAltura}` });
  if (largura <= 400) for (const x of pequenos) a.push({ checagem: "alvo-pequeno", alvo: x.alvo, detalhe: x.detalhe });
  for (const v of bloqueantes(axe)) a.push({ checagem: "axe", alvo: v.id, detalhe: `${v.impact} em ${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.map(String).join(" ")).join(" | ")}` });
  // Um achado por alvo e checagem (o mesmo botão repetido na lista conta uma vez).
  const vistos = new Set<string>();
  return a.filter((x) => (vistos.has(`${x.checagem}|${x.alvo}`) ? false : (vistos.add(`${x.checagem}|${x.alvo}`), true)));
}

for (const largura of LARGURAS_VARREDURA) {
  test.describe(`T2399 — varredura visual a ${largura} px @varredura-visual`, () => {
    // A 390, tela de toque (como a t813): a classe de alvo de toque da casa só vale em tela de toque.
    test.use({ viewport: { width: largura, height: largura === 390 ? 844 : largura === 768 ? 1024 : 900 }, hasTouch: largura === 390, isMobile: largura === 390 });

    for (const pagina of PAGINAS_VARREDURA) {
      test(`${pagina.superficie} · ${pagina.nome}`, async ({ page }, info) => {
        test.skip(info.project.name !== "chromium", "só no projeto do site (chromium)");
        test.setTimeout(180_000);
        await page.route(fotoFicticiaDoLab, (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG_FICTICIO }));
        if (pagina.nome === "anuncio") {
          await page.goto("/buscar", { waitUntil: "domcontentloaded" });
          const link = page.locator("[data-testid=card-resultado] a[href^='/imoveis/']").first();
          await expect(link, "a busca tem um anúncio para abrir").toBeVisible({ timeout: 30_000 });
          await page.goto((await link.getAttribute("href"))!, { waitUntil: "domcontentloaded" });
        } else {
          await page.goto(pagina.rota, { waitUntil: "domcontentloaded" });
        }
        await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
        page.on("console", (m) => { if (m.text().startsWith("DIAG")) console.log(m.text()); });
        page.on("requestfailed", (r) => { if (/image|storage|\.(png|jpe?g|webp)/.test(r.url())) console.log(`DIAG falhou ${r.url().slice(0, 200)} ${r.failure()?.errorText}`); });
        page.on("response", (r) => { if (r.status() >= 400 && /image|storage/.test(r.url())) console.log(`DIAG ${r.status()} ${r.url().slice(0, 200)}`); });
        const bruto = await medir(page);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        const pequenos: { alvo: string; detalhe: string }[] = [];
        if (largura <= 400)
          for (const x of bruto.alvos) {
            const area = await areaDeToque(page.locator(`[data-varredura-alvo="${x.indice}"]`).first());
            if (!area.ok) pequenos.push({ alvo: x.alvo, detalhe: `${Math.round(x.largura)}x${Math.round(x.altura)}; fora da área 44×44: ${area.faltam.join("; ")}` });
          }
        const achados = achadosDe(bruto, largura, violations as ViolacaoAxe[], pequenos);
        console.log(`VARREDURA ${pagina.nome} ${largura} ${new URL(page.url()).pathname} ${JSON.stringify(achados)}`);
        await info.attach(`${pagina.nome}-${largura}.jpg`, { body: await page.screenshot({ fullPage: true, type: "jpeg", quality: 50 }), contentType: "image/jpeg" });
        const c = conferirAchados(achados, pagina.nome, largura);
        expect(descreverAchados(c), `${pagina.nome} @${largura}`).toBe("");
      });
    }
  });
}
