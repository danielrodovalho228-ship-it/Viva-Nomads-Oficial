import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TEXTO_ENDERECO_EXATO } from "../../../src/lib/visitas/endereco-visita";
import { REGRA_CAUCAO } from "../../../src/lib/caucao-regra";
import { FRASE_VISTORIAS } from "../../../src/lib/anuncio/pagina-nova";

/*
  T9610 — página nova do anúncio (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do
  coordenador de 17/12). Só no laboratório e só com a página nova ligada no build (ANUNCIO_NOVO_ATIVO=on, o input
  so_capturas_anuncio_novo das linhas de base); fora disso salta, porque a página servida é a de hoje.
  Sem sessão, a 390 e a 1280:
  - a página nova abre com as regras decididas (A21, caução pela regra, Vistorias de entrada e de saída) e a Disponibilidade;
  - "Pedir para morar" abre a candidatura em etapas de hoje (Revisar solicitação), sem trocar de página;
  - o HTML sem sessão fica abaixo dos 367 000 bytes e vai para cache (cache-control público, nada de no-store);
  - as capturas da página e do mockup, lado a lado, ficam em docs/capturas/anuncio-novo para a revisão.
  Laboratório; não é prova ao vivo no site.
*/
test.use({ storageState: { cookies: [], origins: [] } });

const PASTA = "docs/capturas/anuncio-novo";
const TETO_HTML = 367_000;
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t9610.${sufixo}@lab.vivanomads.test`, nome: "Lúcia Lado", role: "owner" as const };
const ids: Record<string, string> = {};

test.describe("T9610 — página nova do anúncio: regras, candidatura em etapas, cache e capturas", () => {
  // Só no passo das capturas das linhas de base (a reescrita ligada no BUILD; MOCKUP_ANUNCIO_NOVO vem desse passo). No
  // lab-critico a sinalização só liga em execução, sem a reescrita: ali corre a t9611, sobre a rota /anuncio-novo/:id.
  test.skip(!NO_LABORATORIO || process.env.ANUNCIO_NOVO_ATIVO !== "on" || !process.env.MOCKUP_ANUNCIO_NOVO, "Só no passo das capturas das linhas de base, com a página nova ligada no build.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    mkdirSync(PASTA, { recursive: true });
    ids.dono = await criarConta(dono, senha);
    ids.im = await criarImovelPronto(ids.dono, `Casa da página nova ${sufixo}`, { ativo: true });
  });

  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("o HTML sem sessão cabe no teto e vai para cache", async ({ request }) => {
    await request.get(`/imoveis/${ids.im}`); // a primeira resposta aquece a página (ISR)
    const r = await request.get(`/imoveis/${ids.im}`);
    expect(r.status()).toBe(200);
    const corpo = await r.body();
    const cache = r.headers()["cache-control"] ?? "";
    console.log(`t9610: HTML ${corpo.length} bytes; cache-control: ${cache}; x-nextjs-cache: ${r.headers()["x-nextjs-cache"] ?? "-"}`);
    expect(corpo.toString("utf8")).toContain('data-testid="anuncio-novo"');
    expect(corpo.length).toBeLessThan(TETO_HTML);
    expect(cache).not.toMatch(/no-store|private/);
    expect(r.headers()["set-cookie"] ?? "").toBe("");
  });

  for (const largura of [390, 1280] as const) {
    test(`a ${largura}: regras, Disponibilidade e a candidatura em etapas`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto(`/imoveis/${ids.im}`);
      const nova = page.getByTestId("anuncio-novo");
      await expect(nova).toBeVisible();
      await expect(nova).toContainText(TEXTO_ENDERECO_EXATO);
      await expect(nova).toContainText(FRASE_VISTORIAS);
      // A 390 (grupo 1) a caução está nos custos da cabeça e a coluna do preço não aparece; a 1280, na caixa do preço.
      if (largura === 390) {
        await expect(page.getByTestId("anuncio-novo-caucao-cabeca")).toContainText(REGRA_CAUCAO);
        await expect(page.getByTestId("anuncio-novo-caucao")).toBeHidden();
      } else await expect(page.getByTestId("anuncio-novo-caucao")).toHaveText(`Caução: ${REGRA_CAUCAO}.`);
      await expect(nova.getByRole("heading", { name: "Disponibilidade" })).toBeVisible();
      await page.screenshot({ path: `${PASTA}/pagina-${largura}.png`, fullPage: true });

      // A 390 pede-se pela barra de baixo (como no mockup); a 1280, pelo botão da caixa do preço.
      await page.getByTestId(largura === 390 ? "barra-solicitar" : "anuncio-novo-cta").click();
      const janela = page.getByTestId("solicitacao-passo");
      await expect(janela).toBeVisible();
      await expect(janela).toContainText("Revisar solicitação");
      await expect(page).toHaveURL(new RegExp(`/imoveis/${ids.im}$`));
      await page.screenshot({ path: `${PASTA}/candidatura-${largura}.png` });
    });

    test(`a ${largura}: a captura do mockup de 17/12, para o lado a lado`, async ({ page }) => {
      const pasta = process.env.MOCKUP_ANUNCIO_NOVO;
      test.skip(!pasta, "sem a pasta do mockup (MOCKUP_ANUNCIO_NOVO)");
      await page.setViewportSize({ width: largura, height: 1000 });
      await page.goto(`file://${resolve(pasta!)}/${largura === 390 ? "celular" : "desktop"}-17-12.html`);
      await page.screenshot({ path: `${PASTA}/mockup-${largura}.png`, fullPage: true });
    });
  }
});
