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
 *
 * L3m e L3n (quinta volta da Pista 3, ORDEM-DUET-2046): texto desenhado SÓ por estilo (::before/::after) não é nó de
 * texto nem conta como caixa — no invólucro do botão da prévia (dispensado por envolver um bloco, L3m) e na própria
 * coluna (L3n). Cura: uma terceira passagem lê o `content` dos pseudo-elementos de cada elemento visível depois do
 * conteúdo e fora dos blocos (os invólucros incluídos) e dos elementos acima do conteúdo até à coluna (a coluna
 * incluída); qualquer `content` que não seja vazio (none, normal, "") é desenho fora da lista.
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
      // Terceira passagem: o texto só de estilo (::before/::after) — depois do conteúdo, fora dos blocos, e nos elementos
      // acima do conteúdo até à coluna.
      const visivel = (el: Element) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      const estilo = (el: Element) => {
        for (const pseudo of ["::before", "::after"]) {
          const e = getComputedStyle(el, pseudo);
          const c = e.content.trim();
          if (/^(none|normal|""|'')$/.test(c) || e.display === "none" || e.visibility === "hidden") continue;
          fora.push(`estilo ${pseudo} ${(el as HTMLElement).dataset.testid ?? el.tagName.toLowerCase()} ${c.slice(0, 60)}`);
        }
      };
      for (const el of Array.from(col.querySelectorAll("*"))) {
        if (cont.contains(el) || !(cont.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) || !visivel(el)) continue;
        const bloco = el.closest(seletorLista);
        if (bloco && col.contains(bloco)) continue;
        estilo(el);
      }
      for (let el: Element | null = cont.parentElement; el && col.contains(el); el = el.parentElement) if (visivel(el)) estilo(el);
      return { blocos, fora };
    },
    { sel: coluna, lista: [...BLOCOS_DEPOIS_DO_CONTEUDO] },
  );
