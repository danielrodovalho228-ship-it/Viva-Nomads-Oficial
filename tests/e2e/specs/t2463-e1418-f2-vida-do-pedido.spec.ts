import { test, expect } from "@playwright/test";
import {
  NO_LABORATORIO,
  adm,
  apagarContas,
  criarConta,
  entrar,
  novaSenha,
  novoSufixo,
} from "../fixtures/laboratorio";

/**
 * T2463 — E1418 F2: a vida do pedido (mockup pedido-moradia, telas 7, 10, 11 e 12). Conta NOVA de moradora com três
 * pedidos gravados direto: (A) ativo há 8 dias e sem respostas; (B) expirado; (C) pausado agora.
 *  1. Os meus pedidos: A ativo e C pausado há menos de 7 dias somam 2 — o limite cheio é dito e a porta do novo fecha.
 *  2. O pedido A abre como "Ainda sem respostas", com o que costuma travar e o que pode fazer.
 *  3. O pedido B abre como "Este pedido expirou"; "Pedir de novo com os mesmos dados" leva à revisão com a mesma cidade.
 *  4. Reativar o pausado C com o limite cheio é recusado com o porquê (o servidor confere também).
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = {
  email: `mor.vida.${sufixo}@lab.vivanomads.test`,
  nome: "Marina Vida",
  role: "tenant" as const,
};
const ids: { morador?: string; a?: string; b?: string; c?: string } = {};
const DIA = 86_400_000;
const dia = (d: Date) => d.toISOString().slice(0, 10);

async function pedido(campos: Record<string, unknown>): Promise<string> {
  const { data, error } = await adm()
    .from("pedidos_moradia")
    .insert({
      inquilino_id: ids.morador,
      cidade: "Uberlândia",
      uf: "MG",
      prazo_meses: 4,
      orcamento_mensal: 4100,
      qtd_ocupantes: 2,
      ...campos,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

test.describe("T2463 — E1418 F2: a vida do pedido", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
    ids.a = await pedido({
      data_inicio: dia(new Date(Date.now() + 40 * DIA)),
      criado_em: new Date(Date.now() - 8 * DIA).toISOString(),
    });
    ids.b = await pedido({
      data_inicio: dia(new Date(Date.now() + 20 * DIA)),
      status: "expirado",
    });
    ids.c = await pedido({
      data_inicio: dia(new Date(Date.now() + 60 * DIA)),
      orcamento_mensal: 3200,
      qtd_ocupantes: 1,
    });
    // Pausado agora: o banco carimba pausado_em (0410).
    const { error } = await adm()
      .from("pedidos_moradia")
      .update({ status: "pausado" })
      .eq("id", ids.c);
    if (error) throw error;
  });

  test.afterAll(async () => {
    if (ids.morador)
      await adm()
        .from("pedidos_moradia")
        .delete()
        .eq("inquilino_id", ids.morador);
    await apagarContas([ids.morador]);
  });

  test("1. os meus pedidos: o limite cheio é dito e a porta do novo fecha", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const p = await entrar(browser, morador.email, senha);
    await p.goto("/dashboard/pedidos", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("pedidos-limite")).toContainText(
      "Já tem 2 pedidos. Para publicar outro, encerre ou conclua um deles.",
      { timeout: 20_000 },
    );
    await expect(p.getByRole("link", { name: "Novo pedido" })).toHaveCount(0);
    await expect(p.getByTestId("pedido-abrir")).toHaveCount(3);
    await p.close();
  });

  test("2. o pedido sem respostas há 7 dias diz o que costuma travar e o que fazer", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const p = await entrar(browser, morador.email, senha);
    await p.goto(`/dashboard/pedidos/${ids.a}`, {
      waitUntil: "domcontentloaded",
    });
    const tela = p.getByTestId("pedido-detalhe");
    await expect(tela).toHaveAttribute("data-fase", "sem_resposta", {
      timeout: 20_000,
    });
    await expect(
      p.getByRole("heading", { name: "Ainda sem respostas" }),
    ).toBeVisible();
    await expect(tela.getByTestId("meu-pedido-travao")).toContainText(
      "Não é um erro seu",
    );
    await expect(tela.getByTestId("meu-pedido-resumo")).toContainText(
      "Uberlândia · MG",
    );
    await expect(tela.getByTestId("meu-pedido-resumo")).toContainText(
      "R$ 4.100 por mês",
    );
    // E1418 conformidade (mockup …-desktop.html, d2, 17/12): no computador, o pedido à direita (com «Publicado») e
    // «Gerir o pedido» à esquerda; no celular, a ordem da tela 7 (resumo antes das respostas) e sem o cartão «Gerir».
    await p.setViewportSize({ width: 1280, height: 900 });
    await expect(tela.getByTestId("meu-pedido-gerir")).toBeVisible();
    await expect(tela.getByTestId("meu-pedido-resumo")).toContainText("Publicado");
    const resumo = (await tela.getByTestId("meu-pedido-resumo-cartao").boundingBox())!;
    const respostas = (await tela.getByTestId("meu-pedido-respostas").boundingBox())!;
    expect(resumo.x, "o pedido à direita").toBeGreaterThan(respostas.x + respostas.width - 1);
    await p.setViewportSize({ width: 390, height: 844 });
    await expect(tela.getByTestId("meu-pedido-gerir")).toBeHidden();
    const resumo390 = (await tela.getByTestId("meu-pedido-resumo-cartao").boundingBox())!;
    const respostas390 = (await tela.getByTestId("meu-pedido-respostas").boundingBox())!;
    expect(resumo390.y, "no celular, o resumo vem antes das respostas").toBeLessThan(respostas390.y);
    await p.close();
  });

  test("3. o pedido expirado pede de novo com os mesmos dados", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const p = await entrar(browser, morador.email, senha);
    await p.goto(`/dashboard/pedidos/${ids.b}`, {
      waitUntil: "domcontentloaded",
    });
    await expect(
      p.getByRole("heading", { name: "Este pedido expirou" }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("meu-pedido-selo")).toHaveText(
      "Fechado pela Viva",
    );
    await p.getByTestId("meu-pedido-pedir-de-novo").click();
    await p.waitForURL(/\/dashboard\/pedidos\/novo\?de=/, { timeout: 20_000 });
    await expect(p.getByText("Uberlândia").first()).toBeVisible({
      timeout: 20_000,
    });
    await p.close();
  });

  test("4. reativar o pausado com o limite cheio é recusado com o porquê", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    // O expirado não conta; fica o ativo A + o pausado C. Um segundo ativo enche o limite antes de reativar C.
    await adm()
      .from("pedidos_moradia")
      .update({ status: "ativo" })
      .eq("id", ids.b);
    const p = await entrar(browser, morador.email, senha);
    await p.goto(`/dashboard/pedidos/${ids.c}`, {
      waitUntil: "domcontentloaded",
    });
    await p.getByTestId("meu-pedido-reativar").click({ timeout: 20_000 });
    await expect(p.getByTestId("meu-pedido-erro")).toContainText(
      "Já tem 2 pedidos.",
      { timeout: 15_000 },
    );
    await p.close();
  });
});
