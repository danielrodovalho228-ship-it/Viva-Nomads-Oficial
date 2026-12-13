import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirConta, abrirGrupo, abrirMenu, contagemDoSino, destinoDoMenu, faixa } from "../fixtures/menu-unico";

/*
  T905 — E496 (guarda, sessão real): vindo de /dashboard/notificacoes#avisos, o PRIMEIRO toque em "Início" leva ao
  painel. Dois caminhos: (a) a página aberta direto pelo endereço com #avisos; (b) o caminho do relato — Início → sino →
  "Ver todas" → Início. 390 e 1280. Local (modo demonstração e build de produção) o primeiro clique sempre navegou; esta
  guarda roda com a sessão e os dados reais do laboratório, onde o relato aconteceu.
  Asserção alterada (E1427, menu único, Daniel 11/12): no computador o topo de abas saiu — o "Início" é o do ≡ da faixa (no
  celular, o da barra de baixo). O sino é o da faixa. A aba Conta (caminho (c), do E1404) saiu: os avisos moram no sino da
  faixa e na linha Notificações da Conta, dentro do ≡, com a mesma contagem.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `inicio.t905.${sufixo}@lab.vivanomads.test`, nome: "Ines Inicio", role: "owner" as const };
const ids: string[] = [];

test.describe("T905 — E496: Início navega no primeiro clique vindo dos avisos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(pessoa, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const w of [1280, 390] as const) {
    test(`a ${w} px: um clique em Início basta (direto, pelo sino e, no celular, pela Conta do ≡)`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w === 390, hasTouch: w === 390 });
      const p = await entrarNaPagina(await ctx.newPage(), pessoa.email, senha);

      const umCliqueNoInicio = async (via: string) => {
        await expect(p.locator("#avisos")).toBeVisible({ timeout: 30_000 });
        // Asserção alterada (E1427): no computador, o Início do ≡ (o topo de abas saiu); no celular, o da barra de baixo.
        // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, o
        // Início era um item direto do ≡; agora é a "Visão geral" dentro de "Ferramentas do morador" (o mesmo /dashboard).
        if (w === 1280) {
          await abrirMenu(p);
          await abrirGrupo(p, "ferramentas-morador");
        }
        // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): a Visão geral do morador é
        // /dashboard?modo=morador (grava o modo e abre o Início, o mesmo /dashboard); a barra do celular segue em /dashboard.
        const alvo = w === 1280 ? "/dashboard?modo=morador" : "/dashboard";
        const inicio = w === 1280 ? destinoDoMenu(p, alvo).first() : p.getByRole("link", { name: "Início", exact: true }).locator("visible=true").first();
        await expect(inicio).toHaveAttribute("href", alvo);
        if (w === 390) await inicio.tap();
        else await inicio.click();
        // UM clique: o painel abre sem segundo toque (a página de avisos sai da tela).
        await expect(p, `${via} @${w}`).toHaveURL((u) => u.pathname === "/dashboard", { timeout: 20_000 });
        await expect(p.locator("#avisos"), `${via} @${w}`).toHaveCount(0, { timeout: 20_000 });
      };

      // (a) Direto pelo endereço.
      await p.goto("/dashboard/notificacoes#avisos", { waitUntil: "domcontentloaded" });
      await umCliqueNoInicio("direto");

      // (b) O caminho do relato: sino → "Ver todas" → Início.
      await p.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
      await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
      await faixa(p).getByRole("button", { name: /^Notificações/ }).click();
      await p.locator('[data-testid$="-ver-todas"]').locator("visible=true").first().click();
      await expect(p).toHaveURL(/\/dashboard\/notificacoes#avisos$/, { timeout: 30_000 });
      await umCliqueNoInicio("sino");

      // (c) Barra decidida (E1404, 11/12; Pista 3, triagem da ordem 664): no celular os avisos moravam também na aba Conta da
      // barra de baixo, com a contagem do sino, e na linha Notificações da tela Conta.
      // Asserção alterada (E1427, menu único, Daniel 11/12): a aba Conta saiu. A contagem lê-se no sino da faixa e na linha
      // Notificações da Conta, dentro do ≡; o mesmo primeiro clique em Início vale por esse caminho.
      if (w === 390) {
        const { error } = await adm().from("avisos").insert({ usuario_id: ids[0], evento: "dica", prioridade: "normal", titulo: "Aviso t905", url: "/dashboard" });
        if (error) throw error;
        await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await expect(p.locator('nav[aria-label="Navegação principal"]').getByRole("link", { name: /Conta$/ })).toHaveCount(0);
        await expect(contagemDoSino(p)).toHaveText("1", { timeout: 30_000 });
        const conta = await abrirConta(p);
        const notificacoes = conta.locator('[data-href="/dashboard/notificacoes"]');
        await expect(notificacoes).toContainText("1", { timeout: 30_000 });
        await notificacoes.tap();
        await expect(p).toHaveURL(/\/dashboard\/notificacoes/, { timeout: 30_000 });
        await umCliqueNoInicio("Conta do ≡");
      }
      await p.screenshot({ path: `tests/laboratorio/saida/t905-inicio-${w}.png` });
      await ctx.close();
    });
  }
});
