import { test, expect } from "@playwright/test";
import { abrirMenu, faixa } from "../fixtures/menu-unico";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo, cnpjAleatorio } from "../fixtures/laboratorio";

/*
  T886 — E464 + E534: cabeçalho estável e com o sino nas páginas de Conta. Conta com os papéis de proprietário (um anúncio) e parceiro
  aprovado, com o papel ATIVO = parceiro. Abrindo Perfil, Privacidade, Pagamentos, Notificações e Ajuda (cada uma por carga nova de página):
    1) o cabeçalho é o do parceiro do 1º quadro ao último — nunca passa pelo do dono (antes nascia "dono" e trocava);
    2) o sino aparece em todas elas (antes sumia nas telas da Conta, no computador);
    3) o menu tem os mesmos itens em todas.
  390 e 1280, sessão real.
  Asserção alterada (E1427, menu único, 11/12): o cabeçalho é a faixa do menu único em todas as larguras (o sino nela); o
  papel ativo lê-se na barra de baixo (data-papel, no DOM em todas as larguras); o menu é o do ≡ (antes: o do avatar).
  Complemento (#2603 → este PR): o 1º lab-critico viu "topo:proprietario" — o ModeInitializer desligava o parceiro a cada carga.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `conta.t886.${sufixo}@lab.vivanomads.test`, nome: "Clara Contas", role: "owner" as const };
const ids: Record<string, string> = {};
// E534: o sino em TODAS as telas da Conta (Conta/Perfil, Privacidade, Pagamentos, Ajuda e Notificações).
const TELAS = ["/dashboard/conta/perfil", "/dashboard/conta/privacidade", "/dashboard/conta/pagamentos", "/dashboard/notificacoes", "/dashboard/conta/ajuda"];

test.describe("T886 — cabeçalho estável nas páginas de Conta", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.beforeAll(async () => {
    ids.pessoa = await criarConta(pessoa, senha);
    await criarImovelPronto(ids.pessoa, `Studio T886 ${sufixo}`, { ativo: true });
    const { data, error } = await adm()
      .from("parceiros")
      .insert({ user_id: ids.pessoa, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: `Clara Limpeza ${sufixo}`, slug: `clara-t886-${sufixo}`, categorias: ["limpeza"], cidades: ["Uberlândia"], descricao_curta: "Parceiro de laboratório.", status: "publicado", publicado_em: new Date().toISOString() })
      .select("id")
      .single();
    if (error) throw error;
    ids.parceiro = data.id as string;
    // E744: pelo E668, "parceiro" gravado só vale com o carimbo da escolha (o que o selo do topo e a Conta gravam).
    const { error: erroPapel } = await adm().from("profiles").update({ papel_ativo: "parceiro", papel_ativo_escolhido_em: new Date().toISOString() }).eq("id", ids.pessoa);
    if (erroPapel) throw erroPapel;
  });
  test.afterAll(async () => {
    if (ids.parceiro) await adm().from("parceiros").delete().eq("id", ids.parceiro);
    await apagarContas([ids.pessoa]);
  });

  for (const w of [1280, 390] as const) {
    test(`a ${w} px: telas da Conta com o mesmo papel de parceiro, a faixa e o sino`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w === 390 });
      // Registra, desde o 1º quadro de cada carga, os papéis que a barra mostrou.
      await ctx.addInitScript(() => {
        const g = window as unknown as { __papeis: string[] };
        g.__papeis = [];
        const anota = () => {
          for (const e of document.querySelectorAll<HTMLElement>('nav[data-testid="mu-barra"][data-papel]')) g.__papeis.push(`barra:${e.dataset.papel}`);
        };
        new MutationObserver(anota).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-papel", "data-testid"] });
      });
      const p = await entrarNaPagina(await ctx.newPage(), pessoa.email, senha);
      const menus: string[][] = [];
      for (const rota of TELAS) {
        await p.goto(rota, { waitUntil: "domcontentloaded" });
        await expect(faixa(p).getByTestId("sino-faixa"), `${rota}: sino`).toBeVisible({ timeout: 20_000 });
        await p.waitForTimeout(2500);
        const vistos = [...new Set(await p.evaluate(() => (window as unknown as { __papeis: string[] }).__papeis))];
        expect(vistos.filter((v) => !v.endsWith("parceiro")), `${rota}: barra de outro papel`).toEqual([]);
        // O menu: abre pelo ≡ e anota os itens.
        // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, as linhas
        // das listas "trabalho" e "pessoa"; agora as da lista única (as mesmas linhas, mais o Sair), igual em todas as telas.
        const painel = await abrirMenu(p);
        // Asserção alterada (E1427, mockup do painel: o grupo da tela aberta abre por dentro com a folha marcada): na tela de
        // uma folha da Conta (Pagamentos, Notificações) o grupo Conta já vem aberto e o texto do <li> inteiro levaria as
        // folhas. Lê-se o rótulo de cada linha (o 1.º filho do <li>, como na t2404): os mesmos itens, na mesma ordem.
        menus.push(
          (await painel.locator('[data-testid="mu-lista"] > li > :first-child').allInnerTexts()).map((t) => t.trim()),
        );
        await p.keyboard.press("Escape");
        await expect(painel).toBeHidden();
        await p.screenshot({ path: `tests/laboratorio/saida/t886${rota.replace(/\//g, "-")}-${w}.png` });
      }
      expect(menus.length).toBe(TELAS.length);
      expect(menus[0].join(" ")).toContain("Meu trabalho de avaliador");
      for (const m of menus) expect(m, "menu igual em todas as telas").toEqual(menus[0]);
      await ctx.close();
    });
  }
});
