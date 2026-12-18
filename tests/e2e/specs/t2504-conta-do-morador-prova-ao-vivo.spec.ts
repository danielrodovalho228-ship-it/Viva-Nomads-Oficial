import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2504 — prova ao vivo do Gerente (15/12, conta inquilino1): as telas da Conta pelo lado de quem NÃO tem casa, ao lado
  de quem tem. Ter casa é o fato único da conta (temImovelAnunciado: já anunciou um imóvel, a leitura do menu).
   • item 2: o rodapé da tela 5 fala "das suas casas" só a quem as tem;
   • item 3: a tela 11 de quem não tem casa não traz "pedidos que combinam com o seu imóvel" nem "perguntas de
     interessados";
   • item 4: na tela 12, o link para Minhas verificações aparece inteiro (sem reticências nem corte), a 390 e a 1280 px;
   • item 1: a tela 10 de quem não tem casa mostra a nota do morador, sem os recebimentos nem o "Cadastrar".
  Unitários: src/lib/verificacoes/minhas-verificacoes.test.ts (MV-10) e src/lib/conta/menu-tela-11.test.ts (NT-9).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const lia = { email: `lia.t2504.${sufixo}@lab.vivanomads.test`, nome: "Lia Moura", role: "tenant" as const };
const rui = { email: `rui.t2504.${sufixo}@lab.vivanomads.test`, nome: "Rui Prado", role: "owner" as const };
const ids: { lia?: string; rui?: string; imovel?: string } = {};

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2504 — a Conta de quem não tem casa (prova ao vivo do Gerente)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.lia = await criarConta(lia, senha);
    ids.rui = await criarConta(rui, senha);
    ids.imovel = await criarImovelPronto(ids.rui, `Casa do Tibery ${sufixo}`, { ativo: true, preco: 3000 });
  });
  test.afterAll(async () => {
    await apagarContas([ids.lia, ids.rui]);
  });

  test("item 2 — o rodapé da tela 5 fala das casas só a quem as tem", async ({ browser }) => {
    const p = await entrar(browser, lia.email, senha);
    await p.goto("/dashboard/verificacoes");
    await expect(p.getByTestId("verificacoes-documentos")).toHaveText("Os documentos da sua conta ficam em Conta › Documentos.", { timeout: 20_000 });
    const d = await entrar(browser, rui.email, senha);
    await d.goto("/dashboard/verificacoes");
    await expect(d.getByTestId("verificacoes-documentos")).toHaveText("Os documentos da conta e das suas casas ficam em Conta › Documentos.", { timeout: 20_000 });
  });

  test("item 3 — a tela 11 de quem não tem casa não traz os textos do dono", async ({ browser }) => {
    const p = await entrar(browser, lia.email, senha);
    await p.goto("/dashboard/notificacoes");
    const pref = p.getByTestId("notif-preferencias");
    await expect(pref).toContainText("Imóveis novos para o seu pedido ou busca", { timeout: 20_000 });
    await expect(pref).not.toContainText("combinam com o seu imóvel");
    await expect(pref).not.toContainText("perguntas de interessados");
    await expect(pref).toContainText("Decisões, contrato, pagamentos e avisos de segurança chegam sempre por e-mail.");
    const d = await entrar(browser, rui.email, senha);
    await d.goto("/dashboard/notificacoes");
    const doDono = d.getByTestId("notif-preferencias");
    await expect(doDono).toContainText("pedidos que combinam com o seu imóvel", { timeout: 20_000 });
    await expect(doDono).toContainText("Mensagens, perguntas de interessados,");
  });

  for (const largura of [390, 1280] as const) {
    test(`item 4 — ${largura} px: na tela 12, o link para Minhas verificações aparece inteiro`, async ({ browser }) => {
      const p = await entrar(browser, lia.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard/conta/documentos-e-verificacao");
      const link = p.getByTestId("documentos-verificacoes");
      // Asserção alterada (nota C do coordenador, 17/12, PROPOSTA DE TEXTO): "As minhas verificações" passa a "Minhas verificações".
      await expect(link).toHaveText(/ficam em Minha moradia › Selos do perfil\.$/, { timeout: 20_000 }); // asserção alterada (§34, PR de textos, 17/12)
      await expect(link).toBeVisible();
      // Inteiro: sem reticências, sem linha única forçada, e nenhum pedaço do texto fora do cartão.
      const medida = await link.evaluate((el) => {
        const cs = getComputedStyle(el);
        const pai = el.parentElement!;
        const cartao = el.closest("section")!.getBoundingClientRect();
        const linhas = [...el.getClientRects()];
        return {
          reticencias: cs.textOverflow === "ellipsis" || getComputedStyle(pai).textOverflow === "ellipsis",
          umaLinha: cs.whiteSpace === "nowrap" || getComputedStyle(pai).whiteSpace === "nowrap",
          cortadoNoPai: pai.scrollWidth - pai.clientWidth > 1 || pai.scrollHeight - pai.clientHeight > 1,
          foraDoCartao: linhas.some((r) => r.left < cartao.left - 1 || r.right > cartao.right + 1),
        };
      });
      expect(medida).toEqual({ reticencias: false, umaLinha: false, cortadoNoPai: false, foraDoCartao: false });
      await semEstouro(p);
    });
  }

  test("item 1 — a tela 10 de quem não tem casa: a nota do morador, sem recebimentos nem Cadastrar", async ({ browser }) => {
    const p = await entrar(browser, lia.email, senha);
    await p.goto("/dashboard/conta/taxas-e-pagamentos");
    await expect(p.getByTestId("taxas-morador")).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("taxas-recebimentos")).toHaveCount(0);
    await expect(p.getByText("é nela que o morador paga o aluguel direto a você")).toHaveCount(0);
    await expect(p.getByText("Cadastrar ›")).toHaveCount(0);
  });
});
