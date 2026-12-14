import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarAdmin, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupo, enderecosDoMenu, faixa, painelDoMenu } from "../fixtures/menu-unico";

/**
 * T403 — NAV-A (24/10): a barra verde é a única navegação de trabalho; a Conta é só a pessoa. 390 e 1280.
 *   1. A Conta (menu do celular e menu lateral do computador): Perfil, Como você usa a Viva, Avaliações, Dados,
 *      Privacidade, Notificações, Pagamentos, Ajuda — e Sair. Nada de Ferramentas, Painel Admin, Equipe, avisos,
 *      Verificação ou Indicações ali (nem para o admin).
 *   2. A barra verde de morador, dono e admin (todos os grupos abertos): Verificação, Ferramentas e Notificações para
 *      todos; para o admin, só "Painel admin" (ADMIN-1). Cada destino aparece uma vez só. PROP-1: no computador, o modo
 *      dono troca a barra pelo topo (abas, sino e "Conta ▾"); a mesma conta vale no topo.
 */
const SAIDA = "tests/laboratorio/saida";
// E493: a Ajuda não se repete na lista da Conta — a porta dela é o "Ajuda" do menu da Conta (avatar).
const CONTA = ["Perfil", "Como você usa a Viva", "Avaliações", "Dados", "Privacidade", "Segurança e verificações", "Notificações", "Pagamentos"];
const FORA_DA_CONTA = ["Seus avisos", "Ferramentas", "Painel Admin", "Equipe e aprovações", "Indicações", "Verificação", "Termos de uso", "Política de privacidade"];

test.describe("T403 — NAV-A: Conta só a pessoa; trabalho na barra verde", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const morador = { email: `inq.t403.${sufixo}@lab.vivanomads.test`, nome: "Clara Duarte", role: "tenant" as const };
  const dono = { email: `dono.t403.${sufixo}@lab.vivanomads.test`, nome: "Rui Teixeira", role: "owner" as const };
  const admin = { email: `admin.t403.${sufixo}@lab.vivanomads.test`, nome: "Ada Admin" };
  const ids: string[] = [];
  test.beforeAll(async () => {
    ids.push(await criarConta(morador, senha));
    const idDono = await criarConta(dono, senha);
    ids.push(idDono);
    await criarImovelPronto(idDono, `Studio no Centro ${sufixo}`);
    ids.push(await criarAdmin(admin.email, admin.nome, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  async function abrir(browser: Browser, email: string, w: number, rota: string): Promise<Page> {
    const p = await entrar(browser, email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    await p.goto(rota, { waitUntil: "domcontentloaded" });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    return p;
  }
  const semRolagemLateral = async (p: Page) =>
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

  for (const w of [390, 1280]) {
    test(`1. a ${w} px: a Conta só tem a pessoa (também para o admin)`, async ({ browser }) => {
      for (const [quem, email] of [["morador", morador.email], ["admin", admin.email]] as const) {
        const p = await abrir(browser, email, w, w === 390 ? "/dashboard/conta" : "/dashboard/conta/dados");
        const lista = w === 390 ? p.getByTestId("conta-menu") : p.getByTestId("conta-menu-lateral");
        await lista.waitFor({ timeout: 20_000 });
        // Asserção alterada (E1404, 11/12): a 390 a tela Conta absorveu o menu do avatar (que saiu com o topo) num grupo
        // próprio, "Atalhos" (Modo, Parceiro, Ajuda e, só para a equipa, Painel admin). A lista da pessoa conta-se fora dele.
        const daPessoa = w === 390 ? lista.locator('[data-testid="conta-grupo"]:not([data-grupo="atalhos"])') : lista;
        const rotulos = (await daPessoa.locator("a").allInnerTexts()).map((t) => t.split("\n")[0].trim()).filter(Boolean);
        // Asserção alterada (Minha conta F1, mockup f8ec611c tela 1, 12/12/2026): no celular a lista da Conta ganha a porta
        // "Como os outros me veem"; a lateral do computador fica igual.
        expect(rotulos, quem).toEqual(w === 390 ? [...CONTA, "Como os outros me veem"] : CONTA);
        if (w === 390) {
          const atalhos = (await lista.locator('[data-grupo="atalhos"] a').allInnerTexts()).map((t) => t.split("\n")[0].trim());
          expect(atalhos, `${quem}: atalhos`).toEqual(quem === "admin" ? ["Ajuda", "Painel admin"] : ["Ajuda"]);
        }
        if (w === 390) await expect(lista.getByRole("button", { name: /Sair/ })).toBeVisible();
        for (const fora of FORA_DA_CONTA) await expect(daPessoa.getByText(fora, { exact: true }), `${quem}: ${fora}`).toHaveCount(0);
        await semRolagemLateral(p);
        if (quem === "morador") await p.screenshot({ path: `${SAIDA}/t403-conta-depois-${w}.png`, fullPage: w === 390 });
        await p.context().close();
      }
    });

    // Asserção alterada (E1427, menu único, 11/12): a navegação é a faixa (sino, foto, ≡) e o menu que o ≡ abre, a mesma
    // nas duas larguras. Antes (E1404): o topo do painel a 768 e 1280, com o menu do avatar.
    test(`2. a ${w} px: a navegação (faixa e menu) de morador, dono e admin`, async ({ browser }) => {
      for (const [quem, email] of [["morador", morador.email], ["dono", dono.email], ["admin", admin.email]] as const) {
        const p = await abrir(browser, email, w, "/dashboard");
        await expect(faixa(p)).toBeVisible({ timeout: 20_000 });
        // E444: o sino é um botão que abre o painel de avisos ("Ver todas" leva às Notificações) — não um link. Um só.
        expect(await faixa(p).locator('button[aria-label^="Notificações"]').count(), `${quem}: o sino`).toBe(1);
        const destinos = await enderecosDoMenu(p);
        // MENUS-5, item 3: as Ferramentas antigas (/dashboard/ferramentas) não eram destino da navegação.
        // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, nenhuma
        // ocorrência de /dashboard/ferramentas no menu. O mockup traz "Todas as ferramentas" dentro de "Ferramentas do
        // proprietário" (grupo de toda a conta). Agora: exatamente uma ocorrência, e só como essa folha do grupo — nunca um
        // item solto "Ferramentas" na lista.
        expect(destinos.filter((h) => h === "/dashboard/ferramentas"), `${quem}: Todas as ferramentas, uma vez`).toEqual(["/dashboard/ferramentas"]);
        await expect(painelDoMenu(p).locator('[data-testid="mu-item"][data-href="/dashboard/ferramentas"]'), `${quem}: sem item solto de Ferramentas`).toHaveCount(0);
        const doDono = await abrirGrupo(p, "ferramentas-proprietario");
        await expect(doDono.locator('[data-href="/dashboard/ferramentas"]'), `${quem}: a folha do grupo`).toContainText("Todas as ferramentas");
        // Cada destino aparece uma vez só no menu.
        expect(destinos.length, `${quem}: destinos repetidos`).toBe(new Set(destinos).size);
        const doAdmin = [destinos.filter((h) => h === "/admin").length, destinos.filter((h) => h === "/admin/agentes#aprovacoes").length];
        if (quem === "admin") {
          // ADMIN-1: no /dashboard o admin vê UMA porta para o /admin ("Área da equipe", E1427); nada de "Equipe e aprovações".
          expect(doAdmin).toEqual([1, 0]);
          await expect(painelDoMenu(p).locator('[data-href="/admin"]')).toContainText("Área da equipe");
        } else {
          expect(doAdmin, quem).toEqual([0, 0]);
        }
        await p.keyboard.press("Escape");
        await semRolagemLateral(p);
        await p.screenshot({ path: `${SAIDA}/t403-menu-${quem}-${w}.png` });
        await p.context().close();
      }
    });
  }
});
