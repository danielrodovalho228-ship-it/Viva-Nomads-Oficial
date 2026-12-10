import { test, expect, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2375 — E1391 (lote 1, defeito 3): depois de "Publicar pedido", a página ficava no rodapé (o formulário é longo e a
  confirmação curta) e quem publicou não via o "Pedido publicado". Agora a vista vai para a confirmação: o título fica
  no primeiro ecrã, abaixo do cabeçalho, a 390 e a 1280.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

test.describe("T2375 — E1391: a confirmação do pedido publicado fica à vista", () => {
  test.describe.configure({ mode: "default", timeout: 180_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

  test.afterAll(async () => {
    for (const k of ["m390", "m1280"]) if (ids[k]) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids[k]!);
    await apagarContas([ids.m390, ids.m1280]);
  });

  for (const largura of [390, 1280]) {
    test(`publicar leva a vista ao "Pedido publicado", a ${largura}`, async ({ browser }: { browser: Browser }) => {
      const conta = { email: `mor${largura}.t2375.${sufixo}@lab.vivanomads.test`, nome: "Nina Confirma Vista", role: "tenant" as const };
      ids[`m${largura}`] = await criarConta(conta, senha);
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
      await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${dia(20)}&meses=3&orcamento=3500`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("pedido-cidade")).toHaveAttribute("data-cidade-escolhida", "1");
      await p.getByTestId("pedido-motivo").selectOption("trabalho_remoto");
      // O botão fica no fim do formulário longo: quem publica está lá em baixo.
      await p.getByRole("button", { name: "Publicar pedido" }).click();
      const titulo = p.getByRole("heading", { name: "Pedido publicado" });
      await expect(titulo).toBeAttached({ timeout: 30_000 });
      await expect(titulo).toBeInViewport({ ratio: 1 });
      // Não fica escondido debaixo do cabeçalho pegajoso.
      const { cima, cabecalho } = await titulo.evaluate((el) => {
        const h = Array.from(document.querySelectorAll("header")).find((e) => ["sticky", "fixed"].includes(getComputedStyle(e).position) && e.getBoundingClientRect().height > 0);
        return { cima: el.getBoundingClientRect().top, cabecalho: h ? h.getBoundingClientRect().bottom : 0 };
      });
      expect(cima).toBeGreaterThanOrEqual(cabecalho);
    });
  }
});
