import type { Page } from "@playwright/test";
import { areaDeToque } from "./area-toque";

/*
  S6-4 (coordenador, 07/12) — a medida dos botões COMPACTOS: os alvos com caixa à vista entre 36 e 43,5 px de altura
  (o compacto de 40 px e os seus parentes). Para cada um:
  - a área de toque EFETIVA chega a 44 × 44 (o helper único do E1033: o que o dedo acerta, ::after incluído);
  - a área efetiva (caixa ∪ ::after) não se sobrepõe à de outro compacto vizinho.
  Devolve as falhas em texto (vazio = tudo certo), para o expect mostrar o rótulo e o motivo.
*/
export interface MedidaCompactos {
  total: number;
  semArea: string[];
  sobrepostos: string[];
}

export async function medirCompactos(page: Page, raiz = "main"): Promise<MedidaCompactos> {
  const alvos = await page.evaluate((sel) => {
    const r = document.querySelector(sel) ?? document.body;
    const xs = [...r.querySelectorAll<HTMLElement>("a[href], button, label[for], [role=button], [role=switch], [role=tab]")].filter((e) => {
      const s = getComputedStyle(e);
      const q = e.getBoundingClientRect();
      // Desativado (pointer-events: none) não se toca: fica fora da medida.
      return s.visibility !== "hidden" && s.display !== "none" && s.pointerEvents !== "none" && !e.closest("[aria-hidden=true]") && q.width > 0 && q.height >= 36 && q.height < 43.5;
    });
    // Área efetiva = caixa ∪ ::after (pelos lados em px do pseudo-elemento; sem eles, a caixa 44 centrada que o helper mede).
    const efetiva = (e: HTMLElement) => {
      const q = e.getBoundingClientRect();
      const a = getComputedStyle(e, "::after");
      const px = (v: string) => (/^-?[\d.]+px$/.test(v) ? parseFloat(v) : null);
      const [t, b, l, rr] = [px(a.top), px(a.bottom), px(a.left), px(a.right)];
      // Deslocado (transform ou a propriedade translate do Tailwind 4): os pseudo-elementos da casa ficam centrados no
      // controlo, então a área é a caixa centrada com a largura e a altura do próprio ::after.
      const deslocado = a.transform !== "none" || (a.translate !== "" && a.translate !== "none");
      if (a.content !== "none" && a.position === "absolute" && !deslocado && t !== null && b !== null && l !== null && rr !== null) {
        const bt = parseFloat(getComputedStyle(e).borderTopWidth) || 0, bl = parseFloat(getComputedStyle(e).borderLeftWidth) || 0;
        return { top: Math.min(q.top, q.top + bt + t), bottom: Math.max(q.bottom, q.bottom - bt - b), left: Math.min(q.left, q.left + bl + l), right: Math.max(q.right, q.right - bl - rr) };
      }
      if (a.content !== "none" && a.position === "absolute") {
        const cx = q.left + q.width / 2, cy = q.top + q.height / 2;
        const w = Math.max(q.width, parseFloat(a.width) || 44) / 2, h = Math.max(q.height, parseFloat(a.height) || 44) / 2;
        return { top: cy - h, bottom: cy + h, left: cx - w, right: cx + w };
      }
      return { top: q.top, bottom: q.bottom, left: q.left, right: q.right };
    };
    return xs.map((e, i) => {
      e.setAttribute("data-medida-compacto", String(i));
      const nome = (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40) || e.tagName.toLowerCase();
      const q = e.getBoundingClientRect();
      return { i, nome: `${nome} (${Math.round(q.width)}×${Math.round(q.height)})`, ef: efetiva(e), sy: window.scrollY };
    });
  }, raiz);
  const semArea: string[] = [];
  for (const a of alvos) {
    const m = await areaDeToque(page.locator(`[data-medida-compacto="${a.i}"]`)).catch(() => null);
    if (m && !m.ok) semArea.push(`${a.nome}: ${m.faltam.join("; ")}`);
  }
  // Coordenadas da página (soma o scroll de quando foram lidas): a sobreposição é geometria, não depende da rolagem.
  const caixas = alvos.map((a) => ({ ...a, ef: { top: a.ef.top + a.sy, bottom: a.ef.bottom + a.sy, left: a.ef.left, right: a.ef.right } }));
  const sobrepostos: string[] = [];
  for (let x = 0; x < caixas.length; x++) {
    for (let y = x + 1; y < caixas.length; y++) {
      const A = caixas[x].ef, B = caixas[y].ef;
      const ix = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const iy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (ix > 0.5 && iy > 0.5) sobrepostos.push(`${caixas[x].nome} × ${caixas[y].nome} (${Math.round(ix)}×${Math.round(iy)} px)`);
    }
  }
  await page.evaluate(() => document.querySelectorAll("[data-medida-compacto]").forEach((e) => e.removeAttribute("data-medida-compacto")));
  return { total: alvos.length, semArea, sobrepostos };
}
