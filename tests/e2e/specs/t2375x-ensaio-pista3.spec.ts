import { test, expect, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/* T2375X — ensaio Pista 3 (mordida do #4525, D3): a confirmação à vista COM anúncios compatíveis (página longa). */
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

test.describe("T2375X — ensaio: confirmação à vista com compatíveis", () => {
  test.describe.configure({ mode: "default", timeout: 180_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.beforeAll(async () => {
    ids.dono = await criarConta({ email: `don.t2375x.${sufixo}@lab.vivanomads.test`, nome: "Dono Compat", role: "owner" }, senha);
    for (let i = 0; i < 4; i++) await criarImovelPronto(ids.dono!, `Studio Compat ${i} ${sufixo}`, { ativo: true, preco: 3000 });
  });
  test.afterAll(async () => {
    for (const k of ["m390", "m1280"]) if (ids[k]) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids[k]!);
    await apagarContas([ids.m390, ids.m1280, ids.dono]);
  });
  for (const largura of [390, 1280]) {
    test(`com compatíveis, a ${largura}`, async ({ browser }: { browser: Browser }) => {
      const conta = { email: `mor${largura}.t2375x.${sufixo}@lab.vivanomads.test`, nome: "Nina Compat", role: "tenant" as const };
      ids[`m${largura}`] = await criarConta(conta, senha);
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
      await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${dia(20)}&meses=3&orcamento=3500`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("pedido-cidade")).toHaveAttribute("data-cidade-escolhida", "1");
      await p.getByTestId("pedido-motivo").selectOption("trabalho_remoto");
      await p.getByRole("button", { name: "Publicar pedido" }).click();
      const titulo = p.getByRole("heading", { name: "Pedido publicado" });
      await expect(titulo).toBeAttached({ timeout: 30_000 });
      await p.waitForTimeout(1500);
      const m = await titulo.evaluate((el) => {
        const hs = Array.from(document.querySelectorAll("header")).map((e) => ({ pos: getComputedStyle(e).position, b: e.getBoundingClientRect().bottom, h: e.getBoundingClientRect().height }));
        const h = Array.from(document.querySelectorAll("header")).find((e) => ["sticky", "fixed"].includes(getComputedStyle(e).position) && e.getBoundingClientRect().height > 0);
        return { cima: el.getBoundingClientRect().top, cabecalho: h ? h.getBoundingClientRect().bottom : 0, scrollY: window.scrollY, docH: document.documentElement.scrollHeight, innerH: window.innerHeight, hs, conf: document.querySelector('[data-testid="pedido-confirmacao"]')?.textContent?.slice(0, 300) };
      });
      console.log(`MEDIDA ${largura}: ${JSON.stringify(m)}`);
      await expect(titulo).toBeInViewport({ ratio: 1 });
      expect(m.cima).toBeGreaterThanOrEqual(m.cabecalho);
    });
  }
});
