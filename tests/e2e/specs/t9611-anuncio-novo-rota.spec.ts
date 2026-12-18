import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T9611 — a rota da página nova do anúncio, BLOQUEANTE (cura da mordida da Pista 3 ao #4857, mutantes P3, P4, P5, P6 e
  P14). Corre no lab-critico: o servidor sobe com ANUNCIO_NOVO_ATIVO=on só em execução (no build não), por isso a
  reescrita de /imoveis/:id não existe ali e os fluxos críticos continuam a ver a página de hoje; a rota
  /anuncio-novo/:id responde, porque lê a sinalização no render. Sem sessão, pede a rota real e afirma:
  - 200, a página nova, e o cache do anúncio de 60 s (s-maxage=60), sem private/no-store e sem set-cookie (P3; P6, porque
    uma leitura com sessão não acha o anúncio sem login e dá 404);
  - os metadados da página de hoje: o título do anúncio e o canonical /imoveis/:id (P4);
  - os dados estruturados (JSON-LD) com o título do anúncio (P14);
  - um anúncio que não existe dá 404 (P5).
  As capturas e a candidatura em etapas continuam na t9610 (linhas de base, a pedido). Laboratório; não é prova ao vivo.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const senha = novaSenha();
const sufixo = novoSufixo();
const titulo = `Casa da rota nova ${sufixo}`;
const dono = { email: `dono.t9611.${sufixo}@lab.vivanomads.test`, nome: "Dono Rota", role: "owner" as const };
const ids: Record<string, string> = {};

test.describe("T9611 — a rota da página nova do anúncio: cache de 60 s, metadados, JSON-LD e 404", () => {
  test.skip(!NO_LABORATORIO || process.env.ANUNCIO_NOVO_ATIVO !== "on", "Só no laboratório, com o servidor a ler ANUNCIO_NOVO_ATIVO=on.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.im = await criarImovelPronto(ids.dono, titulo, { ativo: true });
  });

  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("sem sessão: 200, a página nova e o cache do anúncio de 60 s (P3, P6)", async ({ request }) => {
    await request.get(`/anuncio-novo/${ids.im}`); // a primeira resposta aquece a página (ISR)
    const r = await request.get(`/anuncio-novo/${ids.im}`);
    const cache = r.headers()["cache-control"] ?? "";
    console.log(`t9611: status ${r.status()}; cache-control: ${cache}; x-nextjs-cache: ${r.headers()["x-nextjs-cache"] ?? "-"}`);
    expect(r.status()).toBe(200);
    expect(await r.text()).toContain('data-testid="anuncio-novo"');
    expect(cache).toMatch(/(^|[ ,])s-maxage=60([ ,;]|$)/);
    expect(cache).not.toMatch(/no-store|private/);
    expect(r.headers()["set-cookie"] ?? "").toBe("");
  });

  test("os metadados da página de hoje: título e canonical /imoveis/:id (P4)", async ({ request }) => {
    const html = await (await request.get(`/anuncio-novo/${ids.im}`)).text();
    const tituloAba = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
    console.log(`t9611: <title> ${tituloAba}; canonical ${canonical}`);
    expect(tituloAba).toContain(titulo);
    expect(canonical).toMatch(new RegExp(`/imoveis/${ids.im}$`));
  });

  test("os dados estruturados do anúncio (P14)", async ({ request }) => {
    const html = await (await request.get(`/anuncio-novo/${ids.im}`)).text();
    const blocos = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    console.log(`t9611: ${blocos.length} bloco(s) JSON-LD`);
    expect(blocos.some((b) => b.includes(titulo))).toBe(true);
  });

  test("um anúncio que não existe dá 404 (P5)", async ({ request }) => {
    const r = await request.get(`/anuncio-novo/${randomUUID()}`);
    console.log(`t9611: anúncio inexistente → ${r.status()}`);
    expect(r.status()).toBe(404);
  });
});
