import { test, expect, type Page, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2377 — E1391, lote 2: as telas do pedido de moradia, uma trava por defeito do levantamento (a 390 px, onde a ronda
  os viu; o D4 também sem sessão):
    • D4  — logado, /pedidos/novo abre na casca do painel (sem o aviso de testes, o menu e o rodapé do site); o visitante
            continua na página pública.
    • D5  — no mural do proprietário, a subaba "Pedidos na cidade" (a ativa) e as três abas do mural cabem inteiras.
    • D8  — o imóvel escolhido na oferta aparece inteiro (nome e preço), sem corte.
    • D9  — Meus pedidos vazio tem UMA porta para o pedido novo, não duas.
    • D10 — as ações do cartão de Meus pedidos seguem uma fileira só, que quebra como texto (nenhum botão desce de linha
            havendo lugar na linha de cima).
    • D11 — a edição do pedido não repete o herói de marketing nem o aviso de pré-lançamento.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  moradorVazio: { email: `morv.t2377.${sufixo}@lab.vivanomads.test`, nome: "Bia Sem Pedido", role: "tenant" as const },
  moradorPedido: { email: `morp.t2377.${sufixo}@lab.vivanomads.test`, nome: "Leo Com Pedido", role: "tenant" as const },
  dono: { email: `dono.t2377.${sufixo}@lab.vivanomads.test`, nome: "Rita Mural", role: "owner" as const },
};
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const TITULO_LONGO = `Apartamento mobiliado perto do campus T2377 ${sufixo}`;

async function pedidoDe(inquilinoId: string): Promise<string> {
  const { data, error } = await adm()
    .from("pedidos_moradia")
    .insert({ inquilino_id: inquilinoId, cidade: "Uberlândia", uf: "MG", data_inicio: dia(20), prazo_meses: 3, orcamento_mensal: 3800, qtd_ocupantes: 1, motivo: "trabalho_remoto", motivos: ["trabalho_remoto"], motivos_partilhados: true, expira_em: new Date(Date.now() + 30 * 86_400_000).toISOString() })
    .select("id")
    .single();
  if (error) throw error;
  return data!.id as string;
}

/** Recarrega até a tela mostrar o que se espera (sob carga, uma leitura do servidor pode chegar vazia). */
async function abrir(p: Page, url: string, pronto: (p: Page) => Promise<void>) {
  await expect(async () => {
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await pronto(p);
  }).toPass({ timeout: 120_000 });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** A caixa do elemento cabe inteira na largura visível (e fora das setas "‹ ›" da fileira, se houver). */
async function cabeInteiro(p: Page, testid: string) {
  return p.getByTestId(testid).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    let esq = 0;
    let dir = window.innerWidth;
    const fileira = el.closest("[data-fileira-rolavel]");
    if (fileira) {
      for (const s of Array.from(fileira.querySelectorAll<HTMLElement>("[data-testid=fileira-seta-esq], [data-testid=fileira-seta-dir]"))) {
        const c = s.getBoundingClientRect();
        if (s.dataset.testid === "fileira-seta-esq") esq = Math.max(esq, c.right);
        else dir = Math.min(dir, c.left);
      }
    }
    let pai: HTMLElement | null = el.parentElement;
    while (pai) {
      const ov = getComputedStyle(pai).overflowX;
      if (ov !== "visible") {
        const c = pai.getBoundingClientRect();
        esq = Math.max(esq, c.left);
        dir = Math.min(dir, c.right);
      }
      pai = pai.parentElement;
    }
    return { esq: r.left, dir: r.right, limiteEsq: esq, limiteDir: dir, cabe: r.left >= esq - 1 && r.right <= dir + 1 };
  });
}

test.describe("T2377 — E1391 lote 2: as telas do pedido de moradia", () => {
  test.describe.configure({ timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

  const paginas: Record<string, Page> = {};

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    for (const [chave, c] of Object.entries(contas)) ids[chave] = await criarConta(c, senha);
    ids.imovel = await criarImovelPronto(ids.dono!, TITULO_LONGO, { ativo: true, preco: 3500 });
    ids.pedido = await pedidoDe(ids.moradorPedido!);
    await adm().from("pedido_avisos").insert({ pedido_id: ids.pedido, dono_id: ids.dono, imovel_id: ids.imovel, canal: "nenhum" });
    for (const chave of Object.keys(contas)) paginas[chave] = await entrar(browser, contas[chave as keyof typeof contas].email, senha);
  });

  test.afterAll(async () => {
    for (const k of ["moradorVazio", "moradorPedido"]) if (ids[k]) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids[k]!);
    await apagarContas([ids.dono, ids.moradorVazio, ids.moradorPedido]);
  });

  test("D4: logado, o pedido novo abre na casca do painel; o visitante segue na página pública", async ({ browser }) => {
    const p = paginas.moradorVazio;
    await abrir(p, "/pedidos/novo", async (pg) => {
      await expect(pg.getByTestId("pedido-formulario")).toBeVisible({ timeout: 30_000 });
    });
    await expect(p).toHaveURL(/\/dashboard\/pedidos\/novo/);
    // Asserção alterada (E1404, 11/12): a casca do painel lia-se na barra de baixo. Asserção alterada (E1427, menu único): a
    // casca do painel é a faixa do menu único (em cima) e a barra de baixo; o topo da equipe (topo-celular) não aparece.
    await expect(p.getByTestId("mu-faixa")).toBeVisible();
    await expect(p.getByTestId("topo-celular")).toHaveCount(0);
    await expect(p.getByRole("navigation", { name: "Navegação principal" })).toBeVisible();
    await expect(p.getByTestId("aviso-testes")).toHaveCount(0);
    await expect(p.getByTestId("rodape-assistente")).toHaveCount(0);
    // A edição também (o link "Editar" de Meus pedidos).
    const q = paginas.moradorPedido;
    await abrir(q, `/pedidos/novo?editar=${ids.pedido}`, async (pg) => {
      // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): "Editar seu pedido" fica por cima do título do passo.
      await expect(pg.getByText("Editar seu pedido", { exact: true })).toBeVisible({ timeout: 30_000 });
    });
    await expect(q).toHaveURL(new RegExp(`/dashboard/pedidos/novo\\?editar=${ids.pedido}`));
    await expect(q.getByTestId("aviso-testes")).toHaveCount(0);

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const visitante = await ctx.newPage();
    await visitante.goto("/pedidos/novo", { waitUntil: "domcontentloaded" });
    await expect(visitante.getByTestId("pedido-formulario")).toBeVisible({ timeout: 30_000 });
    await expect(visitante).toHaveURL(/\/pedidos\/novo$/);
    await ctx.close();
  });

  test("D5: no mural, a subaba ativa e as três abas cabem inteiras a 390", async () => {
    const p = paginas.dono;
    await p.setViewportSize({ width: 390, height: 844 });
    await abrir(p, "/dashboard/pedidos-cidade", async (pg) => {
      await expect(pg.getByTestId("abas-pedidos-dono")).toBeVisible({ timeout: 30_000 });
    });
    await expect(p.getByTestId("subaba-dono-pedidos-cidade")).toHaveAttribute("aria-current", "page");
    await expect.poll(async () => (await cabeInteiro(p, "subaba-dono-pedidos-cidade")).cabe, { message: "a subaba ativa fica fora do ecrã" }).toBe(true);
    for (const aba of ["aba-novos", "aba-respondidos", "aba-ignorados"]) {
      const m = await cabeInteiro(p, aba);
      expect(m.cabe, `${aba} cortada: ${JSON.stringify(m)}`).toBe(true);
    }
  });

  test("D8: o imóvel da oferta aparece inteiro (nome e preço) a 390", async () => {
    const p = paginas.dono;
    await p.setViewportSize({ width: 390, height: 844 });
    await abrir(p, `/dashboard/pedidos-cidade?pedido=${ids.pedido}&imovel=${ids.imovel}`, async (pg) => {
      await expect(pg.getByTestId("oferta-form")).toBeVisible({ timeout: 30_000 });
    });
    const form = p.getByTestId("oferta-form");
    // Nenhum controlo do formulário corta o texto que mostra: um <select> fechado mostra só o que cabe na caixa.
    const cortes = await form.evaluate((f) => {
      const ctx = document.createElement("canvas").getContext("2d")!;
      const out: string[] = [];
      for (const s of Array.from(f.querySelectorAll("select"))) {
        const cs = getComputedStyle(s);
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const texto = s.options[s.selectedIndex]?.text ?? "";
        const util = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16; // a seta nativa
        if (ctx.measureText(texto).width > util) out.push(texto);
      }
      for (const el of Array.from(f.querySelectorAll<HTMLElement>("label, span, p"))) {
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "visible") out.push(el.innerText);
      }
      return out;
    });
    expect(cortes, "texto cortado no formulário da oferta").toEqual([]);
    await expect(form).toContainText(TITULO_LONGO);
    await expect(form).toContainText("R$ 3.500");
  });

  test("D9: Meus pedidos vazio tem uma porta só para o pedido novo", async () => {
    const p = paginas.moradorVazio;
    await p.setViewportSize({ width: 390, height: 844 });
    await abrir(p, "/dashboard/pedidos", async (pg) => {
      // Asserção alterada (E1421, ordem 2397): o título é o nome da aba ("Pedidos de moradia").
      await expect(pg.getByRole("heading", { level: 1, name: "Pedidos de moradia", exact: true })).toBeVisible({ timeout: 30_000 });
    });
    const portas = p.getByRole("main").locator('a[href*="pedidos/novo"]:visible');
    await expect(portas).toHaveCount(1);
    // E1488-2 (decisão do Gerente, 14/12): a porta única da aplicação é /dashboard/pedidos/novo — a mesma do botão de cima.
    await expect(portas).toHaveAttribute("href", "/dashboard/pedidos/novo");
    await portas.click();
    await expect(p).toHaveURL(/\/dashboard\/pedidos\/novo\/?$/, { timeout: 30_000 });
  });

  test("D10: as ações do cartão de Meus pedidos seguem uma fileira só a 390", async () => {
    const p = paginas.moradorPedido;
    await p.setViewportSize({ width: 390, height: 844 });
    await abrir(p, "/dashboard/pedidos", async (pg) => {
      await expect(pg.getByTestId("pedido-editar")).toBeVisible({ timeout: 30_000 });
    });
    const cartao = p.locator("section, article, div").filter({ has: p.getByTestId("pedido-editar") }).filter({ has: p.getByTestId("pedido-excluir") }).last();
    const medida = await cartao.evaluate((c) => {
      const botoes = Array.from(c.querySelectorAll<HTMLElement>("button, a")).filter((b) =>
        /^(Pausar|Reativar|Marcar atendido|Editar|Excluir|Renovar pedido)$/.test(b.innerText.trim())
      );
      const caixas = botoes.map((b) => ({ t: b.innerText.trim(), ...JSON.parse(JSON.stringify(b.getBoundingClientRect())) }));
      // Todos no mesmo contentor (uma fileira só).
      const pais = new Set(botoes.map((b) => b.parentElement));
      // Quebra como texto: um botão só desce de linha se não cabia no fim da linha de cima.
      const fileira = botoes[0]?.parentElement?.getBoundingClientRect();
      const gap = botoes[0]?.parentElement ? parseFloat(getComputedStyle(botoes[0].parentElement).columnGap) || 0 : 0;
      const descidas: string[] = [];
      for (let i = 1; i < caixas.length; i++) {
        const a = caixas[i - 1];
        const b = caixas[i];
        if (b.top > a.top + 1 && fileira && a.right + gap + b.width <= fileira.right + 1) descidas.push(`${b.t} desceu com lugar ao lado de ${a.t}`);
      }
      return { pais: pais.size, descidas, caixas: caixas.map((c) => `${c.t}@${Math.round(c.left)},${Math.round(c.top)}`) };
    });
    expect(medida.pais, `ações em contentores diferentes: ${medida.caixas.join(" | ")}`).toBe(1);
    expect(medida.descidas, medida.caixas.join(" | ")).toEqual([]);
  });

  test("D11: a edição do pedido não repete o herói nem o aviso de pré-lançamento", async () => {
    const p = paginas.moradorPedido;
    await p.setViewportSize({ width: 390, height: 844 });
    await abrir(p, "/dashboard/pedidos", async (pg) => {
      await expect(pg.getByTestId("pedido-editar")).toBeVisible({ timeout: 30_000 });
    });
    await p.getByTestId("pedido-editar").click();
    // Asserção alterada (E1418 F1, formulário em passos aprovado a 12/12/2026): "Editar seu pedido" fica por cima do título do passo.
    await expect(p.getByText("Editar seu pedido", { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("pedido-lateral")).toHaveCount(0);
    await expect(p.getByTestId("pedido-aviso-pre-lancamento")).toHaveCount(0);
    await expect(p.getByText("Deixe os imóveis virem até você")).toHaveCount(0);
  });
});
