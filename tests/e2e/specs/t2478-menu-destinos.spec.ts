import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2478 — destinos do menu (mockup menu-destinos-celular.html, aprovado pelo Daniel, 12/12/2026), tela 14: a entrada do
  "Anuncie o seu imóvel".
   Asserção alterada (SM-4, coordenador 15/12): /dashboard/anunciar leva ao cadastro (/dashboard/imoveis/novo), sem
   mostrar a entrada (estacionada). Antes: a entrada com "Como é o cadastro", "Quanto custa" e "Começar o cadastro".
  A 390 e a 1280 px, sem estouro horizontal, com as capturas.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `dono.t2478.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const ids: string[] = [];
const CAPTURAS = process.env.CAPTURAS_MENU;

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}
async function capturar(p: Page, nome: string, w: number) {
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/${nome}-${w}.png`, fullPage: true, animations: "disabled" });
}

test.describe("T2478 — menu tela 14: a entrada do Anuncie", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(conta, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: /dashboard/anunciar leva ao cadastro`, async ({ browser }) => {
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });

      // Asserção alterada (SM-4, coordenador 15/12): uma entrada só para anunciar. /dashboard/anunciar já não mostra a
      // entrada da tela 14 (estacionada em components/anuncio/entrada-anunciar-estacionada.tsx): leva ao cadastro, o
      // destino do convite "Anunciar meu imóvel" do seletor, por um redirecionamento temporário.
      await p.goto("/dashboard/anunciar", { waitUntil: "domcontentloaded" });
      await expect(p).toHaveURL(/\/dashboard\/imoveis\/novo(\?.*)?$/, { timeout: 40_000 });
      await expect(p.getByTestId("anunciar-entrada")).toHaveCount(0);
      await semEstouro(p);
      await capturar(p, "t14-cadastro", w);
      await p.context().close();
    });
  }
});
