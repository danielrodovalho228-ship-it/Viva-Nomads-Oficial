import { test, expect, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";
import { blocosNoNavegador } from "../../../docs/capturas/anuncio-novo/referencia-celular.mjs";
import { BLOCOS, BLOCOS_APROVADOS, FUNDO, seletorNaPagina, type Largura } from "../../../src/lib/anuncio/blocos-do-anuncio";
import {
  COBERTURA_MINIMA,
  arranjoExigido,
  coberturaComFundo,
  ehCorDoFundo,
  fracaoTapada,
  medirArranjo,
  medirEstrutura,
  semZonas,
  modoDoBloco,
  type Bloco,
  type Caixa,
  type ItemDeTexto,
} from "../../../src/lib/anuncio/fidelidade-por-bloco";

/*
  t9612: página nova do anúncio × o mockup pagina-anuncio-ube003-completa (17/12, ramo mockups, 61b432542), a 390 e a
  1280, MEDIDA POR BLOCO (decisão do coordenador de 18/12, opção A; o LEIA-ME de docs/capturas/anuncio-novo tem as
  cercas). A rota do laboratório /laboratorio/prototipos/anuncio/<largura> mostra o componente REAL (AnuncioNovo), com
  os dados do exemplo UBE-003, na moldura do mockup. Cada bloco da página (data-bloco) compara-se com o mesmo bloco da
  referência (as caixas que a t9613 registou em referencia-<largura>.json):
   1. cobertura: os blocos, a moldura e o fundo limpo cobrem pelo menos 95% da referência e da página;
   2. em cada bloco, até 25% tapado mede-se por píxeis (≤ 0,5%); acima, pela estrutura (textos, tamanhos, espaços);
   3. as zonas tapadas: as notas de desenho (da referência) e os data-fidelidade="tapar" da página (dados e regras);
   4. o arranjo: a ordem dos blocos e o espaço entre vizinhos a ±4 px;
   5. os blocos de BLOCOS_APROVADOS têm de passar (bloco e arranjo entre aprovados). Os outros medem-se e relatam-se
      nas anotações, e passam a contar quando entram na lista, no PR do seu grupo.
  Com GUARDAR_QUADRO_ANUNCIO_NOVO=1 (só no passo das linhas de base), guarda o quadro em quadro-<largura>.png e a medida
  em medida-<largura>.json, para a aproximação. Não pede login.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/anuncio-novo";

interface Imagem {
  data: Uint8Array;
  largura: number;
  altura: number;
}
type BlocoMedido = Bloco & { textos: ItemDeTexto[] };
type Zona = Caixa & { bloco: string };

async function rgba(png: Buffer | string): Promise<Imagem> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

function recortar(img: Imagem, c: Caixa): Imagem {
  const largura = Math.min(c.largura, img.largura - c.x);
  const altura = Math.min(c.altura, img.altura - c.y);
  const data = new Uint8Array(largura * altura * 4);
  for (let y = 0; y < altura; y++) data.set(img.data.subarray(((c.y + y) * img.largura + c.x) * 4, ((c.y + y) * img.largura + c.x + largura) * 4), y * largura * 4);
  return { data, largura, altura };
}

function ehFundo(img: Imagem, fundo: readonly [number, number, number]) {
  return (x: number, y: number) => {
    const i = (y * img.largura + x) * 4;
    return ehCorDoFundo(img.data[i], img.data[i + 1], img.data[i + 2], fundo);
  };
}

/**
 * As zonas data-fidelidade="tapar" da página, com o bloco a que pertencem. oBlocoTodo: a zona é o próprio bloco (a
 * galeria: as fotos são dados); tapa os píxeis, mas os textos dele (o contador) continuam a medir-se pela estrutura.
 */
async function zonasDaPagina(page: Page): Promise<(Zona & { oBlocoTodo: boolean })[]> {
  return page.evaluate(() => {
    const m = document.querySelector('[data-testid="anuncio-prototipo"]')!.getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid="anuncio-prototipo"] [data-fidelidade="tapar"]')].map((e) => {
      const r = e.getBoundingClientRect();
      return { bloco: e.closest("[data-bloco]")?.getAttribute("data-bloco") ?? "", oBlocoTodo: e.hasAttribute("data-bloco"), x: Math.floor(r.x - m.x), y: Math.floor(r.y - m.y), largura: Math.ceil(r.width) + 1, altura: Math.ceil(r.height) + 1 };
    });
  });
}

const local = (z: Caixa, b: Caixa): Caixa => ({ x: z.x - b.x, y: z.y - b.y, largura: z.largura, altura: z.altura });

test.describe("t9612: página nova do anúncio × o mockup de 17/12, a 390 e 1280, medida por bloco", () => {
  for (const largura of [390, 1280] as const satisfies readonly Largura[]) {
    test(`anúncio a ${largura}`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto(`/laboratorio/prototipos/anuncio/${largura}`);
      const quadro = page.getByTestId("anuncio-prototipo");
      await expect(quadro).toBeVisible({ timeout: 30_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });

      // A barra de baixo é sticky: com um ecrã mais baixo que o quadro, a captura apanha-a a meio. Com o ecrã da altura do
      // quadro, fica no fim, como no mockup (onde o ecrã juntado mostra a barra uma vez, no fim).
      const altura = await quadro.evaluate((e) => Math.ceil(e.getBoundingClientRect().height));
      await page.setViewportSize({ width: largura, height: altura + 40 });
      const captura = await quadro.screenshot({ animations: "disabled" });
      const guardar = process.env.GUARDAR_QUADRO_ANUNCIO_NOVO === "1";
      if (guardar) writeFileSync(`${PASTA}/quadro-${largura}.png`, captura);

      const real = await rgba(captura);
      const base = await rgba(`${PASTA}/referencia-${largura}.png`);
      const json = JSON.parse(readFileSync(`${PASTA}/referencia-${largura}.json`, "utf8"));
      const moldura = BLOCOS[largura].filter((b) => b.moldura).map((b) => b.id);
      const refTodos: BlocoMedido[] = json.blocos;
      const ref = refTodos.filter((b) => !moldura.includes(b.id));
      const zonasDaMoldura: Caixa[] = [...json.zonasDaMoldura, ...refTodos.filter((b) => moldura.includes(b.id)).map((b) => b.caixa)];
      // As zonas da referência: as notas de desenho e as de dados e de regra (cerca 3), cada uma com o tipo.
      const notas: Zona[] = json.zonasDaReferencia;

      const lidos = await page.evaluate(blocosNoNavegador, {
        raiz: '[data-testid="anuncio-prototipo"]',
        blocos: BLOCOS[largura].filter((b) => !b.moldura).map((b) => ({ id: b.id, seletor: seletorNaPagina(b) })),
        opcional: true,
      });
      const pag: BlocoMedido[] = lidos.blocos;
      const tapar = await zonasDaPagina(page);

      // Cerca 1: a cobertura, na referência e na página.
      const cobRef = coberturaComFundo(ref, zonasDaMoldura, base, ehFundo(base, FUNDO[largura]));
      const cobPag = coberturaComFundo(pag, [], real, ehFundo(real, FUNDO[largura]));

      // Cercas 2 e 3: cada bloco, por píxeis ou pela estrutura.
      const porBloco = ref.map((r) => {
        const p = pag.find((x) => x.id === r.id);
        if (!p) return { id: r.id, modo: "-", tapado: 0, ok: false, problemas: ["falta na página"] };
        const zonas = [...notas.filter((z) => z.bloco === r.id).map((z) => local(z, r.caixa)), ...tapar.filter((z) => z.bloco === r.id).map((z) => local(z, p.caixa))];
        const tapado = fracaoTapada({ x: 0, y: 0, largura: r.caixa.largura, altura: r.caixa.altura }, zonas);
        const modo = modoDoBloco(tapado);
        if (modo === "estrutura") {
          // Os textos que caem numa zona tapada não se comparam: os da referência pelas zonas da referência, os da página
          // pelos data-fidelidade="tapar" que estão dentro do bloco (as duas em coordenadas do quadro, como as caixas dos
          // textos).
          const e = medirEstrutura(
            semZonas(r.textos, notas.filter((z) => z.bloco === r.id)),
            semZonas(p.textos, tapar.filter((z) => z.bloco === r.id && !z.oBlocoTodo)),
          );
          return { id: r.id, modo, tapado, ok: e.ok, problemas: e.problemas };
        }
        if (p.caixa.largura !== r.caixa.largura || p.caixa.altura !== r.caixa.altura)
          return { id: r.id, modo, tapado, ok: false, problemas: [`tamanho ${p.caixa.largura}×${p.caixa.altura} na página, ${r.caixa.largura}×${r.caixa.altura} no mockup`] };
        const d = diferencaDePixels(recortar(real, p.caixa).data, recortar(base, r.caixa).data, r.caixa.largura, r.caixa.altura, zonas);
        const ok = d.fracao <= TOLERANCIA_FIDELIDADE;
        return { id: r.id, modo, tapado, ok, problemas: ok ? [] : [`${(d.fracao * 100).toFixed(3)}% diferente`] };
      });

      // Cerca 4: o arranjo todo (relatado) e o dos aprovados (exigido).
      const arranjo = medirArranjo(ref, pag);
      const aprovados = BLOCOS_APROVADOS[largura];
      const exigido = arranjoExigido(ref, pag, aprovados);

      const medida = { largura, cobertura: { referencia: cobRef, pagina: cobPag }, caixasNaPagina: pag.map(({ id, caixa }) => ({ id, caixa })), porBloco, arranjo: arranjo.problemas, aprovados, exigido };
      if (guardar) writeFileSync(`${PASTA}/medida-${largura}.json`, `${JSON.stringify(medida, null, 2)}\n`);
      for (const b of porBloco)
        test.info().annotations.push({ type: `bloco ${largura}`, description: `${b.id} (${b.modo}, ${(b.tapado * 100).toFixed(1)}% tapado): ${b.ok ? "passa" : b.problemas.slice(0, 3).join("; ")}` });
      test.info().annotations.push({ type: `arranjo ${largura}`, description: arranjo.problemas.join(" | ") || "igual ao mockup" });

      expect(cobRef, `${largura}: a cobertura da referência`).toBeGreaterThanOrEqual(COBERTURA_MINIMA);
      expect(cobPag, `${largura}: a cobertura da página (conteúdo sem data-bloco fora dos blocos baixa-a)`).toBeGreaterThanOrEqual(COBERTURA_MINIMA);
      expect(porBloco.filter((b) => aprovados.includes(b.id) && !b.ok).map((b) => `${b.id}: ${b.problemas.join("; ")}`), `${largura}: blocos aprovados`).toEqual([]);
      expect(exigido, `${largura}: o arranjo dos blocos aprovados`).toEqual([]);
    });
  }
});
