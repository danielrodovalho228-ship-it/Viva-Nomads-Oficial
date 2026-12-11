import { test, expect, type Page, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2376X (ensaio Pista 3) — E1391 (lote 1, a porta): a regra do Daniel — "Publicar pedido de moradia" (a secção "Peça na Viva") sempre
  visível no ecrã principal. A trava MEDE a posição do botão no primeiro ecrã do Início, a 390 e a 1280, nos estados em
  que a ronda a viu descer abaixo da dobra:
    • morador recém-chegado: primeiros passos ("Para encontrar seu imóvel") + convite da foto;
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
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

async function pedidoDe(inquilinoId: string): Promise<string> {
  const { data, error } = await adm()
    .from("pedidos_moradia")
    .insert({ inquilino_id: inquilinoId, cidade: "Uberlândia", uf: "MG", data_inicio: dia(20), prazo_meses: 3, orcamento_mensal: 3500, qtd_ocupantes: 1, motivo: "trabalho_remoto", expira_em: new Date(Date.now() + 30 * 86_400_000).toISOString() })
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
async function portaNoPrimeiroEcra(p: Page, largura: number, estado: (p: Page) => Promise<void>) {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
  await expect(async () => {
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("inicio-secao-carregando")).toHaveCount(0, { timeout: 45_000 });
    await estado(p);
  }).toPass({ timeout: 150_000 });
  await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await p.evaluate(() => window.scrollTo(0, 0));
  const porta = p.getByRole("main").getByRole("link", { name: "Publicar pedido de moradia" });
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

test.describe("T2376X — ensaio Pista 3: morador depois do 1º pedido (sem ofertas)", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  const c = { email: `morp.t2376x.${sufixo}@lab.vivanomads.test`, nome: "Iva Porta Pedido", role: "tenant" as const };
  let pag: Page;
  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    ids.m = await criarConta(c, senha);
    ids.ped = await pedidoDe(ids.m!);
    pag = await entrar(browser, c.email, senha);
  });
  test.afterAll(async () => {
    if (ids.m) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids.m!);
    await apagarContas([ids.m]);
  });
  for (const largura of [390, 1280]) {
    test(`morador com o 1º pedido publicado, sem ofertas, a ${largura}`, async () => {
      await portaNoPrimeiroEcra(pag, largura, async (p) => {
        await expect(p.getByTestId("convite-foto-perfil")).toBeVisible({ timeout: 5_000 });
      });
      const txt = await pag.getByRole("main").innerText();
      console.log(`ESTADO ${largura}: ` + txt.slice(0, 600).replace(/\n+/g, " | "));
    });
  }
});
