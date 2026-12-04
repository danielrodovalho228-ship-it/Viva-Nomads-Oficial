import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2264 — E1314 (ORDEM-DUET-1814): no telemóvel, os dois passos da tela de entrada cabem inteiros na primeira tela,
  sem rolar, a 390×844 e a 390×667 (abaixo de 667 é o limite honesto: relata-se, não se espreme).
   - passo do e-mail: logo, "Voltar ao site", o cartão (foto, título, botão social e a dica do Google quando as flags
     deste build os ligam, "ou", E-mail, Continuar), "Sem senha…", Termos e "Entrar com senha";
   - passo do código: o título, as caixas do código, o botão Entrar, "Reenviar código" e "Usar outro e-mail".
  A prova: a altura do documento ≤ a altura da janela, e cada elemento-chave inteiro dentro da janela.
  A foto (ORDEM-DUET-1828, opção (a) do coordenador): só aparece com altura para mostrar o quarto — janela de pelo menos
  ALTURA_MIN_FOTO px (medida no PR). A 390×667 não há foto; a 390×844 a foto aparece inteira, em 16:10, como no mockup.
*/
const ALTURA_MIN_FOTO = 760;

async function inteiro(page: Page, nome: string, sel: Locator): Promise<void> {
  await expect(sel, `${nome}: visível`).toBeVisible();
  const b = await sel.boundingBox();
  const alt = page.viewportSize()!.height;
  expect(b, `${nome}: sem caixa`).not.toBeNull();
  expect(b!.y, `${nome}: começa acima da janela`).toBeGreaterThanOrEqual(0);
  expect(b!.y + b!.height, `${nome}: termina abaixo da janela (${alt})`).toBeLessThanOrEqual(alt);
}

async function semRolagem(page: Page, passo: string): Promise<void> {
  const { doc, janela } = await page.evaluate(() => ({ doc: document.documentElement.scrollHeight, janela: window.innerHeight }));
  expect(doc, `${passo}: a página rola (documento ${doc} > janela ${janela})`).toBeLessThanOrEqual(janela);
}

async function pedirCodigo(page: Page, email: string): Promise<void> {
  await liberarLimiteCodigo();
  const tela = page.getByTestId("login-por-codigo");
  await expect(async () => {
    if (await page.getByTestId("campo-codigo").isVisible()) return;
    const campo = tela.getByPlaceholder("E-mail");
    if ((await campo.inputValue({ timeout: 4_000 })) !== email) await campo.fill(email, { timeout: 4_000 });
    await tela.getByRole("button", { name: "Continuar", exact: true }).click({ timeout: 4_000 });
    await expect(page.getByTestId("campo-codigo")).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 45_000 });
}

test.describe("T2264 — E1314: a tela de entrada cabe na primeira tela do telemóvel", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 30_000 });
  const criadas: string[] = [];
  test.afterAll(async () => {
    await apagarContas(criadas);
  });

  for (const altura of [844, 667]) {
    test(`390×${altura}: os dois passos sem rolar, com os elementos-chave inteiros`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: altura });
      await page.goto("/auth", { waitUntil: "load" });
      const tela = page.getByTestId("login-por-codigo");
      await expect(tela.getByPlaceholder("E-mail")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_000); // os botões sociais só se desenham depois de saber se é o aplicativo
      await page.evaluate(() => window.scrollTo(0, 0));

      // Passo do e-mail.
      await semRolagem(page, "passo do e-mail");
      const formulario = page.getByTestId("porta-formulario");
      await inteiro(page, "logo", formulario.getByRole("link").first());
      await inteiro(page, "Voltar ao site", page.getByTestId("auth-voltar-site"));
      const foto = page.getByTestId("porta-foto-celular");
      if (altura >= ALTURA_MIN_FOTO) {
        await inteiro(page, "foto", foto);
        const b = (await foto.boundingBox())!;
        expect(Math.abs(b.height - b.width / 1.6), `foto em 16:10 como no mockup (${b.width}×${b.height})`).toBeLessThanOrEqual(2);
      } else {
        await expect(foto, `abaixo de ${ALTURA_MIN_FOTO} px de altura a foto não aparece`).toBeHidden();
      }
      await inteiro(page, "título", page.getByRole("heading", { level: 1, name: "Entre ou crie sua conta" }));
      const google = page.getByRole("button", { name: "Continuar com o Google" });
      if (await google.count()) {
        await inteiro(page, "botão do Google", google);
        await inteiro(page, "dica do Google", page.getByTestId("aviso-email-google"));
      }
      const apple = page.getByTestId("login-apple");
      if (await apple.count()) await inteiro(page, "botão da Apple", apple);
      if ((await google.count()) + (await apple.count()) > 0) await inteiro(page, "\"ou\"", page.getByTestId("divisor-ou"));
      await inteiro(page, "rótulo E-mail", page.getByTestId("rotulo-email"));
      await inteiro(page, "campo E-mail", tela.getByPlaceholder("E-mail"));
      await inteiro(page, "Continuar", page.getByTestId("entrada-continuar"));
      await inteiro(page, "Sem senha…", page.getByTestId("nota-sem-senha"));
      await inteiro(page, "Termos", page.getByRole("link", { name: "Termos de Uso" }));
      await inteiro(page, "Entrar com senha", page.getByTestId("entrar-com-senha"));

      // Passo do código (com um e-mail do tamanho dos do laboratório).
      const email = `e1314-${altura}-${novoSufixo()}@lab.vivanomads.test`;
      criadas.push(await criarConta({ email, nome: "Clara Cabe", role: "tenant" }, novaSenha()));
      await pedirCodigo(page, email);
      await expect(page.getByRole("heading", { level: 1, name: "Digite o código" })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await semRolagem(page, "passo do código");
      await inteiro(page, "título", page.getByRole("heading", { level: 1, name: "Digite o código" }));
      await inteiro(page, "caixas do código", page.getByTestId("caixas-codigo"));
      await inteiro(page, "Entrar", tela.getByRole("button", { name: "Entrar", exact: true }));
      await inteiro(page, "Reenviar código", page.getByTestId("reenviar-codigo"));
      await inteiro(page, "Usar outro e-mail", tela.getByRole("button", { name: "Usar outro e-mail" }));
    });
  }
});
