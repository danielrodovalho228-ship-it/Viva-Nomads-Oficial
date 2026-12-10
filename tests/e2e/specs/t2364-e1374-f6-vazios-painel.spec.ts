import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2364 — E1374, fornada 6: os vazios do painel com o desenho da família da Viva. Só no laboratório (precisa de sessão).
  Contas novas (sem nada), a 390 e 1280:
    • morador: /dashboard/buscas ("busca"), /dashboard/visitas ("agenda"), /dashboard/candidaturas ("escolha"),
      /dashboard/pedidos ("cidade", bloco de onboarding), /dashboard/mensagens ("conversa");
    • dono: /dashboard/imoveis ("anunciar"), /dashboard/leads ("conversa", bloco de onboarding);
    • um desenho só, à vista, do tamanho do vazio (128×96 no EmptyState e nas mensagens, 192×140 no bloco de onboarding),
      antes do título/frase, sem o ícone de linha e sem rolagem lateral.
  A cobertura de TODOS os vazios do painel (31 EmptyState, 3 blocos, mensagens e avisos) é da trava
  src/lib/e1374-f6-vazios-painel.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `morador.f6.${sufixo}@lab.vivanomads.test`, nome: "Mara Vazio", role: "tenant" as const };
const dono = { email: `dono.f6.${sufixo}@lab.vivanomads.test`, nome: "Dario Vazio", role: "owner" as const };
const ids: { morador?: string; dono?: string } = {};

const EMPTY = [128, 96] as const;
const BLOCO = [192, 140] as const;
const TELAS_MORADOR: [string, string, readonly [number, number]][] = [
  ["/dashboard/buscas", "busca", EMPTY],
  ["/dashboard/visitas", "agenda", EMPTY],
  ["/dashboard/candidaturas", "escolha", EMPTY],
  ["/dashboard/pedidos", "cidade", BLOCO],
  ["/dashboard/mensagens", "conversa", EMPTY],
];
const TELAS_DONO: [string, string, readonly [number, number]][] = [
  ["/dashboard/imoveis", "anunciar", EMPTY],
  ["/dashboard/leads", "conversa", BLOCO],
];

async function conferir(page: Page, rota: string, nome: string, [w, h]: readonly [number, number], largura: number) {
  await page.goto(rota, { waitUntil: "networkidle" });
  const desenho = page.locator(`main svg[data-ilustracao="${nome}"]`);
  await expect(desenho, `${rota}: o desenho "${nome}"`).toHaveCount(1, { timeout: 20_000 });
  await expect(desenho).toBeVisible();
  expect(await page.locator("main svg[data-ilustracao]").count(), `${rota}: um desenho só`).toBe(1);
  const c = (await desenho.boundingBox())!;
  expect(Math.round(c.width), `${rota}: largura`).toBe(w);
  expect(Math.round(c.height), `${rota}: altura`).toBe(h);
  const texto = (await desenho.locator("xpath=following::*[self::h2 or self::p][1]").boundingBox())!;
  expect(c.y + c.height, `${rota}: o desenho antes do texto`).toBeLessThanOrEqual(texto.y);
  await expect(page.getByTestId("estado-vazio-icone"), `${rota}: sem o ícone de linha`).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: `tests/laboratorio/saida/t2364-${rota.split("/").pop()}-${largura}.png` });
}

test.describe("T2364 — E1374 fornada 6: vazios do painel com o desenho da família", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.morador, ids.dono]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — morador: buscas, visitas, candidaturas, pedidos e mensagens`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await entrarNaPagina(page, morador.email, senha);
      for (const [rota, nome, tam] of TELAS_MORADOR) await conferir(page, rota, nome, tam, largura);
    });

    test(`${largura} px — dono: imóveis e interessados`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await entrarNaPagina(page, dono.email, senha);
      for (const [rota, nome, tam] of TELAS_DONO) await conferir(page, rota, nome, tam, largura);
    });
  }
});
