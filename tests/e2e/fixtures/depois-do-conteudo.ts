import type { Page } from "@playwright/test";

/**
 * E1328 (etapa D), regra W-1 — o que vem DEPOIS do conteúdo do passo, na coluna do formulário, fora da zona comparada.
 *
 * L3 e L3b (re-mordidas da Pista 3): olhar só para o primeiro elemento deixava passar uma dica posta depois do bloco
 * "Para publicar, falta:". Cura: LISTA FECHADA. Tudo o que desenha alguma coisa depois do conteúdo — texto próprio,
 * imagem ou controlo — tem de morar dentro de um dos blocos da lista, e os blocos vêm na ordem do protótipo (quem
 * chama compara `blocos` com os do protótipo e exige `fora` vazio).
 *
 * E1328 (etapa D, Passo 6): os grupos FECHADOS dos opcionais do real (v2-grupos), que a W-1 admite fora do bloco aprovado,
 * entram na lista. Não afrouxa os outros passos: cada spec compara `blocos` com a sequência que espera, e um v2-grupos a
 * mais (ou fora do sítio) muda a sequência.
 */
export const BLOCOS_DEPOIS_DO_CONTEUDO = ["v2-grupos", "v2-para-publicar-falta", "v2-ver-previa"] as const;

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
      const CONTROLOS = new Set(["IMG", "SVG", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "A", "VIDEO", "CANVAS", "IFRAME", "PICTURE"]);
      const blocos: string[] = [];
      const fora: string[] = [];
      for (const el of Array.from(col.querySelectorAll<HTMLElement>("*"))) {
        if (cont.contains(el) || !(cont.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
        const bloco = el.closest<HTMLElement>(seletorLista);
        if (bloco && col.contains(bloco)) {
          const t = bloco.dataset.testid!;
          if (blocos[blocos.length - 1] !== t) blocos.push(t);
          continue;
        }
        const textoProprio = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "");
        if (!textoProprio && !CONTROLOS.has(el.tagName.toUpperCase())) continue;
        fora.push(el.dataset.testid ?? `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 60)}"`);
      }
      return { blocos, fora };
    },
    { sel: coluna, lista: [...BLOCOS_DEPOIS_DO_CONTEUDO] },
  );
