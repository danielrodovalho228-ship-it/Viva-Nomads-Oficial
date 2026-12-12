import { test, expect, type Browser } from "@playwright/test";
import { escolherMotivosERever, irAoPassoDoPedido } from "../fixtures/pedido";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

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
      // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): passa-se pelos passos até à
      // revisão; o botão de publicar fica no fim dela.
      await irAoPassoDoPedido(p, 1);
      await expect(p.getByTestId("pedido-cidade")).toHaveAttribute("data-cidade-escolhida", "1");
      await escolherMotivosERever(p, ["trabalho_remoto"]);
      await p.getByTestId("pedido-publicar").click();
      const titulo = p.getByRole("heading", { name: "Pedido publicado" });
      await expect(titulo).toBeAttached({ timeout: 30_000 });
      await expect(titulo).toBeInViewport({ ratio: 1 });
      // Não fica escondido debaixo do cabeçalho pegajoso.
      await confirmacaoAbaixoDoCabecalho(p);
    });
  }
});

/**
 * Mordida da Pista 3 (#4525): a confirmação INTEIRA (o desenho em cima e o título) começa abaixo do que tapa o topo —
 * medir só o título deixava passar a vista colada ao topo (o desenho de 96 px tapado e o título ainda a 112 px).
 * O que tapa o topo: o cabeçalho pegajoso (página pública) ou, na casca do painel (E1391 D4, ≥ lg), o topo do contêiner
 * que rola (o <main>); no painel a 390 nada fica preso no topo.
 */
async function confirmacaoAbaixoDoCabecalho(p: import("@playwright/test").Page) {
  const titulo = p.getByRole("heading", { name: "Pedido publicado" });
  await expect(titulo).toBeInViewport({ ratio: 1 });
  const m = await p.getByTestId("pedido-confirmacao").evaluate((el) => {
    const h = Array.from(document.querySelectorAll("header")).find((e) => ["sticky", "fixed"].includes(getComputedStyle(e).position) && e.getBoundingClientRect().height > 0);
    let contentor: number | null = null;
    for (let pai = el.parentElement; pai && pai !== document.documentElement; pai = pai.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(pai).overflowY) && pai.scrollHeight > pai.clientHeight) {
        contentor = Math.max(0, pai.getBoundingClientRect().top);
        break;
      }
    }
    const t = el.querySelector("h2")!.getBoundingClientRect().top;
    const cabecalho = h ? h.getBoundingClientRect().bottom : 0;
    return { caixa: el.getBoundingClientRect().top, titulo: t, cabecalho, contentor, topo: Math.max(cabecalho, contentor ?? 0) };
  });
  // Na página pública há sempre o cabeçalho pegajoso (sem ele a medida não provaria nada). Na casca do painel (E1391 D4)
  // a 390 nada fica preso no topo (a referência é 0) e a ≥ lg quem rola é o <main> (a referência é o topo dele).
  const noPainel = new URL(p.url()).pathname.startsWith("/dashboard");
  if (!noPainel) expect(m.cabecalho, `há cabeçalho pegajoso na página pública (${JSON.stringify(m)})`).toBeGreaterThan(0);
  else if ((p.viewportSize()?.width ?? 0) >= 1024) expect(m.contentor, `no painel a ≥ lg rola o <main> (${JSON.stringify(m)})`).not.toBeNull();
  expect(m.caixa, `a confirmação começa abaixo do que tapa o topo (${JSON.stringify(m)})`).toBeGreaterThanOrEqual(m.topo);
  expect(m.titulo).toBeGreaterThanOrEqual(m.topo);
}

// Mordida da Pista 3 (#4525): o D3 fala da confirmação E dos anúncios compatíveis — com eles a página é longa (24 no lab).
test.describe("T2375 — E1391: com anúncios compatíveis, a confirmação e a contagem ficam à vista", () => {
  test.describe.configure({ mode: "default", timeout: 180_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  const idsC: Record<string, string | undefined> = {};

  test.beforeAll(async () => {
    idsC.dono = await criarConta({ email: `dono.t2375c.${sufixo}@lab.vivanomads.test`, nome: "Davi Compatível", role: "owner" }, senha);
    for (let i = 0; i < 4; i++) await criarImovelPronto(idsC.dono!, `Studio Compatível T2375 ${i} ${sufixo}`, { ativo: true, preco: 3000 });
  });
  test.afterAll(async () => {
    for (const k of ["m390", "m1280"]) if (idsC[k]) await adm().from("pedidos_moradia").delete().eq("inquilino_id", idsC[k]!);
    await apagarContas([idsC.m390, idsC.m1280, idsC.dono]);
  });

  for (const largura of [390, 1280]) {
    test(`com compatíveis, a ${largura}`, async ({ browser }: { browser: Browser }) => {
      const conta = { email: `mor${largura}.t2375c.${sufixo}@lab.vivanomads.test`, nome: "Nina Compatível", role: "tenant" as const };
      idsC[`m${largura}`] = await criarConta(conta, senha);
      const p = await entrar(browser, conta.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
      await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${dia(20)}&meses=3&orcamento=3500`, { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): os passos até à revisão.
      await irAoPassoDoPedido(p, 1);
      await expect(p.getByTestId("pedido-cidade")).toHaveAttribute("data-cidade-escolhida", "1");
      await escolherMotivosERever(p, ["trabalho_remoto"]);
      await p.getByTestId("pedido-publicar").click();
      await expect(p.getByRole("heading", { name: "Pedido publicado" })).toBeAttached({ timeout: 30_000 });
      await confirmacaoAbaixoDoCabecalho(p);
      await expect(p.getByTestId("pedido-confirmacao").getByText(/imóve(l|is) compatíve(l|is) agora/)).toBeInViewport({ ratio: 1 });
    });
  }
});
