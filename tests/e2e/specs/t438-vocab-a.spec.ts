// ORDEM-DUET-534 (Gerente, 22/11/2026): a última faixa PUBLICADA passa de "16 ou mais" / "16+" a "16–19" (a partir de 20, a linha de carteiras, sem percentual). As asserções deste arquivo que cobravam "16 ou mais" foram ajustadas por essa decisão; o cálculo não mudou.
import { test, expect } from "@playwright/test";
import { TEXTO_CARTEIRAS } from "../../../src/config/planos";
import { achadosProibidos } from "../../../src/lib/frases-proibidas";

/**
 * T438 — VOCAB-A: o que o visitante lê usa o vocabulário da casa.
 *  1. /seguranca: "Morar com segurança na Viva Nomads", "morador" e nada de "inquilino", "aluguel" ou "comissão".
 *  2. /para-proprietarios: a cobrança da Viva se chama "taxa de serviço", com os números da regra (12% a 6%).
 *  3. Páginas públicas (home, /como-funciona, /empresas, /guias): nenhum "inquilino" nem "comissão" no texto da tela.
 *  4. /ajuda: a resposta de "Esqueci minha senha" começa por "Você não precisa de senha".
 *  Em 390 e 1280 px, com prints.
 * Rodadas fora do lab completo (teto L-5): 30/10, sobre a main com #1553–#1556, no lab-crítico do #1558 (bloco 67).
 * Asserções alteradas pelo prompt 078 (Daniel, 16/11/2026): caso 2 — a escada de /para-proprietarios termina em
 * "16–19 imóveis: 6%" e é seguida da linha de carteiras, não mais de "Plano Gestor: {GESTOR_TEXTO}".
 * Asserções alteradas pela ORDEM-DUET-2165 (alinhamento ao H12, #4402): caso 2 — a escada é uma lista (uma faixa por item),
 * não mais a cadeia com pontos médios; os números e a ordem são os mesmos.
 */
const PROIBIDAS = /\binquilin[oa]s?\b|\bcomiss(ão|ões)\b/i;

for (const [largura, altura] of [[390, 844], [1280, 900]] as const) {
  test.describe(`T438 — VOCAB-A a ${largura}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
    });

    test("1. /seguranca: morar com segurança, morador, sem aluguel nem comissão", async ({ page }) => {
      await page.goto("/seguranca", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Morar com segurança na Viva Nomads");
      const texto = await page.locator("main").innerText();
      expect(texto).toMatch(/\bmorador\b/);
      expect(texto).not.toMatch(PROIBIDAS);
      expect(texto).not.toMatch(/\balugu[eé]l\b|Alugar/i);
      await page.screenshot({ path: `tests/laboratorio/saida/t438-seguranca-${largura}.png`, fullPage: true });
    });

    test("2. /para-proprietarios: 'taxa de serviço' com os números da regra", async ({ page }) => {
      await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
      const texto = await page.locator("main").innerText();
      // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes "A taxa de serviço da Viva é de 12% sobre o valor total do contrato fechado" (12% como regra geral).
      expect(texto).toContain("A taxa de serviço da Viva vai de 12% a 6% sobre o valor mensal × os meses do período, conforme os imóveis ativos do proprietário, uma vez por contrato e uma vez por renovação; a partir de 20 imóveis, a condição é negociada.");
      expect(texto).not.toContain("A taxa de serviço da Viva é de 12%");
      // E805: a escada inteira (12/10/8/6) no lugar da faixa resumida "de 12% a 6%".
      // 078 (Daniel, 16/11/2026): antes "… · 16–19 imóveis: 6%. Plano Gestor: {GESTOR_TEXTO}."; agora a escada termina em
      // "16–19 imóveis: 6%" e vem a linha de carteiras; o Plano Gestor e os 4% são cobrados como ausentes.
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2165, alinhamento ao H12 #4402, decisão ORDEM-DUET-1971): a escada passou de uma
      // cadeia com pontos médios ("1–2 imóveis: 12% · … · 16–19 imóveis: 6%. {carteiras}") a uma lista, uma faixa por
      // item. Os mesmos números, na mesma ordem, colados à abertura e à linha das carteiras; e a lista tem as 4 faixas.
      // ASSERÇÃO ALTERADA (E1375, condição do coordenador ao #4489, 10/12 — commit 5e188dfd8): as carteiras FECHAM o bloco da
      // taxa. A ordem é a escada, a frase da mensalidade (com o "Ver os preços" só quando a chave dos preços está ligada) e a
      // linha das carteiras por último. Os mesmos números e a mesma frase das carteiras, colados, na ordem decidida.
      const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      expect(texto.replace(/\s+/g, " ")).toMatch(
        new RegExp(
          esc("Quanto mais imóveis ativos, menor a taxa: 1–2 imóveis: 12% 3–5 imóveis: 10% 6–15 imóveis: 8% 16–19 imóveis: 6% ") +
            esc("Sem mensalidade: o cadastro é grátis e a taxa só é cobrada quando você aluga.") +
            "(?: Ver os preços)? " +
            esc(TEXTO_CARTEIRAS),
        ),
      );
      // E a linha das carteiras é o último parágrafo do bloco da taxa.
      expect(await page.getByTestId("anunciar-taxa").evaluate((b) => b.lastElementChild?.getAttribute("data-testid"))).toBe("anunciar-carteiras");
      await expect(page.getByTestId("anunciar-taxa-faixas").locator("li")).toHaveText([
        "1–2 imóveis: 12%",
        "3–5 imóveis: 10%",
        "6–15 imóveis: 8%",
        "16–19 imóveis: 6%",
      ]);
      expect(texto).not.toMatch(/Plano Gestor|16 ou mais/i); // ORDEM-DUET-534: antes a negação era de "16–19"
      expect(achadosProibidos(texto).filter((a) => a.id === "plano-gestor-publico" || a.id === "taxa-de-4-publica")).toEqual([]);
      expect(texto).not.toMatch(/taxa negociável|condições negociadas/);
      expect(texto).not.toMatch(PROIBIDAS);
      await page.screenshot({ path: `tests/laboratorio/saida/t438-proprietarios-${largura}.png` });
    });

    for (const rota of ["/", "/como-funciona", "/empresas", "/guias"]) {
      test(`3. ${rota}: nenhum 'inquilino' nem 'comissão' na tela`, async ({ page }) => {
        await page.goto(rota, { waitUntil: "domcontentloaded" });
        expect(await page.locator("body").innerText()).not.toMatch(PROIBIDAS);
      });
    }

    test("4. /ajuda/seguranca: 'Esqueci minha senha' com a resposta nova (fonte única da assistente)", async ({ page }) => {
      // E84: as perguntas moram na página de cada tema ("Segurança e conta").
      await page.goto("/ajuda/seguranca", { waitUntil: "domcontentloaded" });
      expect(await page.content()).toContain("Você não precisa de senha: em Entrar, digite o seu e-mail e use o código de 6 dígitos que enviamos.");
    });
  });
}
