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
        // Cura L3i (Pista 3, ORDEM-DUET-2041): caixa de tamanho zero que pinta (sombra, contorno) também desenha.
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const pinta = cs.boxShadow !== "none" || (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0);
        if ((r.width === 0 || r.height === 0) && !pinta) continue;
        const bloco = el.closest<HTMLElement>(seletorLista);
        if (bloco && col.contains(bloco)) {
          const t = bloco.dataset.testid!;
          if (blocos[blocos.length - 1] !== t) blocos.push(t);
          continue;
        }
        if (el.querySelector(seletorLista)) continue;
        fora.push(el.dataset.testid ?? `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 60)}"`);
      }
      // Cura L3j e L3l (Pista 3, ORDEM-DUET-2041): o texto solto também desenha — num invólucro de bloco ou direto na
      // coluna, onde nenhum elemento próprio o carrega.
      const w = document.createTreeWalker(col, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const t = (n.textContent ?? "").trim();
        if (!t || cont.contains(n) || !(cont.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const pai = n.parentElement;
        if (!pai || pai.closest(seletorLista) || !pai.checkVisibility({ visibilityProperty: true })) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        const rr = rg.getBoundingClientRect();
        if (rr.width === 0 || rr.height === 0) continue;
        fora.push(`texto "${t.slice(0, 60)}"`);
      }
      return { blocos, fora };
    },
    { sel: coluna, lista: [...BLOCOS_DEPOIS_DO_CONTEUDO] },
  );
