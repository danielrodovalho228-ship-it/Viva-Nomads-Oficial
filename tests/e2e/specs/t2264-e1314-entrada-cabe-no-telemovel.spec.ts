import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2264 — E1314 (ORDEM-DUET-1814): no telemóvel, os dois passos da tela de entrada cabem inteiros na primeira tela,
  sem rolar, a 390×844 e a 390×667 (abaixo de 667 é o limite honesto: relata-se, não se espreme).
   - passo do e-mail: logo, "Voltar ao site", o cartão (foto, título, botão social e a dica do Google quando as flags
     deste build os ligam, "ou", E-mail, Continuar), "Sem senha…", Termos e "Entrar com senha";
   - passo do código: o título, as caixas do código, o botão Entrar, "Reenviar código", "Usar outro e-mail" e
     "O código não chegou?" (Segurança F3a, na mesma linha).
  A prova: a altura do documento ≤ a altura da janela, e cada elemento-chave inteiro dentro da janela.
  A foto (ORDEM-DUET-1828, opção (a) do coordenador; ORDEM-DUET-1833): a altura e o limiar contam os botões sociais de
  facto desenhados. Três combinações, cada uma a 390×844 e a 390×667, com o mesmo critério (sem rolar, nada cortado):
   - sem botões (o aplicativo: user-agent VivaNomadsApp + cookie vn_app=1, em qualquer build; ou um build sem as flags):
     a foto aparece nas duas alturas — inteira em 16:10 a 844, e a 667 com pelo menos 152 px;
   - só o Google: a 844 inteira em 16:10; a 667 não aparece;
   - o Google e a Apple: a 844 aparece com pelo menos 152 px (não cabe inteira em 16:10); a 667 não aparece.
  O Google e a Apple são flags do build (NEXT_PUBLIC_LOGIN_*): cada combinação web só corre no build que a liga; as outras
  ficam puladas com o motivo. A prova das três num servidor está no PR (réplica local).
*/
const GOOGLE = process.env.NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO === "on";
const APPLE = process.env.NEXT_PUBLIC_LOGIN_APPLE_ATIVO === "on" || process.env.TESTES_LOGIN_APPLE === "on";
const UA_APP =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 VivaNomadsApp";
const FOTO_MIN = 152;
type Foto = "16:10" | "faixa" | "nenhuma";
const COMBOS: { nome: string; google: boolean; apple: boolean; foto: Record<844 | 667, Foto> }[] = [
  { nome: "sem botões", google: false, apple: false, foto: { 844: "16:10", 667: "faixa" } },
  { nome: "só o Google", google: true, apple: false, foto: { 844: "16:10", 667: "nenhuma" } },
  { nome: "o Google e a Apple", google: true, apple: true, foto: { 844: "faixa", 667: "nenhuma" } },
];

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

/** Um contexto limpo a 390 px; no aplicativo, com o user-agent e o cookie do app (nenhum botão social, como na t2260). */
async function abrir(browser: Browser, baseURL: string | undefined, altura: number, peloApp: boolean): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: altura },
    storageState: { cookies: [], origins: [] },
    ...(peloApp ? { userAgent: UA_APP } : {}),
  });
  ctx.setDefaultTimeout(15_000);
  ctx.setDefaultNavigationTimeout(30_000);
  if (peloApp) await ctx.addCookies([{ name: "vn_app", value: "1", url: baseURL ?? "http://localhost:3123" }]);
  const page = await ctx.newPage();
  await page.goto("/auth", { waitUntil: "load" });
  if (peloApp) await expect(page.locator("html")).toHaveAttribute("data-app", "1", { timeout: 30_000 });
  return page;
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
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const criadas: string[] = [];
  test.afterAll(async () => {
    await apagarContas(criadas);
  });

  for (const c of COMBOS)
    for (const altura of [844, 667] as const) {
    test(`${c.nome} — 390×${altura}: os dois passos sem rolar, com os elementos-chave inteiros`, async ({ browser, baseURL }) => {
      const doBuild = c.google === GOOGLE && c.apple === APPLE;
      const peloApp = !c.google && !c.apple && !doBuild;
      test.skip(!doBuild && !peloApp, `build com Google ${GOOGLE ? "ligado" : "desligado"} e Apple ${APPLE ? "ligada" : "desligada"}: esta combinação não se desenha aqui`);
      const page = await abrir(browser, baseURL, altura, peloApp);
      const tela = page.getByTestId("login-por-codigo");
      await expect(tela.getByPlaceholder("E-mail")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_000); // os botões sociais só se desenham depois de saber se é o aplicativo
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(page.getByRole("button", { name: "Continuar com o Google" }), "os botões desenhados são os da combinação").toHaveCount(c.google ? 1 : 0);
      await expect(page.getByTestId("login-apple")).toHaveCount(c.apple ? 1 : 0);

      // Passo do e-mail.
      await semRolagem(page, "passo do e-mail");
      const formulario = page.getByTestId("porta-formulario");
      await inteiro(page, "logo", formulario.getByRole("link").first());
      await inteiro(page, "Voltar ao site", page.getByTestId("auth-voltar-site"));
      const foto = page.getByTestId("porta-foto-celular");
      const esperado = c.foto[altura];
      if (esperado === "nenhuma") {
        await expect(foto, `${c.nome} a ${altura} px: a foto não aparece`).toBeHidden();
      } else {
        await inteiro(page, "foto", foto);
        const b = (await foto.boundingBox())!;
        expect(b.height, `a foto mostra o quarto (${b.width}×${b.height})`).toBeGreaterThanOrEqual(FOTO_MIN - 1);
        if (esperado === "16:10") expect(Math.abs(b.height - b.width / 1.6), `foto em 16:10 como no mockup (${b.width}×${b.height})`).toBeLessThanOrEqual(2);
        else expect(b.height, `a faixa nunca passa do 16:10 (${b.width}×${b.height})`).toBeLessThanOrEqual(b.width / 1.6 + 2);
      }
      await inteiro(page, "título", page.getByRole("heading", { level: 1, name: "Entre ou crie sua conta" }));
      if (c.google) {
        await inteiro(page, "botão do Google", page.getByRole("button", { name: "Continuar com o Google" }));
        await inteiro(page, "dica do Google", page.getByTestId("aviso-email-google"));
      }
      if (c.apple) await inteiro(page, "botão da Apple", page.getByTestId("login-apple"));
      if (c.google || c.apple) await inteiro(page, "\"ou\"", page.getByTestId("divisor-ou"));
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
      // Segurança F3a: "O código não chegou?" divide a linha com "Usar outro e-mail" e também cabe.
      await inteiro(page, "O código não chegou?", page.getByTestId("codigo-nao-chega-abrir"));
      await page.context().close();
    });
    }
});
