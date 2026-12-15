import { test, expect } from "@playwright/test";
import { abrirGrupo, abrirMenu, faixa, irPeloMenu, seletorDeModo } from "../fixtures/menu-unico";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo, cnpjAleatorio } from "../fixtures/laboratorio";

/*
  T2356 — E1371: o item "Parceiro" do menu da Conta piscava nas contas de parceiro (aparecia numa página e sumia noutras).
  Conta com anúncio e parceria APROVADA, sem escolher o papel de parceiro (o topo muda de papel conforme a página: dono,
  morador, parceiro). Em cada página, por carga nova, o menu da Conta (avatar) tem o item "Parceiro", um só, logo antes de
  "Ajuda", com o link para /dashboard/parceiro; e o toque nele abre o painel do parceiro. 1280 e 390, sessão real.
  E1427 (menu único): o caminho para o painel do parceiro passou do item "Parceiro" do menu da Conta para o grupo "Meu
  trabalho de avaliador" do menu único — o mesmo em todas as páginas, um só, antes de Mensagens.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `conta.t2356.${sufixo}@lab.vivanomads.test`, nome: "Rita Parceira", role: "owner" as const };
const ids: Record<string, string> = {};
// Uma página de cada papel do topo (dono, morador, parceiro) e as da Conta.
const TELAS = ["/dashboard", "/dashboard/imoveis", "/dashboard/favoritos", "/dashboard/parceiro", "/dashboard/conta/perfil", "/dashboard/notificacoes"];

test.describe("T2356 — E1371/E1427: o caminho para o painel do parceiro está sempre no menu", () => {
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

  // Asserção alterada (E1404, 11/12): 768 em vez de 390. Asserção alterada (E1427, menu único): o menu da Conta (avatar)
  // saiu — a foto da faixa leva ao Perfil e o ≡ abre o MESMO menu em todas as páginas e larguras. O caminho para o painel
  // do parceiro é o grupo "Meu trabalho de avaliador" (um só). Asserção alterada (E1427, mockup aprovado de 11/12,
  // docs/capturas/e1427-menu-unico/avaliador-aberto-390): o grupo tem Pedidos · Agenda · Ganhos do painel do parceiro
  // (antes lia-se também um "Início" do painel, que o desenho aprovado não tem — o Início é o de cima, comum a todos).
  for (const w of [1280, 390] as const) {
    test(`a ${w} px: o trabalho do parceiro está no menu em todas as páginas, no mesmo lugar`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, isMobile: w === 390 });
      const p = await entrarNaPagina(await ctx.newPage(), pessoa.email, senha);
      for (const rota of TELAS) {
        await p.goto(rota, { waitUntil: "domcontentloaded" });
        await expect(faixa(p), `${rota}: a faixa`).toBeVisible({ timeout: 20_000 });
        await p.waitForTimeout(1500); // a leitura da parceria volta: o grupo não pode aparecer nem sumir depois dela
        const painel = await abrirMenu(p);
        // ASSERÇÃO ALTERADA (E1487, emenda variante A, Daniel 15/12): o menu mostra os grupos do modo ativo; o caminho para
        // o trabalho de avaliador, em TODAS as páginas, é a opção "Avaliador" do seletor de modo (uma só, logo abaixo do
        // cartão do perfil). Antes: o grupo "Meu trabalho de avaliador" em todas as páginas, depois de Buscas salvas.
        await expect(seletorDeModo(p).getByTestId("mu-seletor-parceiro"), `${rota}: o Avaliador no seletor`).toHaveCount(1);
        await expect(seletorDeModo(p).getByTestId("mu-seletor-parceiro"), `${rota}`).toContainText("Avaliador");
        if (rota === "/dashboard/parceiro") {
          // No modo do avaliador (a tela dele): o grupo, um só, antes da Conta, com Pedidos · Agenda · Ganhos.
          await expect(painel.getByTestId("mu-grupo-avaliador"), `${rota}: um grupo do avaliador`).toHaveCount(1);
          const ids = await painel.getByTestId("mu-lista").locator(':scope > li > [data-testid]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid") + "|" + (e.getAttribute("data-href") ?? "")));
          const iAval = ids.indexOf("mu-grupo-avaliador|");
          const iConta = ids.indexOf("mu-grupo-conta|");
          expect(iAval, `${rota}: ${ids.join(" · ")}`).toBeGreaterThan(-1);
          expect(iAval, `${rota}: antes da Conta`).toBeLessThan(iConta);
          expect(ids.filter((x) => /mu-grupo-(moradia|imoveis|dinheiro)\|/.test(x)), `${rota}: nenhum grupo de outro papel`).toEqual([]);
          const filhos = await abrirGrupo(p, "avaliador");
          await expect(filhos.locator("[data-href]"), `${rota}: os destinos do painel do parceiro`).toHaveText(["Pedidos", "Agenda", "Ganhos"]);
          for (const a of ["pedidos", "agenda", "ganhos"]) await expect(filhos.locator(`[data-href="/dashboard/parceiro#${a}"]`), `${rota}: ${a}`).toHaveCount(1);
        } else {
          // ASSERÇÃO ALTERADA (cura LC-2 da Pista 4, comentário 7744614019): o grupo segue o MODO ATIVO, não a página.
          // Fora da tela do avaliador vale a regra 4 da variante A (contexto primeiro, depois o último modo usado): o teste
          // de 1280 acaba no modo do avaliador (irPeloMenu), e o de 390 começa no /dashboard, sem contexto, nesse modo.
          // Antes: "fora da tela do avaliador, o grupo nunca aparece". Agora: o grupo aparece se, e só se, o Avaliador
          // está marcado no seletor.
          const noAvaliador = (await seletorDeModo(p).getByTestId("mu-seletor-parceiro").getAttribute("aria-checked")) === "true";
          await expect(painel.getByTestId("mu-grupo-avaliador"), `${rota}: o grupo do avaliador só no modo do avaliador`).toHaveCount(noAvaliador ? 1 : 0);
        }
        await painel.getByTestId("mu-fechar").click();
      }
      // O toque leva ao painel do parceiro (E1487 variante A: a ajuda troca primeiro para o modo do avaliador, pelo seletor).
      await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      await irPeloMenu(p, "/dashboard/parceiro#pedidos", "avaliador");
      await expect(p).toHaveURL(/\/dashboard\/parceiro(\?|#|$)/, { timeout: 20_000 });
      await ctx.close();
    });
  }
});
