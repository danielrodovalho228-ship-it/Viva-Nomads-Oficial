import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T704 — E265 (reprova do E259 no QA, 30/10): as fotos dos cartões de tipo do Passo 1 aparecem sem o selo "Imagem
  ilustrativa" por cima (dava cara de modelo pronto). As 9 fotos seguem carregando (E1328: decorativas, com o nome do
  tipo ao lado, na mesma linha).
  Desktop (1280) e celular (390).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t704.${sufixo}@lab.vivanomads.test`, nome: "Sel Sem", role: "owner" as const };
const ids: { dono?: string } = {};

test.describe("T704 — E265: Passo 1 sem selo sobre as fotos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px: os 9 tipos com foto e sem selo por cima`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      // Direto no Passo 1 (a conta nova abriria antes a qualificação inicial).
      await p.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o grupo é o fieldset "Tipo do imóvel" (rádios nativos, em linhas);
      // os nove estão à vista (saiu o "Ver mais tipos" do E607); a foto é decorativa (alt="") e o nome do tipo é o texto
      // da linha, ao lado da foto — por isso a prova do "nada por cima" é que o centro de cada foto é a própria foto.
      const linha = p.getByRole("group", { name: "Tipo do imóvel" });
      await expect(linha).toBeVisible({ timeout: 30_000 });
      await expect(p.getByTestId("tipos-ver-mais")).toHaveCount(0);
      const fotos = linha.locator('label[data-testid^="v2-tipo-"] img');
      await expect(fotos).toHaveCount(9);
      await expect(linha.locator('label[data-testid^="v2-tipo-"]')).toHaveText(["Apartamento", "Casa", "Studio / kitnet", "Casa de condomínio", "Cobertura", "Loft", "Flat / apart-hotel", "Quarto privativo", "Chácara/Sítio"]);
      for (let i = 0; i < 9; i++) {
        const img = fotos.nth(i);
        // Ao centro da tela: o rodapé fixo do assistente não conta como "por cima".
        // "instant": o <html> tem scroll-smooth, e medir no meio da animação apanhava a foto ainda fora do lugar.
        await img.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await expect(img).toBeVisible();
        await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 15_000 }).toBe(true);
        expect(await img.getAttribute("alt")).toBe("");
        const porCima = await img.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return topo === el ? null : topo ? `${topo.tagName.toLowerCase()}[${(topo as HTMLElement).dataset.testid ?? topo.className}]` : "fora da tela";
        });
        expect(porCima, `foto ${i + 1}: nada por cima do centro da foto`).toBeNull();
      }
      // Nada escrito por cima das fotos.
      await expect(linha.getByText("Imagem ilustrativa")).toHaveCount(0);
      await expect(p.getByTestId("selo-ilustrativa")).toHaveCount(0);
      await fotos.first().scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t704-passo1-${largura}.png` });
      await p.context().close();
    });
  }
});
