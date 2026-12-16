import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo, cnpjAleatorio } from "../fixtures/laboratorio";

/*
  T2351 — E1359 (defeito ao vivo de 09/12, família E972): conta com os papéis de proprietário (um anúncio) e parceiro aprovado,
  papel ATIVO = parceiro (o caso do Paulo, proprietario2). Em /dashboard/parceiro, a SEQUÊNCIA REAL de entradas da prova do Gerente:
    1) entrada directa (aba nova), 2) recarregamento, 3) outro recarregamento, 4) vindo de /parceiros, 5) aba nova outra vez.
  Em CADA entrada, todo topo que apareceu desde o 1º quadro (topo do computador e barra/sino do celular) é o do parceiro — nunca passa
  pelo do proprietário. Corre no modo de produção (PAINEL_SESSAO_SERVIDOR desligado); a t886 corre com o piloto e não via isto.
  390 e 1280, sessão real.
  E1427 (menu único, 11/12): a faixa de cima é a MESMA para todos os papéis (sino · nome · foto · ≡) — já não há "topo do
  proprietário" para aparecer por engano. O que segue o papel desde o 1º quadro é a barra de baixo do celular (data-papel):
  a 390 px observa-se a barra; a 1280 px, a faixa e, no menu, o grupo "Meu trabalho de avaliador".
*/
const senha = novaSenha();
const sufixo = novoSufixo();
// Os estados em que uma conta parceira aprovada chega a /dashboard/parceiro: (a) papel parceiro escolhido (com carimbo); (b) papel
// "parceiro" gravado sem o carimbo da escolha (E668: não vale como escolha — contas antigas/feitas à mão, como as de teste); (c) papel
// activo proprietário (a página é da área do parceiro: o topo é o do parceiro na mesma).
const CASOS = [
  { chave: "a", papel: "parceiro", carimbo: true },
  { chave: "b", papel: "parceiro", carimbo: false },
  { chave: "c", papel: "proprietario", carimbo: true },
] as const;
const pessoas = CASOS.map((c) => ({ email: `parc${c.chave}.t2351.${sufixo}@lab.vivanomads.test`, nome: `Paula Parceira ${c.chave}`, role: "owner" as const }));
const ids: Record<string, string> = {};

type Janela = { __papeis: string[] };

async function papeisVistos(p: Page, w: number, entrada: string): Promise<string[]> {
  const topo = w === 1280 ? p.getByTestId("mu-faixa") : p.locator('nav[data-testid="mu-barra"][data-papel="parceiro"]:visible').first();
  await expect(topo, `${entrada}: topo do parceiro`).toBeVisible({ timeout: 25_000 });
  await p.waitForTimeout(2500);
  return [...new Set(await p.evaluate(() => (window as unknown as Janela).__papeis))];
}

test.describe("T2351 — /dashboard/parceiro nasce parceiro em todas as entradas", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.beforeAll(async () => {
    for (const [i, c] of CASOS.entries()) {
      const id = await criarConta(pessoas[i], senha);
      ids[`pessoa-${c.chave}`] = id;
      await criarImovelPronto(id, `Studio T2351 ${c.chave} ${sufixo}`, { ativo: true });
      const { data, error } = await adm()
        .from("parceiros")
        .insert({ user_id: id, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: `Paula Limpeza ${c.chave} ${sufixo}`, slug: `paula-t2351-${c.chave}-${sufixo}`, categorias: ["limpeza"], cidades: ["Uberlândia"], descricao_curta: "Parceiro de laboratório.", status: "publicado", publicado_em: new Date().toISOString() })
        .select("id")
        .single();
      if (error) throw error;
      ids[`parceiro-${c.chave}`] = data.id as string;
      const { error: erroPapel } = await adm().from("profiles").update({ papel_ativo: c.papel, papel_ativo_escolhido_em: c.carimbo ? new Date().toISOString() : null }).eq("id", id);
      if (erroPapel) throw erroPapel;
    }
  });
  test.afterAll(async () => {
    const parceiros = CASOS.map((c) => ids[`parceiro-${c.chave}`]).filter(Boolean);
    if (parceiros.length) await adm().from("parceiros").delete().in("id", parceiros);
    await apagarContas(CASOS.map((c) => ids[`pessoa-${c.chave}`]).filter(Boolean));
  });

  // Asserção alterada (E1404, 11/12): 768 em vez de 390. Asserção alterada (E1427, menu único): de volta a 390 — o papel
  // lê-se na barra de baixo (a faixa é igual para todos os papéis).
  for (const [i, c] of CASOS.entries()) for (const w of [1280, 390] as const) {
    const pessoa = pessoas[i];
    test(`caso ${c.chave} (papel ${c.papel}${c.carimbo ? "" : " sem carimbo"}), a ${w} px: directa, 2 recarregamentos, vindo de /parceiros e aba nova — topo de parceiro desde o 1º quadro`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w === 390 });
      // Desde o 1º quadro de CADA carga: os papéis que o topo (computador), o topo do celular e a barra de baixo mostraram.
      await ctx.addInitScript(() => {
        const g = window as unknown as Janela;
        g.__papeis = [];
        const anota = () => {
          // Asserção alterada (E1427): a barra nova é position: fixed, e offsetParent é sempre null num elemento fixo; "na tela"
          // passa a ser ter caixas (getClientRects), que continua a excluir o display: none (a barra do app no site).
          for (const e of document.querySelectorAll<HTMLElement>("nav[data-papel]")) if (e.getClientRects().length > 0) g.__papeis.push(`barra:${e.dataset.papel}`);
        };
        new MutationObserver(anota).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-papel", "data-testid"] });
      });
      // O login deixa a sessão no aparelho; a página do login fecha-se para cada entrada ser uma carga nova.
      const login = await entrarNaPagina(await ctx.newPage(), pessoa.email, senha);
      await login.close();

      const porEntrada: Record<string, string[]> = {};
      const p = await ctx.newPage();
      await p.goto("/dashboard/parceiro", { waitUntil: "commit" });
      porEntrada["1 directa"] = await papeisVistos(p, w, "1 directa");
      await p.reload({ waitUntil: "commit" });
      porEntrada["2 recarregamento"] = await papeisVistos(p, w, "2 recarregamento");
      await p.reload({ waitUntil: "commit" });
      porEntrada["3 recarregamento"] = await papeisVistos(p, w, "3 recarregamento");
      await p.goto("/parceiros", { waitUntil: "domcontentloaded" });
      await p.goto("/dashboard/parceiro", { waitUntil: "commit" });
      porEntrada["4 vindo de /parceiros"] = await papeisVistos(p, w, "4 vindo de /parceiros");
      await p.close();
      const q = await ctx.newPage();
      await q.goto("/dashboard/parceiro", { waitUntil: "commit" });
      porEntrada["5 aba nova"] = await papeisVistos(q, w, "5 aba nova");
      // A ronda não fica só nesta tela: passa pelo painel do proprietário (Meus imóveis) e volta.
      await q.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
      await expect(q.getByTestId("mu-faixa")).toBeAttached({ timeout: 25_000 });
      await q.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      await q.waitForTimeout(2500);
      await q.goto("/dashboard/parceiro", { waitUntil: "commit" });
      porEntrada["6 vindo de Meus imóveis"] = await papeisVistos(q, w, "6 vindo de Meus imóveis");
      await q.reload({ waitUntil: "commit" });
      porEntrada["7 recarregamento"] = await papeisVistos(q, w, "7 recarregamento");
      await q.screenshot({ path: `tests/laboratorio/saida/t2351-parceiro-${c.chave}-${w}.png` });

      const fora = Object.fromEntries(Object.entries(porEntrada).map(([k, v]) => [k, v.filter((x) => !/parceiro(-celular)?$/.test(x))]));
      expect(fora, "papéis que não são de parceiro vistos em cada entrada").toEqual(Object.fromEntries(Object.keys(porEntrada).map((k) => [k, []])));
      // A 390 a barra foi observada em todas as entradas; a 1280 não há barra (a faixa não tem papel): o menu tem o grupo do
      // avaliador.
      if (w === 390) for (const [k, v] of Object.entries(porEntrada)) expect(v.length, `${k}: a barra foi observada`).toBeGreaterThan(0);
      else {
        await q.getByTestId("mu-abrir-menu").click();
        await expect(q.getByTestId("mu-grupo-avaliador"), "o menu tem o trabalho de avaliador").toBeVisible();
      }
      await ctx.close();
    });
  }
});
