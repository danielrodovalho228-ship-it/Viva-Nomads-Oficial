import { test, expect } from "@playwright/test";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1938: leitura do HTML cru (sem JavaScript) do grafo do E1326 e da /buscar do E1327. */
const ld = (h: string) => [...h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const meta = (h: string, p: string) => (h.match(new RegExp(`<meta property="${p}" content="([^"]*)"`)) || [])[1];

test("leitura crua: /buscar, sitemap e a página de um anúncio real", async ({ request }) => {
  const b = await (await request.get("/buscar")).text();
  const lb = ld(b);
  console.log(`LEITURA|buscar|og:url=${meta(b, "og:url")}|ld=${lb.length}`);
  for (const x of lb) console.log(`LEITURA|buscar-ld|${x.slice(0, 2500)}`);
  const s = await (await request.get("/sitemap.xml")).text();
  const anuncios = [...s.matchAll(/<loc>([^<]*\/imoveis\/[^<]*)<\/loc>/g)].map((m) => m[1]);
  console.log(`LEITURA|sitemap|anuncios=${anuncios.length}|${anuncios.slice(0, 5).join(" ")}`);
  const ids = [...b.matchAll(/href="\/imoveis\/([0-9a-f-]{36})"/g)].map((m) => m[1]);
  const id = ids[0] ?? (anuncios[0] || "").split("/imoveis/")[1];
  console.log(`LEITURA|id=${id}`);
  expect(id, "um anúncio real no laboratório").toBeTruthy();
  const h = await (await request.get(`/imoveis/${id}`)).text();
  const la = ld(h);
  console.log(`LEITURA|anuncio|og:url=${meta(h, "og:url")}|ld=${la.length}`);
  for (const x of la) for (let i = 0; i * 2500 < x.length; i++) console.log(`LEITURA|anuncio-ld|${i}|${x.slice(i * 2500, (i + 1) * 2500)}`);
  const ex = await (await request.get("/imoveis/ube-001")).text();
  console.log(`LEITURA|exemplo|ld=${ld(ex).length}|robots=${(ex.match(/<meta name="robots" content="([^"]*)"/) || [])[1]}`);
});
