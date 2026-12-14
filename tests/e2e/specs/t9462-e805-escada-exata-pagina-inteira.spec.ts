import { test, expect } from "@playwright/test";

/*
  T9462 — E805 (Gerente, 14/12/2026: a ronda das 22h leu em /para-proprietarios uma tabela granular da taxa que NÃO é a
  aprovada — "1 imóvel 12%, 2 a 3 a 11%, 4 a 6 a 10%, 7 a 10 a 9%, 11 a 14 a 8%, 15 a 19 a 7%, 20+ negociada").
  A trava lê a página INTEIRA (o texto mostrado, não só o bloco da taxa) e fixa a escada aprovada, escrita aqui à mão:
    • cada linha da página que diz "N imóveis: X%" é uma das quatro faixas aprovadas, e as quatro aparecem, uma vez cada;
    • nenhuma faixa da tabela granular aparece, em nenhuma grafia;
    • a partir de 20 imóveis, a condição é negociada (a linha das carteiras).
  Visitante, só leitura, 390 e 1280. @ao-vivo-seguro: depois da fusão, a prova ao vivo roda esta spec em produção.
*/
const ESCADA_APROVADA = ["1–2 imóveis: 12%", "3–5 imóveis: 10%", "6–15 imóveis: 8%", "16–19 imóveis: 6%"];
const CARTEIRAS = "Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva.";
// Uma linha que dá taxa por número de imóveis: "1 imóvel: 12%", "2 a 3 imóveis 11%", "15–19 imóveis — 7%"…
const LINHA_DE_FAIXA = /\b\d+(?:\s*(?:–|-|a|até)\s*\d+)?\+?\s*im[óo]ve(?:l|is)\b[^\n%]{0,40}?\d+(?:,\d+)?\s*%/gi;
// As faixas da tabela granular lida pela ronda (e as taxas que só ela tem), em qualquer grafia.
const GRANULAR = [
  /\b1\s*im[óo]vel\b/i,
  /\b2\s*(?:–|-|a)\s*3\s*im[óo]veis/i,
  /\b4\s*(?:–|-|a)\s*6\s*im[óo]veis/i,
  /\b7\s*(?:–|-|a)\s*10\s*im[óo]veis/i,
  /\b11\s*(?:–|-|a)\s*14\s*im[óo]veis/i,
  /\b15\s*(?:–|-|a)\s*19\s*im[óo]veis/i,
  /(?<![\d,])(?:11|9|7)\s*%/,
];

test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — /para-proprietarios: a página inteira mostra só a escada aprovada`, { tag: ["@E805", "@ao-vivo-seguro"] }, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    const r = await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
    expect(r?.status()).toBe(200);
    await expect(page.getByTestId("anunciar-taxa-faixas").locator("li")).toHaveText(ESCADA_APROVADA);
    const texto = await page.evaluate(() => document.body.innerText);
    const faixas = (texto.match(LINHA_DE_FAIXA) ?? []).map((l) => l.replace(/\s+/g, " ").trim());
    expect(faixas, "as linhas de faixa da página inteira são as quatro aprovadas, uma vez cada").toEqual(ESCADA_APROVADA);
    for (const g of GRANULAR) expect(texto, `nada da tabela granular: ${g}`).not.toMatch(g);
    expect(texto).toContain("a partir de 20 imóveis, a condição é negociada");
    await expect(page.getByTestId("anunciar-carteiras")).toHaveText(CARTEIRAS);
  });
}
