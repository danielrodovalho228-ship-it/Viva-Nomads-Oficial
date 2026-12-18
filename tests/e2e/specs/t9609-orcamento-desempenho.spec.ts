import { test, expect, type Page, type Response } from "@playwright/test";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import {
  JS_KB_POR_ROTA,
  ORCAMENTO,
  conteudoEstoura,
  DIVIDA_FOTOS,
  casosDeFotos,
  catraca,
  chavesVistas,
  dividaNaoVista,
  chaveDoCaso,
  estourosDeFotos,
  maiorMostradaPorEndereco,
  catracaJs,
  DIVIDA_JS,
  mediana,
  ttfbEstoura,
  type FotoMedida,
} from "../fixtures/orcamento-desempenho";

/*
  T9609 — Orçamento de desempenho (frente de desempenho, decisão do coordenador de 17/12). O que já foi curado não volta
  a piorar sem alguém dar por isso. Quatro limites, medidos no laboratório (next start + Supabase local):
    1. telas do morador (390 px, logado): conteúdo em até 2 s — mediana de 3 cargas quentes;
    2. /buscar: TTFB abaixo de 300 ms quando vem da cache — 1 carga fria descartada, mediana de 5 quentes;
    3. peso do JS por rota (KB em gzip, só o JS do próprio site) — orçamento em JS_KB_POR_ROTA;
    4. fotos no celular (390 px, densidade 2): a largura PEDIDA não passa do tamanho do Next que cobre 2× a mostrada.
  As regras de corte são puras (tests/e2e/fixtures/orcamento-desempenho.ts) e provadas no npm test. Cada limite tem aqui
  uma CONTRAPROVA: o mesmo instrumento, diante de uma violação feita de propósito, tem de dizer que estourou. Sem isso, um
  instrumento cego passaria sempre verde.
  Só no laboratório: na prévia da Vercel a rede até ao servidor entra nos tempos, e as metas não são dessa rede.
*/

const BASE = (process.env.TESTES_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const CELULAR = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } as const;
const VISITANTE = { cookies: [], origins: [] };

/** "Minha moradia" do menu do morador (src/config/menu-por-papel.ts), com a Visão geral e as Mensagens. */
const TELAS_MORADOR = [
  "/dashboard",
  "/dashboard/favoritos",
  "/dashboard/buscas",
  "/dashboard/pedidos",
  "/dashboard/candidaturas",
  "/dashboard/propostas",
  "/dashboard/visitas",
  "/dashboard/contratos",
  "/dashboard/locacoes",
  "/dashboard/mensagens",
  "/dashboard/notificacoes",
] as const;

/** As telas do dono no menu único (Meus imóveis, Contratos e dinheiro, Ferramentas) fora das do morador. */
const TELAS_DONO = [
  "/dashboard/imoveis",
  "/dashboard/leads",
  "/dashboard/pedidos-cidade",
  "/dashboard/fechamento",
  "/dashboard/ganhos",
  "/dashboard/garantias",
  "/dashboard/recibos",
  "/dashboard/ferramentas",
  "/dashboard/agenda",
  "/dashboard/simulador",
  "/dashboard/orcamentos",
] as const;

/** Nome de rota do anúncio no orçamento de JS (o id muda de laboratório para laboratório). */
const ROTA_ANUNCIO = "/imoveis/[id]";

function anotar(o: string): void {
  console.log(`[t9609] ${o}`);
  test.info().annotations.push({ type: "medida", description: o });
}

// ── 1. Conteúdo ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Sonda posta antes de a página nascer: marca o instante (desde o início da navegação) em que o esqueleto de
 * carregamento já saiu e há um título visível no <main>. É o "conteúdo" que o morador vê.
 */
function sondaDeConteudo(): void {
  const w = window as unknown as { __conteudoMs: number | null };
  w.__conteudoMs = null;
  const ver = (): void => {
    if (w.__conteudoMs !== null) return;
    const esqueleto = document.querySelector('[role="status"][aria-label^="Carregando"]');
    const titulo = [...document.querySelectorAll("main h1, main h2, main [role='heading']")].find(
      (h) => (h.textContent ?? "").trim() !== "" && h.getBoundingClientRect().height > 0,
    );
    if (!esqueleto && titulo) {
      w.__conteudoMs = performance.now();
      return;
    }
    requestAnimationFrame(ver);
  };
  requestAnimationFrame(ver);
}

async function tempoAteConteudo(page: Page, rota: string): Promise<number> {
  await page.goto(rota, { waitUntil: "commit" });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __conteudoMs: number | null }).__conteudoMs), {
      message: `${rota}: o conteúdo (título no <main>, sem esqueleto) não apareceu`,
      timeout: 30_000,
      intervals: [50],
    })
    .not.toBeNull();
  expect(new URL(page.url()).pathname, `${rota}: a tela abriu sem desviar (sessão do morador)`).toBe(rota);
  return Math.round((await page.evaluate(() => (window as unknown as { __conteudoMs: number }).__conteudoMs)) ?? 0);
}

// ── 2. TTFB ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Do pedido até aos cabeçalhos da resposta (o fetch resolve aí); o corpo é lido e descartado. */
async function medirTtfb(url: string): Promise<number> {
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const t0 = performance.now();
  const r = await fetch(url, {
    headers: { "x-vn-origem": "e2e", ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}) },
    redirect: "manual",
  });
  const ms = performance.now() - t0;
  await r.arrayBuffer();
  expect(r.status, `${url} deve responder 200`).toBe(200);
  return Math.round(ms);
}

// ── 3. JS ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** KB (gzip) do JS do próprio site que a página carrega até à rede assentar. Página nova = sem cache do navegador. */
async function pesoDoJsKb(page: Page, rota: string): Promise<number> {
  const origem = new URL(BASE).origin;
  const corpos: Promise<number>[] = [];
  const ouvir = (r: Response): void => {
    if (r.request().resourceType() !== "script" || new URL(r.url()).origin !== origem) return;
    corpos.push(r.body().then((b) => gzipSync(b).length, () => 0));
  };
  page.on("response", ouvir);
  await page.goto(rota, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  page.off("response", ouvir);
  const bytes = (await Promise.all(corpos)).reduce((a, b) => a + b, 0);
  expect(bytes, `${rota}: nenhum JS do site foi visto (instrumento cego)`).toBeGreaterThan(0);
  return Math.round(bytes / 1024);
}

// ── 4. Fotos ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Rola a página devagar até ao fim para as fotos preguiçosas serem pedidas, espera que cheguem, e lê cada foto: o que
 * pediu e a largura mostrada. Acerto com a Code 7 (§32): medir só as já carregadas deixava de fora 5 dos 6 atalhos da
 * home (o otimizador ainda os gerava); conta toda a foto que já escolheu o que pedir (currentSrc), carregada ou não.
 */
async function fotosDaPagina(page: Page): Promise<FotoMedida[]> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 200));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 300));
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page
    .waitForFunction(() => [...document.images].filter((im) => im.getBoundingClientRect().width >= 48 && im.currentSrc).every((im) => im.complete), null, { timeout: 20_000 })
    .catch(() => {});
  return page.evaluate(() =>
    [...document.images]
      .filter((im) => (im.complete && im.naturalWidth > 0) || im.currentSrc !== "")
      .map((im) => ({ src: im.currentSrc || im.src, mostrada: im.getBoundingClientRect().width, natural: im.naturalWidth }))
      // Foto: raster, mostrada com 48 px ou mais (ícones e avatares mínimos ficam de fora), e não é ladrilho do mapa.
      .filter((f) => f.mostrada >= 48 && !f.src.startsWith("data:") && !/\.svg(\?|$)/.test(f.src) && !f.src.includes("basemaps.cartocdn.com")),
  );
}

/** O primeiro link da página `de` cujo caminho bate com `padrao` (para as superfícies com parâmetro). */
async function primeiroLink(page: Page, de: string, padrao: RegExp): Promise<string | null> {
  await page.goto(de, { waitUntil: "domcontentloaded" });
  const achar = () =>
    page.evaluate(
      (fonte) =>
        [...document.querySelectorAll<HTMLAnchorElement>("a[href]")]
          .map((a) => new URL(a.href, location.href))
          .filter((u) => u.origin === location.origin)
          .map((u) => u.pathname)
          .find((p) => new RegExp(fonte).test(p)) ?? null,
      padrao.source,
    );
  await expect.poll(achar, { timeout: 15_000 }).not.toBeNull().catch(() => {});
  return achar();
}

async function rotaDeUmAnuncio(page: Page): Promise<string> {
  const r = await primeiroLink(page, "/buscar", /^\/imoveis\/[^/]+$/);
  expect(r, "a /buscar do laboratório lista ao menos um anúncio").not.toBeNull();
  return r as string;
}

/**
 * As superfícies das fotos: as páginas públicas com conteúdo (sem as de entrada, código, laboratório e QA), as com
 * parâmetro achadas por um link real, e as telas do morador. Fora: /imoveis-perto-de/[slug] e /avaliadores/[numero], que
 * o laboratório não semeia (nenhum link os leva lá: o teste ficaria sempre pulado). Unidade da contagem (§32): imagem por superfície e por
 * largura mostrada.
 */
interface Superficie {
  nome: string;
  conta: "visitante" | "morador" | "dono";
  /** Caminho a abrir quando não é o próprio nome (a 404). */
  abrir?: string;
  /** Resposta esperada (200, salvo a 404). */
  status?: number;
  /** Com parâmetro: a superfície de onde sai o link, e o caminho do link. */
  de?: string;
  padrao?: RegExp;
}
const PUBLICAS = [
  "/", "/buscar", "/cidades", "/como-funciona", "/comparar", "/empresas", "/favoritos", "/guia-fotos", "/guias",
  "/para-proprietarios", "/parceiros", "/parceiros/avaliadores", "/parceiros/buscar", "/parceiros/fotografos", "/pedidos",
  "/precos", "/sobre", "/seguranca", "/avaliadores", "/ajuda", "/app/boas-vindas", "/modelodenegocio", "/roi",
  "/simulacao", "/tributario", "/auth",
];
const SUPERFICIES_FOTOS: Superficie[] = [
  ...PUBLICAS.map((nome) => ({ nome, conta: "visitante" as const })),
  { nome: ROTA_ANUNCIO, conta: "visitante", de: "/buscar", padrao: /^\/imoveis\/[^/]+$/ },
  { nome: "/cidades/[cidade]", conta: "visitante", de: "/cidades", padrao: /^\/cidades\/[^/]+$/ },
  { nome: "/cidades/[cidade]/[polo]", conta: "visitante", de: "/cidades/[cidade]", padrao: /^\/cidades\/[^/]+\/[^/]+$/ },
  { nome: "/guias/[slug]", conta: "visitante", de: "/guias", padrao: /^\/guias\/[^/]+$/ },
  { nome: "/parceiros/[slug]", conta: "visitante", de: "/parceiros/buscar", padrao: /^\/parceiros\/(?!buscar$|ativar$|avaliadores$|fotografos$)[^/]+$/ },
  { nome: "/proprietario/[id]", conta: "visitante", de: ROTA_ANUNCIO, padrao: /^\/proprietario\/[^/]+$/ },
  { nome: "/ajuda/[tema]", conta: "visitante", de: "/ajuda", padrao: /^\/ajuda\/(?!fale-com-a-viva$)[^/]+$/ },
  // Acerto com a Code 7 (§32): a "/quem-somos" dela é a página não encontrada (não há rota), com os destaques da 404.
  { nome: "/[nao-encontrada]", conta: "visitante", abrir: "/quem-somos", status: 404 },
  ...TELAS_MORADOR.map((nome) => ({ nome, conta: "morador" as const })),
  // Acerto com a Code 7 (§32): as telas do dono (conta proprietario, um anúncio) que não repetem uma do morador.
  ...TELAS_DONO.map((nome) => ({ nome, conta: "dono" as const })),
];

/** O endereço real de uma superfície (as com parâmetro seguem o link a partir da superfície de origem). */
async function resolver(page: Page, s: Superficie): Promise<string | null> {
  if (!s.de || !s.padrao) return s.abrir ?? s.nome;
  const origem = SUPERFICIES_FOTOS.find((o) => o.nome === s.de);
  const de = origem ? await resolver(page, origem) : s.de;
  return de === null ? null : primeiroLink(page, de, s.padrao);
}

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

test.describe("T9609 — orçamento de desempenho", () => {
  // Em ordem, num worker, sem pular o resto quando um falha (o "serial" esconderia as medidas seguintes).
  test.describe.configure({ mode: "default" });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "só no projeto do site (chromium)");
    test.skip(!NO_LABORATORIO, "as metas são do laboratório (next start local), não da rede até à prévia");
  });

  test.describe("1. telas do morador: conteúdo em até 2 s", () => {
    test.use({ storageState: authFile("inquilino"), ...CELULAR });

    for (const rota of TELAS_MORADOR) {
      test(`${rota}: conteúdo em até ${ORCAMENTO.conteudoMoradorMs} ms (390 px, morador)`, async ({ page }) => {
        await page.addInitScript(sondaDeConteudo);
        const ms: number[] = [];
        for (let i = 0; i < 4; i++) {
          const t = await tempoAteConteudo(page, rota);
          if (i > 0) ms.push(t); // a 1.ª carga aquece o servidor
        }
        const m = mediana(ms);
        anotar(`conteúdo ${rota}: mediana ${m} ms (${ms.join(", ")})`);
        expect(conteudoEstoura(m), `${rota}: conteúdo em ${m} ms (${ms.join(", ")}); limite ${ORCAMENTO.conteudoMoradorMs} ms`).toBe(false);
      });
    }

    test("contraprova: a mesma tela, com a resposta atrasada 2,2 s, estoura", async ({ page }) => {
      await page.addInitScript(sondaDeConteudo);
      await tempoAteConteudo(page, "/dashboard"); // aquece
      await page.route(
        (u) => u.pathname === "/dashboard",
        async (route) => {
          if (route.request().resourceType() !== "document") return route.continue();
          const resposta = await route.fetch();
          await new Promise((r) => setTimeout(r, 2200));
          await route.fulfill({ response: resposta });
        },
      );
      const t = await tempoAteConteudo(page, "/dashboard");
      anotar(`contraprova do conteúdo: ${t} ms`);
      expect(t, "o atraso entra na medida").toBeGreaterThanOrEqual(2200);
      expect(conteudoEstoura(t), "o instrumento acusa a tela lenta").toBe(true);
    });
  });

  test.describe("2. /buscar: TTFB abaixo de 300 ms quando vem da cache", () => {
    test(`/buscar: TTFB < ${ORCAMENTO.ttfbBuscarCacheMs} ms (mediana de 5 cargas quentes)`, async () => {
      await medirTtfb(`${BASE}/buscar`); // fria: descartada
      const ms: number[] = [];
      for (let i = 0; i < 5; i++) ms.push(await medirTtfb(`${BASE}/buscar`));
      const m = mediana(ms);
      anotar(`TTFB /buscar: mediana ${m} ms (${ms.join(", ")})`);
      expect(ttfbEstoura(m), `/buscar: TTFB ${m} ms (${ms.join(", ")}); limite < ${ORCAMENTO.ttfbBuscarCacheMs} ms`).toBe(false);
    });

    test("contraprova: um servidor que demora 350 ms estoura; o mesmo sem demora não", async () => {
      let demora = 350;
      const srv: Server = createServer((_q, r) => {
        setTimeout(() => r.writeHead(200, { "content-type": "text/plain" }).end("ok"), demora);
      });
      await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
      try {
        const url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/`;
        await medirTtfb(url);
        const lento = mediana([await medirTtfb(url), await medirTtfb(url), await medirTtfb(url)]);
        demora = 0;
        const rapido = mediana([await medirTtfb(url), await medirTtfb(url), await medirTtfb(url)]);
        anotar(`contraprova do TTFB: lento ${lento} ms, rápido ${rapido} ms`);
        expect(ttfbEstoura(lento), `servidor lento: ${lento} ms`).toBe(true);
        expect(ttfbEstoura(rapido), `servidor rápido: ${rapido} ms`).toBe(false);
      } finally {
        await new Promise((ok) => srv.close(ok));
      }
    });
  });

  test.describe("3. peso do JS por rota", () => {
    test.use(CELULAR);

    test("o JS do site em cada rota cabe no orçamento", async ({ browser }) => {
      const medido: Record<string, number> = {};
      const visitante = await browser.newContext({ ...CELULAR, storageState: VISITANTE, baseURL: BASE });
      const pv = await visitante.newPage();
      const anuncio = await rotaDeUmAnuncio(pv);
      await visitante.close();
      for (const [nome, rota, estado] of [
        ["/", "/", VISITANTE],
        ["/buscar", "/buscar", VISITANTE],
        [ROTA_ANUNCIO, anuncio, VISITANTE],
        ["/dashboard", "/dashboard", authFile("inquilino")],
      ] as const) {
        const ctx = await browser.newContext({ ...CELULAR, storageState: estado, baseURL: BASE });
        medido[nome] = await pesoDoJsKb(await ctx.newPage(), rota);
        await ctx.close();
      }
      anotar(`JS (KB gzip): ${JSON.stringify(medido)}`);
      // §40: o /dashboard é a única dívida de JS (teto em DIVIDA_JS); as outras rotas falham à primeira violação.
      const r = catracaJs(medido, JS_KB_POR_ROTA, DIVIDA_JS);
      expect(r.estouros, "rotas acima do orçamento de JS (ou do teto da dívida)").toEqual([]);
      expect(r.sairDaDivida, "dívida de JS que já cabe no orçamento: tirar da lista").toEqual([]);
    });

    test("contraprova: um script do site inchado em 600 KB estoura o orçamento da /", async ({ browser }) => {
      const ctx = await browser.newContext({ ...CELULAR, storageState: VISITANTE, baseURL: BASE });
      const page = await ctx.newPage();
      let inchado = false;
      await page.route("**/_next/static/chunks/**/*.js", async (route) => {
        if (inchado) return route.continue();
        inchado = true;
        const r = await route.fetch();
        // Bytes aleatórios: o gzip não os encolhe, como não encolheria código novo de verdade.
        const peso = `\n/*${randomBytes(600 * 1024).toString("base64")}*/\n`;
        await route.fulfill({ response: r, body: Buffer.concat([await r.body(), Buffer.from(peso)]) });
      });
      const kb = await pesoDoJsKb(page, "/");
      await ctx.close();
      anotar(`contraprova do JS: / com ${kb} KB`);
      expect(inchado, "um script do site passou pela rota").toBe(true);
      expect(catracaJs({ "/": kb }, JS_KB_POR_ROTA, DIVIDA_JS).estouros, "o instrumento acusa o JS inchado").toHaveLength(1);
    });
  });

  test.describe("4. fotos no celular: no máximo cerca de 2× a largura mostrada (catraca da dívida, §32)", () => {
    for (const sup of SUPERFICIES_FOTOS) {
      test(`${sup.nome}: fotos até ${ORCAMENTO.fatorFoto}× a largura mostrada, ou na dívida sem piorar (390 px, ${sup.conta})`, async ({ browser }) => {
        const opcoes = {
          ...CELULAR,
          isMobile: true,
          hasTouch: true,
          storageState: sup.conta === "morador" ? authFile("inquilino") : sup.conta === "dono" ? authFile("proprietario") : VISITANTE,
          baseURL: BASE,
        };
        // Resto da parte 3 (18/12): o endereço resolve-se NOUTRO contexto. Resolvido na mesma página, o /proprietario/[id]
        // vinha do anúncio, cuja galeria deixa a mesma foto a 828 na cache, e o Chrome reusava-a no mosaico de 215 px.
        const ctxDoEndereco = await browser.newContext(opcoes);
        const destino = await resolver(await ctxDoEndereco.newPage(), sup).finally(() => ctxDoEndereco.close());
        const ctx = await browser.newContext(opcoes);
        try {
          const page = await ctx.newPage();
          test.skip(destino === null, `${sup.nome}: sem exemplo no laboratório`);
          const resposta = await page.goto(destino as string, { waitUntil: "load" });
          expect(resposta?.status(), `${sup.nome}: a resposta`).toBe(sup.status ?? 200);
          // Acerto com a Code 7 (§32): a superfície que redireciona não é superfície (a /precos cai na /, a /pedidos na
          // entrada, a /avaliadores na /parceiros/avaliadores): as fotos contam uma vez, onde a página está. Se um dia
          // deixar de redirecionar, passa a ser medida aqui sem mudar nada.
          const chegou = new URL(page.url()).pathname;
          test.skip(!sup.de && chegou !== destino, `${sup.nome}: redireciona para ${chegou} (as fotos contam lá)`);
          const fotos = await fotosDaPagina(page);
          const casos = casosDeFotos(sup.nome, fotos, BASE);
          anotar(`fotos ${sup.nome} (${destino}): ${fotos.length} medidas, ${casos.length} acima de ${ORCAMENTO.fatorFoto}×`);
          for (const c of casos) anotar(`caso "${chaveDoCaso(c)}": ${c.pedida},`);
          // Resto da parte 3 (18/12): o endereço de cada estouro, para achar a foto que a régua do código não explica.
          const maior = maiorMostradaPorEndereco(fotos);
          for (const e of estourosDeFotos(fotos)) anotar(`  estouro: ${e} (o mesmo endereço mostrado até ${maior.get(e.slice(0, e.indexOf(": pediu"))) ?? "?"} px)`);
          const vistas = chavesVistas(sup.nome, fotos, BASE);
          for (const k of dividaNaoVista(sup.nome, DIVIDA_FOTOS, vistas)) anotar(`não visto (depende dos dados): "${k}"`);
          expect(catraca(sup.nome, casos, DIVIDA_FOTOS, vistas), `${sup.nome}: catraca das fotos`).toEqual({ novos: [], pioraram: [], sairDaLista: [] });
        } finally {
          await ctx.close();
        }
      });
    }

    test("contraprova: a home com sizes=100vw em todas as fotos é acusada pela catraca", async ({ browser }) => {
      const ctx = await browser.newContext({ ...CELULAR, storageState: VISITANTE, baseURL: BASE });
      const page = await ctx.newPage();
      await page.route(
        (u) => u.pathname === "/",
        async (route) => {
          if (route.request().resourceType() !== "document") return route.continue();
          const r = await route.fetch();
          const html = (await r.text()).replace(/sizes="[^"]*"/g, 'sizes="100vw"');
          await route.fulfill({ response: r, body: html });
        },
      );
      await page.goto("/", { waitUntil: "load" });
      const fotos = await fotosDaPagina(page);
      await ctx.close();
      const r = catraca("/", casosDeFotos("/", fotos, BASE), DIVIDA_FOTOS, chavesVistas("/", fotos, BASE));
      anotar(`contraprova das fotos: ${r.novos.length} novos e ${r.pioraram.length} piorados, em ${fotos.length} fotos`);
      expect(r.novos.length + r.pioraram.length, "a catraca acusa a foto pedida grande demais").toBeGreaterThan(0);
    });
  });
});
