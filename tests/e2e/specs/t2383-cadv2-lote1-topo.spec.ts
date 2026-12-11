import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso, type PassoCadastro } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";

/*
  t2383 — Ronda de conformidade do Cadastro v2, lote 1 (o topo da moldura). Trava nascida vermelha.
  No protótipo aprovado (docs/capturas/e1328-cadastro-v2), o topo do site põe o logótipo e o "Sair" no contentor do
  formulário e da prévia (max-w-6xl): a 1440, o logótipo começa onde começa o formulário e o "Sair" acaba onde acaba a
  prévia; a 390, os dois a 16 px das bordas. O "Sair" é só a palavra.
  Mede-se o real contra o PRÓPRIO protótipo, aberto na mesma largura (posições, não pixels: vale em qualquer máquina).
  Passos 1, 4 e 9 (com e sem prévia lateral, rodapé com e sem "Voltar"). Só no laboratório (o assistente pede login).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2383.${sufixo}@lab.vivanomads.test`, nome: "Topo Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const PASSOS: [PassoCadastro, number][] = [["tipo", 1], ["detalhes", 4], ["disponibilidade", 9]];

/** As bordas do logótipo ([data-logo], a marca e o nome) e do "Sair", no topo do site. */
async function topo(page: Page) {
  const header = page.locator("header").first();
  const logo = await header.locator("[data-logo]").first().boundingBox();
  const sair = header.getByRole("link", { name: "Sair", exact: true });
  const caixa = await sair.boundingBox();
  // O fim da palavra (o link tem área de toque à volta): a caixa do texto, pelo Range.
  const fimDoTexto = await sair.evaluate((a) => {
    const t = [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim() === "Sair") ?? a;
    const r = document.createRange();
    r.selectNodeContents(t);
    return r.getBoundingClientRect().right;
  });
  return { logoX: Math.round(logo!.x), sairDireita: Math.round(caixa!.x + caixa!.width), fimDoTexto: Math.round(fimDoTexto), icones: await sair.locator("svg").count() };
}

test.describe("t2383 — Cadastro v2, lote 1: o topo da moldura igual ao protótipo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 240_000 });
  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await prepararRascunho(ids.dono, `Topo t2383 ${sufixo}`, { propertyType: "apartamento" }, 0);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const [largura, altura] of [[390, 844], [1440, 900]] as const) {
    test(`${largura} px — logótipo e "Sair" onde o protótipo os põe; "Sair" sem ícone`, async ({ browser }) => {
      const pctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
      const proto = await pctx.newPage();
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const falhas: string[] = [];
      for (const [passo, n] of PASSOS) {
        await proto.goto(rotaDoPrototipo(n, "meio"));
        await expect(proto.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
        const esperado = await topo(proto);
        await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=${passo}`, { waitUntil: "domcontentloaded" });
        await noPasso(page, passo, 30_000);
        const visto = await topo(page);
        if (visto.icones !== 0) falhas.push(`${passo} a ${largura}: o "Sair" tem ${visto.icones} ícone(s); o protótipo, nenhum`);
        if (Math.abs(visto.logoX - esperado.logoX) > 1) falhas.push(`${passo} a ${largura}: o logótipo começa em ${visto.logoX} px; no protótipo, em ${esperado.logoX} px`);
        if (Math.abs(visto.fimDoTexto - esperado.fimDoTexto) > 1) falhas.push(`${passo} a ${largura}: o "Sair" acaba em ${visto.fimDoTexto} px; no protótipo, em ${esperado.fimDoTexto} px`);
      }
      await ctx.close();
      await pctx.close();
      expect(falhas, "o topo do assistente real no sítio do protótipo").toEqual([]);
    });
  }
});
