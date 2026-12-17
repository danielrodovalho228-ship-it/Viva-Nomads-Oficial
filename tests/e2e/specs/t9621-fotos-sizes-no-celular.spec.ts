import { expect, test, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  Frente de desempenho, parte 3 (§28 do coordenador, 17/12): fotos com o `sizes` certo por superfície. Prova: no
  celular, o maior pedido de foto a no máximo cerca de 2× a largura mostrada — a régua do limite 4 da t9609 (#4854):
  densidade 2, cada foto pede no máximo o MENOR tamanho do Next que cobre 2× a largura mostrada.

  Duas travas, a 360, 390 e 414 px, em todas as superfícies públicas com foto e nas Ferramentas do painel:
  (1) TETO: o que o navegador BAIXA de cada foto (os pedidos ao /_next/image, pela rede) não passa do permitido pela
      maior largura em que essa foto aparece na página. Pela rede e não pelo currentSrc: quando a mesma foto já veio
      maior (a galeria do anúncio e os cartões dos parecidos mostram as mesmas fotos no laboratório), o navegador
      reaproveita a cópia em cache e não baixa nada — o currentSrc mostraria um "estouro" que não custa um byte.
  (2) PISO: nenhuma foto otimizada fica com menos de 1,9× a largura mostrada (o `sizes` não pode subestimar a largura
      e deixar a foto desfocada).
*/
const TAMANHOS = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];
const permitida = (m: number) => TAMANHOS.find((t) => t >= Math.ceil(m * 2)) ?? Math.ceil(m * 2);
const PUBLICAS = ["/", "/buscar?local=Uberl%C3%A2ndia", "/parceiros", "/parceiros/avaliadores", "/empresas", "/para-proprietarios", "/como-funciona", "/quem-somos", "/auth"];

type Mostrada = { arquivo: string; w: number | null; mostrada: number; onde: string };
const arquivoDe = (src: string) => {
  const u = new URL(src, "http://x");
  return u.pathname.endsWith("/_next/image") ? { arquivo: u.searchParams.get("url") ?? "", w: Number(u.searchParams.get("w")) } : { arquivo: u.pathname, w: null };
};

/** Abre a rota, desce a página toda (as fotos preguiçosas carregam) e devolve o que foi baixado e o que foi mostrado. */
async function medir(page: Page, rota: string) {
  const baixados = new Map<string, number>();
  const ouvir = (r: { url(): string }) => {
    const { arquivo, w } = arquivoDe(r.url());
    if (w) baixados.set(arquivo, Math.max(baixados.get(arquivo) ?? 0, w));
  };
  page.on("request", ouvir);
  await page.goto(rota, { waitUntil: "load" });
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  page.off("request", ouvir);
  const brutas = await page.evaluate(() =>
    [...document.images]
      .filter((im) => im.complete && im.naturalWidth > 0 && !(im.currentSrc || im.src).startsWith("data:"))
      .map((im) => ({ src: im.currentSrc || im.src, mostrada: im.getBoundingClientRect().width, onde: (im.closest("[data-testid]") as HTMLElement | null)?.dataset.testid ?? "" })),
  );
  const mostradas: Mostrada[] = brutas.map((b) => ({ ...arquivoDe(b.src), mostrada: b.mostrada, onde: b.onde }));
  return { baixados, mostradas };
}

function conferir(rota: string, { baixados, mostradas }: Awaited<ReturnType<typeof medir>>) {
  const maiorMostrada = new Map<string, number>();
  // A régua da t9609: só conta como foto o que aparece com 48 px ou mais (ícones e a marca escondida no menu ficam fora).
  for (const m of mostradas.filter((x) => x.mostrada >= 48)) maiorMostrada.set(m.arquivo, Math.max(maiorMostrada.get(m.arquivo) ?? 0, m.mostrada));
  const teto = [...baixados]
    .filter(([arquivo]) => maiorMostrada.has(arquivo))
    .filter(([arquivo, w]) => w > permitida(maiorMostrada.get(arquivo)!))
    .map(([arquivo, w]) => `${rota}: ${arquivo} baixada a ${w} para ${Math.round(maiorMostrada.get(arquivo)!)} px (permitido ${permitida(maiorMostrada.get(arquivo)!)})`);
  const piso = mostradas
    .filter((m) => m.w !== null && m.mostrada >= 48 && m.w < 1.9 * m.mostrada)
    .map((m) => `${rota}: ${m.onde || m.arquivo} a ${m.w} para ${Math.round(m.mostrada)} px (desfocada)`);
  return { teto, piso, baixadas: baixados.size };
}

test.describe.configure({ mode: "serial", timeout: 300_000 });
test.skip(!NO_LABORATORIO);

for (const largura of [360, 390, 414]) {
  test.describe(`a ${largura} px`, () => {
    test.use({ viewport: { width: largura, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    test(`T9621-${largura}a: superfícies públicas e um anúncio — nenhuma foto baixada acima de ~2× a largura mostrada, nenhuma desfocada`, async ({ page }) => {
      const teto: string[] = [];
      const piso: string[] = [];
      let baixadas = 0;
      for (const rota of PUBLICAS) {
        const r = conferir(rota, await medir(page, rota));
        teto.push(...r.teto);
        piso.push(...r.piso);
        baixadas += r.baixadas;
      }
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "load" });
      const anuncio = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].map((a) => new URL(a.href).pathname).find((p) => /^\/imoveis\/[^/]+$/.test(p)) ?? null);
      expect(anuncio, "a busca do laboratório tem um anúncio").not.toBeNull();
      const r = conferir("/imoveis/[id]", await medir(page, anuncio!));
      teto.push(...r.teto);
      piso.push(...r.piso);
      baixadas += r.baixadas;
      expect(baixadas, "a régua mediu fotos de facto").toBeGreaterThan(20);
      expect(teto, "fotos baixadas acima do permitido").toEqual([]);
      expect(piso, "fotos desfocadas").toEqual([]);
    });

    test(`T9621-${largura}b: Ferramentas do painel — a mesma régua`, async ({ browser }) => {
      const senha = novaSenha();
      const sufixo = novoSufixo();
      const ids = [await criarConta({ email: `dono.t9621.${largura}.${sufixo}@lab.vivanomads.test`, nome: "Dina Régua", role: "owner" }, senha)];
      try {
        await criarImovelPronto(ids[0], `Studio Régua ${sufixo}`, { ativo: true });
        const ctx = await browser.newContext({ viewport: { width: largura, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        const page = await entrarNaPagina(await ctx.newPage(), `dono.t9621.${largura}.${sufixo}@lab.vivanomads.test`, senha);
        const r = conferir("/dashboard/ferramentas", await medir(page, "/dashboard/ferramentas"));
        await ctx.close();
        expect(r.baixadas, "as Ferramentas têm fotos").toBeGreaterThan(0);
        expect(r.teto, "fotos baixadas acima do permitido").toEqual([]);
        expect(r.piso, "fotos desfocadas").toEqual([]);
      } finally {
        await apagarContas(ids);
      }
    });
  });
}
