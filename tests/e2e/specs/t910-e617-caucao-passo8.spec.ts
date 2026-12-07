import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { TEXTO_CAUCAO_CADASTRO } from "../../../src/lib/anuncio/nada-nasce-decidido";

/*
  T910 — E617: no Passo 8 (Preço), a opção "Aceito Caução (depósito devolvível)" foi vista cortada na borda. No modo
  demonstração não se reproduz (medido de 320 a 1440 px: o texto quebra dentro da pílula, com a folga do respiro). Esta
  guarda roda com sessão real, num rascunho de verdade, a 320, 390 e 1280.
  ASSERÇÃO ALTERADA (ORDEM-DUET-2038; E1225 — a garantia é informação fixa e o dono não a escolhe —, aplicada pela
  E1322 no PR #4363): a caução deixou de ser escolha; é a regra fixa, dita como
  informação (`preco-caucao-regra`), e o botão "Aceito Caução" não existe mais. A guarda mede o mesmo no sítio novo: o
  texto inteiro fica dentro do bloco (com o respiro) e o bloco dentro da coluna; nada rola de lado. E prova que a pílula
  antiga não volta.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t910.${sufixo}@lab.vivanomads.test`, nome: "Clara Caução", role: "owner" as const };
const ids: { dono?: string; rascunho?: string } = {};

test.describe("T910 — E617: a regra da caução inteira no Passo 8", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await prepararRascunho(ids.dono, `Caução T910 ${sufixo}`, { propertyType: "apartamento" });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [320, 390, 1280] as const) {
    test(`a ${w} px`, async ({ browser }) => {
      const p = await abrirPasso(browser, { email: dono.email, senha }, ids.rascunho!, "preco", w);
      const regra = p.getByTestId("preco-caucao-regra");
      await expect(regra).toBeVisible({ timeout: 30_000 });
      await expect(regra).toHaveText(TEXTO_CAUCAO_CADASTRO);
      // A caução não é escolha: nenhum botão "Aceito Caução" (nem com outro rótulo da mesma família).
      await expect(p.getByRole("button", { name: /Aceito Cau[cç][aã]o/i })).toHaveCount(0);
      await regra.scrollIntoViewIfNeeded();
      const m = await regra.evaluate((el) => {
        const b = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        // Todos os nós de texto do bloco, em qualquer profundidade: cada linha de cada um fica dentro.
        const andador = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const linhas: DOMRect[] = [];
        while (andador.nextNode()) {
          if (!andador.currentNode.textContent?.trim()) continue;
          const r = document.createRange();
          r.selectNodeContents(andador.currentNode);
          linhas.push(...r.getClientRects());
        }
        const dentro = (x: number) => x >= b.left + parseFloat(s.paddingLeft) - 1 && x <= b.right - parseFloat(s.paddingRight) + 1;
        const coluna = el.parentElement!.getBoundingClientRect();
        return {
          linhas: linhas.length,
          textoDentro: linhas.length > 0 && linhas.every((l) => dentro(l.left) && dentro(l.right)),
          blocoNaColuna: b.left >= coluna.left - 1 && b.right <= coluna.right + 1,
          lateral: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect({ textoDentro: m.textoDentro, blocoNaColuna: m.blocoNaColuna }, JSON.stringify(m)).toEqual({ textoDentro: true, blocoNaColuna: true });
      expect(m.lateral, "rolagem lateral").toBeLessThanOrEqual(1);
      await regra.screenshot({ path: `tests/laboratorio/saida/t910-caucao-${w}.png` });
      await p.context().close();
    });
  }
});
