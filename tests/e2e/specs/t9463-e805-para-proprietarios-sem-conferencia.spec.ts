import { test, expect } from "@playwright/test";

/*
  T9463 — E805 (Gerente, 14/12/2026, ronda de prova das 09h: "/para-proprietarios ainda diz «depois da conferência do
  imóvel»"). Regra do Daniel de 13/12/2026: a vistoria de entrada e de saída diz-se «vistoria» em todo o lado.
  /para-proprietarios não tem nenhum dos outros sentidos da palavra (documentos, código de conferência, fiscal, cidade),
  por isso a trava lê a página INTEIRA mostrada e pede zero «conferência», em qualquer grafia. A vistoria de saída, onde
  a página fala da devolução da caução, diz-se «vistoria».
  Visitante, só leitura, 390 e 1280. @ao-vivo-seguro: depois da fusão, a prova ao vivo roda esta spec em produção.
  Evidência (como na t9462): cada corrida anexa o print da página inteira e uma ficha com o endereço lido, a largura, a
  sessão e cada trecho com «conferência» encontrado (vazio quando está certo). Vão no relatório JSON da prova ao vivo.
*/
const CONFERENCIA = /.{0,60}confer[êe]ncia.{0,40}/gi;

test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — /para-proprietarios: a página inteira não diz «conferência»`, { tag: ["@E805", "@ao-vivo-seguro"] }, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    const r = await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const texto = await page.evaluate(() => document.body.innerText);
    // O HTML inteiro também (textos escondidos, alt das imagens, dados estruturados), para nada escapar à leitura.
    const html = await page.content();
    const trechos = (texto.match(CONFERENCIA) ?? []).map((l) => l.replace(/\s+/g, " ").trim());
    const trechosHtml = (html.match(CONFERENCIA) ?? []).map((l) => l.replace(/\s+/g, " ").trim());
    const cookies = await page.context().cookies();
    const ficha = {
      endereco: page.url(),
      status: r?.status() ?? null,
      largura,
      altura: page.viewportSize()?.height ?? null,
      sessao: cookies.some((c) => /^sb-.*-auth-token/.test(c.name)) ? "com sessão de login" : "visitante, sem sessão de login",
      cookies: cookies.map((c) => c.name),
      lidoEm: new Date().toISOString(),
      trechosComConferencia: trechos,
      trechosComConferenciaNoHtml: trechosHtml,
    };
    console.log(`FICHA t9463 ${largura}: ${JSON.stringify(ficha)}`);
    await testInfo.attach(`t9463-ficha-${largura}.json`, { body: JSON.stringify(ficha, null, 2), contentType: "application/json" });
    await testInfo.attach(`t9463-pagina-${largura}.png`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    expect(r?.status()).toBe(200);
    expect(trechos, "o texto mostrado não diz «conferência»").toEqual([]);
    expect(trechosHtml, "o HTML (escondidos, alt, dados estruturados) não diz «conferência»").toEqual([]);
    expect(texto).toContain("depois da vistoria de saída");
  });
}
