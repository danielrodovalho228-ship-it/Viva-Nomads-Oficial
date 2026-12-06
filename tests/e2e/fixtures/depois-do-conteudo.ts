import type { Page } from "@playwright/test";

/**
 * E1328 (etapa D), regra W-1 — o que vem DEPOIS do conteúdo do passo, na coluna do formulário, fora da zona comparada.
 *
 * L3 e L3b (re-mordidas da Pista 3): olhar só para o primeiro elemento deixava passar uma dica posta depois do bloco
 * "Para publicar, falta:". Cura: LISTA FECHADA. Tudo o que desenha alguma coisa depois do conteúdo — texto próprio,
 * imagem ou controlo — tem de morar dentro de um dos blocos da lista, e os blocos vêm na ordem do protótipo (quem
 * chama compara `blocos` com os do protótipo e exige `fora` vazio).
 *
 * L3f, L3g e L3h (terceira volta da Pista 3, ORDEM-DUET-2040): contar só texto próprio e controlos deixava passar o
 * que se desenha SEM texto — uma linha grossa, uma faixa colorida, um texto posto só por estilo (::before). Cura:
 * conta como desenhado QUALQUER elemento visível com caixa que não esteja dentro de um bloco da lista nem envolva um
 * (o invólucro de um bloco é moldura, não desenho).
 *
 * L3i, L3j e L3l (quarta volta da Pista 3, ORDEM-DUET-2043): uma caixa de altura zero desenhava uma linha só com sombra
 * (L3i); o invólucro do botão da prévia, dispensado por envolver um bloco, levava texto solto (L3j); e texto solto
 * direto na coluna, sem elemento próprio, não era elemento nenhum (L3l). Cura: a visibilidade é a do próprio navegador
 * (checkVisibility); uma caixa de tamanho zero conta se tiver sombra ou contorno; e uma segunda passagem conta TODO o
 * texto não vazio depois do conteúdo que não esteja dentro de um bloco da lista (com o dono visível).
 */
export const BLOCOS_DEPOIS_DO_CONTEUDO = ["v2-para-publicar-falta", "v2-ver-previa"] as const;

export type DepoisDoConteudo = {
  /** Os blocos da lista fechada que aparecem depois do conteúdo, na ordem da página. */
  blocos: string[];
  /** O que desenha alguma coisa fora deles (testid, ou etiqueta e começo do texto). Tem de ser vazio. */
  fora: string[];
};

export const depoisDoConteudo = (p: Page, coluna: string): Promise<DepoisDoConteudo> =>
  p.evaluate(
    ({ sel, lista }) => {
      const col = document.querySelector(sel);
      const cont = col?.querySelector('[data-testid="v2-conteudo"]');
      if (!col || !cont) return { blocos: [], fora: ["sem coluna ou conteúdo"] };
      const seletorLista = lista.map((t) => `[data-testid="${t}"]`).join(", ");
      const blocos: string[] = [];
      const fora: string[] = [];
      for (const el of Array.from(col.querySelectorAll<HTMLElement>("*"))) {
        if (cont.contains(el) || !(cont.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const r = el.getBoundingClientRect();
        const est = getComputedStyle(el);
        const desenhaSemCaixa = est.boxShadow !== "none" || (est.outlineStyle !== "none" && parseFloat(est.outlineWidth) > 0);
        if ((r.width === 0 || r.height === 0) && !desenhaSemCaixa) continue;
        const bloco = el.closest<HTMLElement>(seletorLista);
        if (bloco && col.contains(bloco)) {
          const t = bloco.dataset.testid!;
          if (blocos[blocos.length - 1] !== t) blocos.push(t);
          continue;
        }
        if (el.querySelector(seletorLista)) continue;
        fora.push(el.dataset.testid ?? `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 60)}"`);
      }
      // Segunda passagem: o texto (nós de texto, não elementos) depois do conteúdo e fora de um bloco da lista.
      const textos = document.createTreeWalker(col, NodeFilter.SHOW_TEXT);
      for (let n = textos.nextNode(); n; n = textos.nextNode()) {
        const texto = (n.textContent ?? "").trim();
        const dono = n.parentElement;
        if (!texto || !dono || cont.contains(n) || !(cont.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (!dono.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const bloco = dono.closest<HTMLElement>(seletorLista);
        if (bloco && col.contains(bloco)) continue;
        fora.push(`texto "${texto.slice(0, 60)}"`);
      }
      // Terceira passagem (cura L3m/L3n, Pista 3, ORDEM-DUET-2044): o texto posto só por estilo (::before/::after) num
      // invólucro de bloco ou na própria coluna não é elemento nem nó de texto — as duas passagens acima não o viam.
      const pseudo = (el: Element, qual: "::before" | "::after") => {
        const c = getComputedStyle(el, qual).content;
        return c && c !== "none" && c !== "normal" && c !== '""' ? c : null;
      };
      const visivel = (el: Element) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      for (let a = cont.parentElement; a && col.contains(a); a = a.parentElement) {
        const c = pseudo(a, "::after");
        if (c && visivel(a)) fora.push(`::after de ${(a as HTMLElement).dataset.testid ?? a.tagName.toLowerCase()} ${c.slice(0, 60)}`);
      }
      for (const el of Array.from(col.querySelectorAll<HTMLElement>("*"))) {
        if (cont.contains(el) || !(cont.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) || !visivel(el)) continue;
        const bloco = el.closest<HTMLElement>(seletorLista);
        if (bloco && col.contains(bloco)) continue;
        for (const qual of ["::before", "::after"] as const) {
          const c = pseudo(el, qual);
          if (c) fora.push(`${qual} de ${el.dataset.testid ?? el.tagName.toLowerCase()} ${c.slice(0, 60)}`);
        }
      }
      return { blocos, fora };
    },
    { sel: coluna, lista: [...BLOCOS_DEPOIS_DO_CONTEUDO] },
  );
