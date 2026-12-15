import { test, expect } from "@playwright/test";

/*
  T9462 — E805 (Gerente, 14/12/2026: a ronda das 22h leu em /para-proprietarios uma tabela granular da taxa que NÃO é a
  aprovada — "1 imóvel 12%, 2 a 3 a 11%, 4 a 6 a 10%, 7 a 10 a 9%, 11 a 14 a 8%, 15 a 19 a 7%, 20+ negociada").
  A trava lê a página INTEIRA (o texto mostrado, não só o bloco da taxa) e fixa a escada aprovada, escrita aqui à mão:
    • cada linha da página que diz "N imóveis: X%" é uma das quatro faixas aprovadas, e as quatro aparecem, uma vez cada;
    • nenhuma faixa da tabela granular aparece, em nenhuma grafia;
    • a partir de 20 imóveis, a condição é negociada (a linha das carteiras).
  Visitante, só leitura, 390 e 1280. @ao-vivo-seguro: depois da fusão, a prova ao vivo roda esta spec em produção.
  Evidência (Gerente, ronda de 14/12: "print, endereço exacto, largura e sessão"): cada corrida anexa o print da página
  inteira e uma ficha com o endereço lido, a largura, a sessão (com ou sem o cookie de login), os cookies, as linhas de faixa
  encontradas e as percentagens fora do comparativo com o mercado.
  Os anexos vão embutidos no relatório JSON que a prova ao vivo guarda como artefacto (prova-ao-vivo-<run>).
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

// Palavra do Daniel (14/12/2026, pelo Gerente): a escada é 12, 10, 8 e 6 por número de imóveis, e nenhum outro bloco
// mostra outra escada. A ronda das 12h leu uma escada por valor de contrato (7%, 6% e 5%). Asserção negativa:
//   • nenhuma taxa posta por valor de contrato ("contratos até R$ 10 mil: 7%", "valor do contrato acima de… 6%");
//   • nenhum 5% (o 7% já está em GRANULAR);
//   • fora do comparativo com o mercado (Viva × outras opções, que mostra números de terceiros), as únicas
//     percentagens da página são as da escada aprovada e os 50% da caução.
const POR_VALOR_DE_CONTRATO =
  /(?:R\$\s?\d|valor (?:total )?d[oe] contrato|contratos? (?:de )?(?:até|acima|a partir|entre|maiores|menores))[^\n%]{0,80}?\d+(?:,\d+)?\s*%/i;
const CINCO_POR_CENTO = /(?<![\d,])5(?:,\d+)?\s*%/;
const PERCENTAGENS_PERMITIDAS = ["12%", "10%", "8%", "6%", "50%"];

test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — /para-proprietarios: a página inteira mostra só a escada aprovada`, { tag: ["@E805", "@ao-vivo-seguro"] }, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    const r = await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const texto = await page.evaluate(() => document.body.innerText);
    const faixas = (texto.match(LINHA_DE_FAIXA) ?? []).map((l) => l.replace(/\s+/g, " ").trim());
    // O comparativo com o mercado sai da conta das percentagens (números de terceiros); o resto da página não.
    // Desconta-se por CONTAGEM, não por recorte de texto: cada percentagem do comparativo tira uma ocorrência igual da
    // página inteira. Assim, as quebras de linha do innerText do bloco não precisam de bater carácter a carácter com
    // as do body (um replace que falhasse em silêncio deixaria entrar os números do mercado).
    const PCT = /\d+(?:,\d+)?\s*%/g;
    const normaliza = (p: string) => p.replace(/\s+/g, "");
    const comparativo = page.getByTestId("comparativo-curto");
    const textoComparativo = (await comparativo.count()) ? await comparativo.first().innerText() : "";
    const restantes = (texto.match(PCT) ?? []).map(normaliza);
    const doComparativo = (textoComparativo.match(PCT) ?? []).map(normaliza);
    const naoEncontradas: string[] = []; // verificado depois dos anexos, para a evidência ficar sempre no relatório
    for (const p of doComparativo) {
      const i = restantes.indexOf(p);
      if (i < 0) naoEncontradas.push(p);
      else restantes.splice(i, 1);
    }
    const percentagens = [...new Set(restantes)];
    // A evidência sai antes das asserções: com a página certa ou errada, o print e a ficha ficam no relatório.
    const cookies = await page.context().cookies();
    const ficha = {
      endereco: page.url(),
      status: r?.status() ?? null,
      largura,
      altura: page.viewportSize()?.height ?? null,
      // Sessão de login = o cookie de autenticação do Supabase (sb-…-auth-token); os outros são do site (tráfego, preferências).
      sessao: cookies.some((c) => /^sb-.*-auth-token/.test(c.name)) ? "com sessão de login" : "visitante, sem sessão de login",
      cookies: cookies.map((c) => c.name),
      lidoEm: new Date().toISOString(),
      linhasDeFaixa: faixas,
      percentagensForaDoComparativo: percentagens,
      percentagensDoComparativo: doComparativo,
    };
    await testInfo.attach(`t9462-ficha-${largura}.json`, { body: JSON.stringify(ficha, null, 2), contentType: "application/json" });
    await testInfo.attach(`t9462-pagina-${largura}.png`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    expect(r?.status()).toBe(200);
    await expect(page.getByTestId("anunciar-taxa-faixas").locator("li")).toHaveText(ESCADA_APROVADA);
    expect(faixas, "as linhas de faixa da página inteira são as quatro aprovadas, uma vez cada").toEqual(ESCADA_APROVADA);
    for (const g of GRANULAR) expect(texto, `nada da tabela granular: ${g}`).not.toMatch(g);
    expect(naoEncontradas, "cada percentagem do comparativo está também no texto da página").toEqual([]);
    expect(texto, "nenhuma escada concorrente por valor de contrato").not.toMatch(POR_VALOR_DE_CONTRATO);
    expect(texto, "nenhum 5% na página").not.toMatch(CINCO_POR_CENTO);
    expect(percentagens.filter((p) => !PERCENTAGENS_PERMITIDAS.includes(p)), "fora do comparativo, só as percentagens da escada aprovada e da caução").toEqual([]);
    expect(texto).toContain("a partir de 20 imóveis, a condição é negociada");
    await expect(page.getByTestId("anunciar-carteiras")).toHaveText(CARTEIRAS);
  });
}
