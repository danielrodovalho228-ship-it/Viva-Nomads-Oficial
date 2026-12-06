import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";

/*
  T2257 — E1297 (b), PR 4326: a prévia de partilha do perfil público do avaliador (o do piloto, Rogério, "Novo na Viva")
  traz a descrição própria — no HTML servido, em <meta name="description"> E no og:description que o WhatsApp lê —, e
  nunca a descrição genérica da home nem o nome da pessoa. Fecho da Pista 3: a trava do PR lia a função e o texto do
  generateMetadata; o que sai no HTML não era provado.
*/
test.describe("T2257 — E1297 (b): descrição própria na prévia do perfil do avaliador", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  let numero = "";
  test.beforeAll(async () => {
    const { data, error } = await adm().from("avaliadores_perfil_publico").select("numero").eq("nome_publico", "Rogério Silva").eq("cidade", "Uberlândia").single();
    if (error) throw error;
    numero = data.numero as string;
  });

  test("HTML servido: description e og:description com o texto do perfil, sem a home e sem o nome", async ({ page }) => {
    const res = await page.request.get(`/avaliadores/${numero}`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    const um = (re: RegExp) => [...html.matchAll(re)].map((m) => m[1].replace(/&amp;/g, "&"));
    const esperado = `Avaliador nº ${numero} da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva.`;
    expect(um(/<meta name="description" content="([^"]*)"/g)).toEqual([esperado]);
    const og = um(/<meta property="og:description" content="([^"]*)"/g);
    expect(og.every((d) => d === esperado), `og:description: ${JSON.stringify(og)}`).toBe(true);
    const home = await (await page.request.get("/")).text();
    const daHome = [...home.matchAll(/<meta name="description" content="([^"]*)"/g)].map((m) => m[1]);
    for (const d of daHome) expect(html).not.toContain(`content="${d}"`);
    expect(html.match(/<meta[^>]+(description)[^>]*>/g)?.join(" ") ?? "").not.toContain("Rogério");
  });
});
