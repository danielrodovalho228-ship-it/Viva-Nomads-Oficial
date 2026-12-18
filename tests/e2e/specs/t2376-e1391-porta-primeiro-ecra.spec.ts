import { test, expect, type Page, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2376 — E1391 (lote 1, a porta): a regra do Daniel — "Publicar pedido de moradia" (a secção "Peça na Viva") sempre
  visível no ecrã principal. A trava MEDE a posição do botão no primeiro ecrã do Início, a 390 e a 1280, nos estados em
  que a ronda a viu descer abaixo da dobra:
    • morador recém-chegado: o Início vazio (E1486 peça 5) + convite da foto;
    • morador com decisões pendentes (duas ofertas recebidas no pedido) + convite da foto;
    • proprietário recém-chegado: os primeiros passos dentro do bloco principal + convite da foto;
    • proprietário com decisão pendente (pedido compatível avisado) + convite da foto.
  O botão inteiro tem de caber entre o fundo do cabeçalho e o topo da barra de baixo (no celular) ou o fundo da janela,
  depois de o bloco de dados do Início chegar (sem o marcador de carregamento).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const contas = {
  moradorNovo: { email: `morn.t2376.${sufixo}@lab.vivanomads.test`, nome: "Lia Porta Novo", role: "tenant" as const },
  moradorDecide: { email: `mord.t2376.${sufixo}@lab.vivanomads.test`, nome: "Rui Porta Decide", role: "tenant" as const },
  donoNovo: { email: `donn.t2376.${sufixo}@lab.vivanomads.test`, nome: "Ana Porta Nova", role: "owner" as const },
  donoDecide: { email: `dond.t2376.${sufixo}@lab.vivanomads.test`, nome: "Caio Porta Decide", role: "owner" as const },
  // Só publica o pedido avisado ao proprietário (os recém-chegados não podem ter pedido: o pedido conclui o 1º passo).
  autorPedido: { email: `mora.t2376.${sufixo}@lab.vivanomads.test`, nome: "Téo Porta Autor", role: "tenant" as const },
};
const ids: Record<string, string | undefined> = {};
/** E1391 (D6): para o proprietário, a porta do pedido de moradia é o mural. */
const PORTA_DONO = "Ver pedidos de moradia";
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

async function pedidoDe(inquilinoId: string): Promise<string> {
  const { data, error } = await adm()
    .from("pedidos_moradia")
    .insert({ inquilino_id: inquilinoId, cidade: "Uberlândia", uf: "MG", data_inicio: dia(20), prazo_meses: 3, orcamento_mensal: 3500, qtd_ocupantes: 1, motivo: "trabalho_remoto", motivos: ["trabalho_remoto"], motivos_partilhados: true, expira_em: new Date(Date.now() + 30 * 86_400_000).toISOString() })
    .select("id")
    .single();
  if (error) throw error;
  return data!.id as string;
}

/**
 * A posição do botão da porta no primeiro ecrã: cabe inteiro entre o cabeçalho e a barra de baixo (ou o fundo). Mede-se
 * só depois de o Início mostrar o estado pedido (`estado`): sob carga, uma leitura que passa do limite do Início sai como
 * "não li" e o estado não aparece — recarrega e tenta de novo, em vez de medir outro estado.
 */
async function portaNoPrimeiroEcra(p: Page, largura: number, estado: (p: Page) => Promise<void>, nomeDaPorta = "Publicar pedido de moradia") {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
  await expect(async () => {
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("inicio-secao-carregando")).toHaveCount(0, { timeout: 45_000 });
    await estado(p);
  }).toPass({ timeout: 150_000 });
  await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await p.evaluate(() => window.scrollTo(0, 0));
  const porta = p.getByRole("main").getByRole("link", { name: nomeDaPorta });
  await expect(porta).toBeVisible();
  const medida = await porta.evaluate((el) => {
    const caixa = el.getBoundingClientRect();
    // O cabeçalho fixo/pegajoso do topo e a barra fixa de baixo (celular), se existirem.
    let topo = 0;
    let fundo = window.innerHeight;
    for (const e of Array.from(document.querySelectorAll("header, nav"))) {
      const pos = getComputedStyle(e).position;
      if (pos !== "fixed" && pos !== "sticky") continue;
      const r = e.getBoundingClientRect();
      if (r.height === 0) continue;
      if (r.top <= 1 && r.bottom < window.innerHeight / 2) topo = Math.max(topo, r.bottom);
      if (r.bottom >= window.innerHeight - 1 && r.top > window.innerHeight / 2) fundo = Math.min(fundo, r.top);
    }
    return { cima: caixa.top, baixo: caixa.bottom, topo, fundo };
  });
  expect(medida.cima, `a ${largura}: o botão começa abaixo do cabeçalho (${JSON.stringify(medida)})`).toBeGreaterThanOrEqual(medida.topo);
  expect(medida.baixo, `a ${largura}: o botão acaba acima da barra de baixo / da dobra (${JSON.stringify(medida)})`).toBeLessThanOrEqual(medida.fundo);
}

test.describe("T2376 — E1391: a porta Publicar pedido no primeiro ecrã do Início", () => {
  // Um processo só, pelas contas do beforeAll (com vários, cada um criaria as suas).
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

  const paginas: Record<string, Page> = {};

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    for (const [chave, c] of Object.entries(contas)) ids[chave] = await criarConta(c, senha);
    // Proprietário com decisão: um imóvel ativo e um pedido compatível avisado a ele (a regra do sino).
    ids.imovel = await criarImovelPronto(ids.donoDecide!, `Studio Porta T2376 ${sufixo}`, { ativo: true, preco: 3200 });
    ids.imovel2 = await criarImovelPronto(ids.donoDecide!, `Loft Porta T2376 ${sufixo}`, { ativo: true, preco: 3300 });
    ids.pedidoDono = await pedidoDe(ids.autorPedido!);
    await adm().from("pedido_avisos").insert({ pedido_id: ids.pedidoDono, dono_id: ids.donoDecide, imovel_id: ids.imovel, canal: "nenhum" });
    // Morador com decisões: duas ofertas recebidas no pedido dele, à espera de aceite.
    ids.pedidoMorador = await pedidoDe(ids.moradorDecide!);
    await adm().from("respostas_pedido").insert([
      { pedido_id: ids.pedidoMorador, proprietario_id: ids.donoDecide, imovel_id: ids.imovel, mensagem: "Tenho um imóvel.", status: "enviada" },
      { pedido_id: ids.pedidoMorador, proprietario_id: ids.donoDecide, imovel_id: ids.imovel2, mensagem: "Tenho outro.", status: "enviada" },
    ]);
    for (const chave of ["moradorNovo", "moradorDecide", "donoNovo", "donoDecide"] as const) paginas[chave] = await entrar(browser, contas[chave].email, senha);
  });

  test.afterAll(async () => {
    for (const k of ["moradorNovo", "moradorDecide", "autorPedido"]) if (ids[k]) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids[k]!);
    await apagarContas([ids.donoNovo, ids.donoDecide, ids.moradorNovo, ids.moradorDecide, ids.autorPedido]);
  });

  const curto = { timeout: 5_000 };
  for (const largura of [390, 1280]) {
    test(`morador recém-chegado (o Início vazio + convite da foto), a ${largura}`, async () => {
      await portaNoPrimeiroEcra(paginas.moradorNovo, largura, async (p) => {
        // Asserção alterada (E1486 peça 5, 14/12): o morador sem nada vê o Início vazio do mockup 4A/4B (a cena, a frase e
        // os dois caminhos); a porta Publicar pedido de moradia é um deles. Antes: os primeiros passos "Para encontrar seu imóvel".
        await expect(p.getByTestId("inicio-morador-vazio")).toContainText("Ainda não tem nada por aqui", curto);
        await expect(p.getByTestId("convite-foto-perfil")).toBeVisible(curto);
      });
    });

    test(`morador com duas ofertas à espera (decisões + convite da foto), a ${largura}`, async () => {
      await portaNoPrimeiroEcra(paginas.moradorDecide, largura, async (p) => {
        await expect(p.getByTestId("lista-decisoes").getByText("para o seu pedido de moradia")).toHaveCount(2, curto);
        await expect(p.getByTestId("convite-foto-perfil")).toBeVisible(curto);
        // E1500: a mais urgente (a primeira da lista da fonte) abre o cartão destacada; só ela.
        const cartao = p.getByTestId("inicio-cartao-decisao");
        await expect(cartao.locator('[data-testid="decisao"][data-urgente="1"]')).toHaveCount(1, curto);
        await expect(cartao.locator('[data-testid="decisao"]').first()).toHaveAttribute("data-urgente", "1", curto);
      });
      // E1500, cura DU-1/DU-2 da Pista 4 (15/12): o destaque que se VÊ é a borda forest (#1c6b3a), e o ponteiro por cima
      // não a troca pelo sage (#2e7d5b). As outras ofertas, no "Mais 1 a decidir", ficam com a borda comum (sage-200).
      const p = paginas.moradorDecide;
      const cartao = p.getByTestId("inicio-cartao-decisao");
      const urgente = cartao.locator('[data-testid="decisao"][data-urgente="1"]');
      await expect(urgente).toHaveCSS("border-top-color", "rgb(28, 107, 58)", curto);
      await expect(urgente).toHaveCSS("border-top-width", "1px", curto);
      await urgente.hover();
      // Lida UMA vez, depois de o transition-colors acabar: um toHaveCSS (que repete) passaria no 1.º quadro da transição.
      const corComOPonteiro = await urgente.evaluate(async (el) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await Promise.all(el.getAnimations().map((a) => a.finished));
        return getComputedStyle(el).borderTopColor;
      });
      expect(corComOPonteiro, "com o ponteiro por cima, o destaque continua forest").toBe("rgb(28, 107, 58)");
      await p.mouse.move(0, 0);
      await cartao.getByTestId("inicio-decisoes-resto").locator("summary").click();
      const outra = cartao.getByTestId("inicio-decisoes-resto").locator('[data-testid="decisao"]');
      await expect(outra).toHaveCount(1, curto);
      await expect(outra).not.toHaveAttribute("data-urgente", /.*/, curto);
      await expect(outra).toHaveCSS("border-top-color", "rgb(220, 233, 224)", curto);
    });

    test(`proprietário recém-chegado (primeiros passos no bloco + convite da foto), a ${largura}`, async () => {
      await portaNoPrimeiroEcra(paginas.donoNovo, largura, async (p) => {
        await expect(p.getByTestId("inicio-dono-passos")).toBeVisible(curto);
        await expect(p.getByTestId("convite-foto-perfil")).toBeVisible(curto);
        // Asserção alterada (E1391, 11/12): a porta do proprietário é o mural, "Ver pedidos de moradia" (D6).
      }, PORTA_DONO);
    });

    test(`proprietário com pedido compatível à espera (decisão + convite da foto), a ${largura}`, async () => {
      await portaNoPrimeiroEcra(paginas.donoDecide, largura, async (p) => {
        await expect(p.getByTestId("inicio-dono-principal")).toContainText("Pedido de moradia compatível com o seu imóvel", curto);
        await expect(p.getByTestId("convite-foto-perfil")).toBeVisible(curto);
        // Asserção alterada (E1391, 11/12): a porta do proprietário é o mural, "Ver pedidos de moradia" (D6).
      }, PORTA_DONO);
    });
  }
});
