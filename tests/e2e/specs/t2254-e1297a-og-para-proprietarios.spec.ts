import { test, expect } from "@playwright/test";

/*
  t2254 — E1297 (a), PR 4325: /para-proprietarios partilha com a imagem da casa. Lê o HTML que o servidor manda (o que o WhatsApp e as
  redes leem) e pede a imagem: og:image aponta /opengraph-image, 1200×630, com texto alternativo, e a imagem responde PNG.
  Fecho da Pista 3: a trava do PR lê o texto dos metadados, e uma imagem comentada ou fora do openGraph passava.
*/
test("/para-proprietarios: og:image da casa no HTML servido, com medidas e texto alternativo, e a imagem responde", async ({ page }) => {
  const html = await (await page.request.get("/para-proprietarios")).text();
  const meta = (p: string) => [...html.matchAll(new RegExp(`<meta property="${p}" content="([^"]*)"`, "g"))].map((m) => m[1]);
  const imagens = meta("og:image");
  expect(imagens.length, "og:image no HTML").toBeGreaterThan(0);
  expect(imagens[0]).toMatch(/\/opengraph-image(\?[^"]*)?$/);
  expect(meta("og:image:width")[0]).toBe("1200");
  expect(meta("og:image:height")[0]).toBe("630");
  // Asserção alterada (aditamento do Gerente de 12/12/2026, auditoria do Astra): antes "estadias de 1 a 6 meses"; a regra diz-se em dias.
  expect(meta("og:image:alt")[0]).toBe("Para proprietários: estadias de 30 a 180 dias");
  const img = await page.request.get(new URL(imagens[0]).pathname + new URL(imagens[0]).search);
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toContain("image/png");
});
