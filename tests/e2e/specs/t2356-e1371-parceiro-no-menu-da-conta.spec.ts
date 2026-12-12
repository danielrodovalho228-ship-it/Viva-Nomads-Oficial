import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo, cnpjAleatorio } from "../fixtures/laboratorio";

// Asserção restaurada (E1461, Daniel 12/12 — "no site retornar aquele menu que estava antes"): o topo voltou ao celular;
// volta a valer a forma de antes do E1404 (#4548) nas asserções do topo. A barra de baixo segue como o E1404 a deixou.
/*
  T2356 — E1371: o item "Parceiro" do menu da Conta piscava nas contas de parceiro (aparecia numa página e sumia noutras).
  Conta com anúncio e parceria APROVADA, sem escolher o papel de parceiro (o topo muda de papel conforme a página: dono,
  morador, parceiro). Em cada página, por carga nova, o menu da Conta (avatar) tem o item "Parceiro", um só, logo antes de
  "Ajuda", com o link para /dashboard/parceiro; e o toque nele abre o painel do parceiro. 1280 e 390, sessão real.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `conta.t2356.${sufixo}@lab.vivanomads.test`, nome: "Rita Parceira", role: "owner" as const };
const ids: Record<string, string> = {};
// Uma página de cada papel do topo (dono, morador, parceiro) e as da Conta.
const TELAS = ["/dashboard", "/dashboard/imoveis", "/dashboard/favoritos", "/dashboard/parceiro", "/dashboard/conta/perfil", "/dashboard/notificacoes"];

test.describe("T2356 — E1371: o caminho para o painel do parceiro está sempre no menu da Conta", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.beforeAll(async () => {
    ids.pessoa = await criarConta(pessoa, senha);
    await criarImovelPronto(ids.pessoa, `Studio T2356 ${sufixo}`, { ativo: true });
    const { data, error } = await adm()
      .from("parceiros")
      .insert({ user_id: ids.pessoa, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: `Rita Reparos ${sufixo}`, slug: `rita-t2356-${sufixo}`, categorias: ["limpeza"], cidades: ["Uberlândia"], descricao_curta: "Parceiro de laboratório.", status: "publicado", publicado_em: new Date().toISOString() })
      .select("id")
      .single();
    if (error) throw error;
    ids.parceiro = data.id as string;
  });
  test.afterAll(async () => {
    if (ids.parceiro) await adm().from("parceiros").delete().eq("id", ids.parceiro);
    await apagarContas([ids.pessoa]);
  });

  for (const w of [1280, 390] as const) {
    test(`a ${w} px: "Parceiro" no menu da Conta em todas as páginas, no mesmo lugar`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w === 390 });
      const p = await entrarNaPagina(await ctx.newPage(), pessoa.email, senha);
      const papeis = new Set<string>();
      for (const rota of TELAS) {
        await p.goto(rota, { waitUntil: "domcontentloaded" });
        // O avatar do topo (qualquer papel): conta-dono, conta-morador ou conta-parceiro (no celular, com "-celular").
        const sel = w === 390 ? '[data-testid="topo-celular"] [data-testid^="conta-"][data-testid$="-celular"][aria-haspopup="menu"]' : '[data-testid^="conta-"][aria-haspopup="menu"]:not([data-testid$="-celular"])';
        const botao = p.locator(sel).locator("visible=true").first();
        await expect(botao, `${rota}: avatar da Conta`).toBeVisible({ timeout: 20_000 });
        await p.waitForTimeout(1500); // a leitura da parceria volta: o item não pode aparecer nem sumir depois dela
        const id = (await botao.getAttribute("data-testid"))!;
        papeis.add(id);
        await botao.click();
        const menu = p.getByTestId(`menu-${id}`);
        const itens = await menu.getByRole("menuitem").allInnerTexts();
        expect(itens.filter((t) => t === "Parceiro"), `${rota}: um item "Parceiro" (${itens.join(" · ")})`).toHaveLength(1);
        expect(itens[itens.indexOf("Parceiro") + 1], `${rota}: logo antes de "Ajuda"`).toBe("Ajuda");
        await expect(menu.getByRole("menuitem", { name: "Parceiro", exact: true }), `${rota}: link do painel`).toHaveAttribute("href", "/dashboard/parceiro");
        await p.keyboard.press("Escape");
      }
      // A conta passou por mais de um papel no topo (o caso do pisca), e o item esteve em todos.
      expect(papeis.size, [...papeis].join(", ")).toBeGreaterThan(1);
      // O toque leva ao painel do parceiro.
      await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      const sel = w === 390 ? '[data-testid="topo-celular"] [data-testid^="conta-"][data-testid$="-celular"][aria-haspopup="menu"]' : '[data-testid^="conta-"][aria-haspopup="menu"]:not([data-testid$="-celular"])';
      const botao = p.locator(sel).locator("visible=true").first();
      await botao.click();
      await p.getByTestId(`menu-${(await botao.getAttribute("data-testid"))!}`).getByRole("menuitem", { name: "Parceiro", exact: true }).click();
      await expect(p).toHaveURL(/\/dashboard\/parceiro(\?|#|$)/, { timeout: 20_000 });
      await ctx.close();
    });
  }
});
