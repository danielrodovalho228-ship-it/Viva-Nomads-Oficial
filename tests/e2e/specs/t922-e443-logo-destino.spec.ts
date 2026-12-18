import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { faixa, irPeloMenu, INICIO } from "../fixtures/menu-unico";

/*
  T922 — E443: o LOGO do cabeçalho logado é a saída do painel (página inicial pública) e o "Início" do menu leva ao painel.
  Antes, no computador, o logo apontava para o próprio /dashboard ("só fica nesta página", lia como botão morto). Sessão real
  (morador e proprietário), a 1280 (topo do painel) e a 390 (topo do celular): do /dashboard e de outras páginas logadas,
  o logo aponta para "/", clicar nele abre a página inicial e o "Início" abre o painel. Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  morador: { email: `mor.t922.${sufixo}@lab.vivanomads.test`, nome: "Lia Logo", role: "tenant" as const },
  dono: { email: `dono.t922.${sufixo}@lab.vivanomads.test`, nome: "Davi Logo", role: "owner" as const },
};
const ids: string[] = [];
const PAGINAS = ["/dashboard", "/dashboard/mensagens", "/dashboard/conta", "/dashboard/notificacoes"];

test.describe("T922 — E443: logo e Início do cabeçalho logado", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.beforeAll(async () => {
    for (const [k, c] of Object.entries(contas)) {
      const id = await criarConta(c, senha);
      ids.push(id);
      await adm().from("profiles").update(k === "morador" ? { is_teste: true, preferred_mode: "tenant", papel_ativo: "morador" } : { is_teste: true, preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", id);
    }
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  // Asserção alterada (E1427, menu único, 11/12): o cabeçalho logado é a faixa do menu único em todas as larguras. No
  // computador, o logo dela leva à página inicial; no celular a faixa não tem logo (sino · nome da tela · foto · ≡, como no
  // mockup aprovado). O "Início" vive no menu (≡), nas duas larguras.
  for (const papel of ["morador", "dono"] as const) {
    for (const w of [1280, 390] as const) {
      test(`${papel} a ${w} px`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
        const p = await entrarNaPagina(await ctx.newPage(), contas[papel].email, senha);
        for (const rota of PAGINAS) {
          await p.goto(rota, { waitUntil: "domcontentloaded" });
          await expect(faixa(p), `${rota}: a faixa`).toBeVisible({ timeout: 30_000 });
          const logo = faixa(p).locator("a[data-logo]");
          // Asserção alterada (SEQ-1, seguimento da casca, decisão de 16/12 — mockups menu-destinos-celular.html e
          // menus-laterais-celular.html): a 390, a faixa das telas da Conta e das telas do menu com cabeça própria leva o
          // logo (que sai para a página inicial); nas outras continua sem logo. A mesma força: logo ausente onde o mockup
          // não o desenha, e presente e a apontar para "/" onde o desenha.
          // Asserção alterada (§45/§46 (b), 18/12: "logo oficial no cabeçalho das páginas do painel"): a regra por tela do
          // SEQ-1 sai — a faixa leva o logo em TODAS as telas e larguras, como no mockup aprovado. Mesma força: o logo
          // visível em cada tela e a apontar para "/", e a faixa sem o nome da tela.
          await expect(faixa(p).getByTestId("mu-titulo"), `${rota}: sem o nome na faixa`).toHaveCount(0);
          await expect(logo, `${rota}: logo no cabeçalho`).toBeVisible();
          expect(new URL((await logo.getAttribute("href"))!, p.url()).pathname, `${rota}: o logo leva à página inicial`).toBe("/");
        }
        if (w === 1280) {
          // Clicar no logo a partir do painel sai dele: abre a página inicial pública.
          await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
          await faixa(p).locator("a[data-logo]").click();
          await expect(p).toHaveURL(/\/$/, { timeout: 30_000 });
          await expect(p.getByRole("heading", { level: 1 })).toContainText("Imóveis mobiliados", { timeout: 30_000 });
        }
        // O "Início" do menu leva ao painel.
        // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, um item
        // direto do ≡; agora a "Visão geral" de "Ferramentas do morador" (o mesmo /dashboard, para os dois papéis).
        await p.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
        // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): a Visão geral do grupo do papel
        // (/dashboard?modo=…) grava o modo e abre o mesmo /dashboard.
        // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): as Visões gerais com ?modo= saíram; o Início único do topo do ≡.
        await irPeloMenu(p, INICIO.href);
        await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
        await p.screenshot({ path: `tests/laboratorio/saida/t922-${papel}-${w}.png` });
        await ctx.close();
      });
    }
  }
});
