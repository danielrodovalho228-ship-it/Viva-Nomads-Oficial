import { test, expect } from "@playwright/test";

/*
  T9464 — E962 (Gerente, 14/12/2026, ronda de prova das 09h: a frase da caução no passo 3 da home oscilou entre a ronda
  das 03h, com a cláusula de devolução, e a das 09h, só com «paga direto ao proprietário»). A frase fica numa fonte única
  (PASSO_ASSINATURA_HOME, src/lib/faixas.ts). Esta spec lê a frase MOSTRADA no passo 3, escrita aqui à mão, letra a letra.
  Visitante, só leitura, 390 e 1280. @ao-vivo-seguro: depois da fusão, a prova ao vivo roda esta spec em produção, e
  cada corrida anexa a ficha (endereço, largura, sessão, hora, a frase lida) e o print do passo. Se a frase oscilar
  outra vez, o relatório mostra qual foi lida, quando e em que commit.
*/
const APROVADA =
  "Caução de 50% do aluguel da estadia, no máximo 3 vezes o valor mensal, paga direto ao proprietário, que a devolve no fim da estadia, depois da vistoria de saída. Contrato assinado digitalmente, com validade jurídica.";

test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — home, passo 3: a frase da caução é a aprovada, com a cláusula de devolução`, { tag: ["@E962", "@ao-vivo-seguro"] }, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    const r = await page.goto("/", { waitUntil: "domcontentloaded" });
    const titulo = page.locator("h3", { hasText: "Assine com segurança" });
    await expect(titulo).toHaveCount(1);
    const frase = titulo.locator("xpath=following-sibling::p[1]");
    await frase.scrollIntoViewIfNeeded();
    const lida = ((await frase.textContent()) ?? "").replace(/\s+/g, " ").trim();
    const cookies = await page.context().cookies();
    const ficha = {
      endereco: page.url(),
      status: r?.status() ?? null,
      largura,
      altura: page.viewportSize()?.height ?? null,
      sessao: cookies.some((c) => /^sb-.*-auth-token/.test(c.name)) ? "com sessão de login" : "visitante, sem sessão de login",
      lidoEm: new Date().toISOString(),
      fraseLida: lida,
    };
    await testInfo.attach(`t9464-ficha-${largura}.json`, { body: JSON.stringify(ficha, null, 2), contentType: "application/json" });
    await testInfo.attach(`t9464-passo3-${largura}.png`, { body: await titulo.locator("xpath=..").screenshot(), contentType: "image/png" });
    expect(r?.status()).toBe(200);
    expect(lida).toBe(APROVADA);
  });
}
