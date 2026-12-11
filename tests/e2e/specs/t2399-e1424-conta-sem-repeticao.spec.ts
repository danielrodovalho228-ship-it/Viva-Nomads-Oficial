import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2399 — E1424 (ordem 2397, item 2) @E1424 — sem @ao-vivo-seguro: precisa de sessão e do laboratório.
  Conta sem repetições: um nome, uma vez. No app o cabeçalho de cima diz o nome exato da seção (Perfil, Segurança e
  verificações, Notificações, Ajuda) e a página abre direto no conteúdo — o título e o "‹ Conta" de baixo ficam só
  para o leitor de tela. No site (390, 768 e 1280 px) nada muda: a linha "‹ Conta + título" é o único cabeçalho.
  Morador e proprietário, com a captura de cada tela. O unitário e1424-conta-sem-repeticao.test.ts fixa a regra.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  morador: { email: `mor.t2399.${sufixo}@lab.vivanomads.test`, nome: "Lia Conta", role: "tenant" as const },
  dono: { email: `dono.t2399.${sufixo}@lab.vivanomads.test`, nome: "Rui Conta", role: "owner" as const },
};
const ids: Record<string, string> = {};

const TELAS: [string, string][] = [
  ["/dashboard/conta/perfil", "Perfil"],
  ["/dashboard/conta/seguranca", "Segurança e verificações"],
  ["/dashboard/notificacoes", "Notificações"],
  ["/dashboard/conta/ajuda", "Ajuda"],
];

const titulo = (p: Page, nome: string) => p.getByRole("heading", { level: 1, name: nome, exact: true });

async function abrirTela(p: Page, rota: string, nome: string) {
  await expect(async () => {
    await p.goto(rota, { waitUntil: "domcontentloaded" });
    await expect(titulo(p, nome).first()).toBeAttached({ timeout: 20_000 });
  }, `${rota}: o título "${nome}"`).toPass({ timeout: 90_000 });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** A mesma sessão, aberta como o app (o marcador "VivaNomadsApp" do user-agent liga o cabeçalho curto). */
async function comoApp(browser: Browser, p: Page): Promise<Page> {
  const estado = await p.context().storageState();
  const ctx = await browser.newContext({ storageState: estado, viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile VivaNomadsApp/1.0 (expo)" });
  return ctx.newPage();
}

test.describe("T2399 — E1424: Conta sem repetições, um nome uma vez @E1424", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (precisa de sessão e da chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 300_000 });
  test.beforeAll(async () => {
    ids.morador = await criarConta(contas.morador, senha);
    ids.dono = await criarConta(contas.dono, senha);
    await adm().from("profiles").update({ preferred_mode: "tenant", papel_ativo: "morador" }).eq("id", ids.morador);
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas(Object.values(ids));
  });

  for (const papel of ["morador", "dono"] as const) {
    test(`${papel} 390 px no app — o cabeçalho diz o nome da seção e a página não repete título nem "‹ Conta"`, async ({ browser }, info) => {
      const site = await entrar(browser, contas[papel].email, senha);
      const p = await comoApp(browser, site);
      await site.context().close();
      for (const [rota, nome] of TELAS) {
        await abrirTela(p, rota, nome);
        await expect(p.locator("html")).toHaveAttribute("data-app", "1");
        const cabecalho = p.locator("header.app-only-flex").first();
        await expect(cabecalho.locator("p").first(), `${rota}: o cabeçalho do app diz "${nome}"`).toHaveText(nome);
        await expect(cabecalho.getByRole("button", { name: "Voltar" }), `${rota}: um voltar só, o do cabeçalho`).toHaveCount(1);
        await expect(p.getByTestId("conta-voltar"), `${rota}: sem o "‹ Conta" repetido`).toBeHidden();
        // A linha "‹ Conta + título" inteira fica fora da vista (1 px, recortada) e guarda o H1 para o leitor de tela.
        // Mede-se a linha: a caixa do H1 lá dentro não conta o recorte do pai.
        const linha = p.locator("[data-conta-repete-no-app]");
        await expect(linha, `${rota}: uma linha só da Conta`).toHaveCount(1);
        await expect(linha.getByRole("heading", { level: 1, name: nome, exact: true }), `${rota}: o H1 mora na linha escondida`).toHaveCount(1);
        const caixa = await linha.boundingBox();
        expect(caixa && caixa.width <= 1 && caixa.height <= 1, `${rota}: o título não se repete debaixo do cabeçalho`).toBe(true);
        await info.attach(`${papel}-app-390-${rota.replace(/[/?=]+/g, "-")}.png`, { body: await p.screenshot(), contentType: "image/png" });
      }
      await p.context().close();
    });

    for (const largura of [390, 768, 1280]) {
      test(`${papel} ${largura} px no site — a linha da Conta continua a ser o cabeçalho, com o nome uma vez`, async ({ browser }, info) => {
        const p = await entrar(browser, contas[papel].email, senha);
        await p.setViewportSize({ width: largura, height: largura === 768 ? 1024 : largura === 390 ? 844 : 900 });
        for (const [rota, nome] of TELAS) {
          await abrirTela(p, rota, nome);
          await expect(titulo(p, nome).filter({ visible: true }), `${rota}: um título visível`).toHaveCount(1);
          await info.attach(`${papel}-${largura}-${rota.replace(/[/?=]+/g, "-")}.png`, { body: await p.screenshot({ fullPage: true }), contentType: "image/png" });
        }
        await p.context().close();
      });
    }
  }
});
