import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";

/*
  t2384 — Ronda de conformidade do Cadastro v2, Lote 2 (divergências #4, #5 e #8; decisões do Gerente de 11/12).
  A prévia ao vivo do assistente real, no Passo 9, contra a prévia do PRÓPRIO protótipo aberto na mesma largura (estilos
  calculados, não pixels: vale em qualquer máquina). 1440: a coluna da direita; 390: a folha "Ver prévia".
  - #4: sem o cabeçalho "Visualização do anúncio · Ao vivo" (a foto é o primeiro elemento do cartão);
  - #5: a pele do protótipo (borda sem sombra, margem interna, tamanho e letra do título, etiquetas em contorno);
  - #8: sem a linha "Resumo: …".
  FICAM (decisões #6 e #7): o "Ver no tamanho real" (computador) e o "Faltam N itens · %".
  Só no laboratório (o assistente pede login).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2384.${sufixo}@lab.vivanomads.test`, nome: "Previa Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const SAIDA = "tests/laboratorio/saida";

/** A pele do cartão da prévia: o que o desenho decide (estilos calculados). */
async function pele(cartao: Locator) {
  return cartao.evaluate((s) => {
    const cs = (e: Element | null) => (e ? getComputedStyle(e) : null);
    const c = cs(s)!;
    const titulo = s.querySelector('[data-testid$="previa-titulo"]');
    const li = s.querySelector("li");
    return {
      sombra: c.boxShadow,
      borda: `${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}`,
      margem: c.paddingTop,
      raio: c.borderTopLeftRadius,
      primeiro: (s.firstElementChild as HTMLElement | null)?.className.includes("aspect-[4/3]") ?? false,
      tituloTamanho: cs(titulo)?.fontSize,
      tituloLetra: cs(titulo)?.fontFamily,
      tituloPeso: cs(titulo)?.fontWeight,
      etiquetaFundo: cs(li)?.backgroundColor,
      etiquetaBorda: li ? `${cs(li)!.borderTopWidth} ${cs(li)!.borderTopStyle} ${cs(li)!.borderTopColor}` : null,
      etiquetaCor: cs(li)?.color,
      etiquetaMargem: li ? `${cs(li)!.paddingTop} ${cs(li)!.paddingLeft}` : null,
    };
  });
}

async function cartaoDaPrevia(page: Page, testid: string, largura: number) {
  if (largura < 1024) {
    await page.getByTestId("v2-ver-previa").first().click();
    const folha = page.getByTestId("v2-folha-previa");
    await expect(folha).toBeVisible({ timeout: 20_000 });
    return folha.getByTestId(testid).first();
  }
  return page.getByTestId(testid).first();
}

test.describe("t2384 — Cadastro v2, Lote 2: a prévia com a pele do protótipo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 240_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await prepararRascunho(ids.dono, `Prévia t2384 ${sufixo}`, { propertyType: "apartamento", furnished: true, petsOk: true }, 0);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const [largura, altura] of [[390, 844], [1440, 900]] as const) {
    test(`${largura} px — Passo 9: a prévia do real com a pele da do protótipo, sem cabeçalho nem resumo`, async ({ browser }) => {
      const pctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
      const proto = await pctx.newPage();
      await proto.goto(rotaDoPrototipo(9, "meio"));
      await expect(proto.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
      const cartaoProto = await cartaoDaPrevia(proto, "v2-previa", largura);
      await expect(cartaoProto).toBeVisible();
      const esperado = await pele(cartaoProto);

      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=disponibilidade`, { waitUntil: "domcontentloaded" });
      await noPasso(page, "disponibilidade", 30_000);
      const cartao = await cartaoDaPrevia(page, "previa-anuncio", largura);
      await expect(cartao).toBeVisible();
      const visto = await pele(cartao);

      // #4 e #8: nada a mais no cartão.
      await expect(cartao).not.toContainText("Ao vivo");
      await expect(cartao).not.toContainText("Resumo:");
      await expect(page.getByTestId("previa-resumo")).toHaveCount(0);
      // #5: a pele, estilo a estilo, igual à do protótipo.
      expect(visto, "a pele da prévia do real = a do protótipo").toEqual(esperado);
      expect(visto.sombra).toBe("none");
      // FICAM: o que falta para publicar; e, no computador, o "Ver no tamanho real".
      await expect(cartao.getByTestId("previa-faltam")).toBeVisible();
      if (largura >= 1024) await expect(cartao.getByRole("button", { name: /tamanho real/i })).toBeVisible();

      await cartao.screenshot({ path: `${SAIDA}/t2384-previa-real-${largura}.png` });
      await cartaoProto.screenshot({ path: `${SAIDA}/t2384-previa-prototipo-${largura}.png` });
      await ctx.close();
      await pctx.close();
    });
  }
});
