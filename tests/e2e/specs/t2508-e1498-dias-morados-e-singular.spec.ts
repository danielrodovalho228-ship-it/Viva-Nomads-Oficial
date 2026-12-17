import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2508 — E1498, decisão do coordenador (16/12): os dias efetivamente morados e o singular.
   • Os dias de cada estadia concluída são o período do contrato (contratos.periodo, dos blocos), cortado na data de
     saída efetiva. A que existe é a da entrega das chaves (conferencias.chaves_entregues_em, vistoria de saída); o
     pedido de encerramento não grava data de saída. Sem blocos, o prazo do contrato (a regra A).
   • Ivo: um contrato de 90 dias (um bloco de 90 dias) com as chaves entregues ao 40.º dia: 40 dias, "1 mês morado".
     Com a regra A seriam 90 dias e "3 meses".
   • Eva: um contrato de 31 dias sem blocos: o prazo dele, "31 dias em 1 estadia".
   • Rita: um contrato de 1 dia sem blocos: "1 dia em 1 estadia", no singular.
   • Todas as superfícies mudam juntas (uma leitura só): o espelho do Ivo, a candidatura dele que o Gil vê e o espelho
     do Gil (o proprietário, que conta a mesma estadia: "1 mês alugado pela Viva", "40 dias em 1 estadia").
  A 390 e a 1280 px. Unitários: src/lib/perfil/numeros-de-confianca.test.ts e src/lib/perfil/e1498-e1499-ligacoes.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ivo = { email: `ivo.t2508.${sufixo}@lab.vivanomads.test`, nome: "Ivo Melo", role: "tenant" as const };
const eva = { email: `eva.t2508.${sufixo}@lab.vivanomads.test`, nome: "Eva Lima", role: "tenant" as const };
const rita = { email: `rita.t2508.${sufixo}@lab.vivanomads.test`, nome: "Rita Gois", role: "tenant" as const };
const gil = { email: `gil.t2508.${sufixo}@lab.vivanomads.test`, nome: "Gil Souto", role: "owner" as const };
const ids: { ivo?: string; eva?: string; rita?: string; gil?: string; imovel?: string } = {};

const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

async function contrato(inquilino: string, dias: number): Promise<string> {
  const agora = new Date().toISOString();
  const { data, error } = await adm()
    .from("contratos")
    .insert({
      property_id: ids.imovel,
      tenant_id: inquilino,
      owner_plan: "essential",
      faixa: "media_estadia",
      prazo_total_dias: dias,
      aluguel_mensal: 3000,
      tamanho_bloco_meses: 3,
      comissao_percent: 0.12,
      comissao_valor: 360,
      qtd_ocupantes: 1,
      status: "concluido",
      encerrado_em: agora,
      assinado_proprietario_em: agora,
      assinado_inquilino_em: agora,
    })
    .select("id")
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

async function abrirNumero(p: Page, chave: "estadias" | "meses", texto: string, detalhe: string) {
  const item = p.getByTestId("perfil-numeros").locator(`[data-numero="${chave}"]`);
  await expect(item.getByTestId("numero-explicado-botao")).toHaveText(texto, { timeout: 20_000 });
  await item.getByTestId("numero-explicado-botao").click();
  await expect(item.getByTestId("numero-explicado-frase")).toHaveText(detalhe);
}

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T2508 — E1498: os dias efetivamente morados e o singular", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async () => {
    ids.ivo = await criarConta(ivo, senha);
    ids.eva = await criarConta(eva, senha);
    ids.rita = await criarConta(rita, senha);
    ids.gil = await criarConta(gil, senha);
    ids.imovel = await criarImovelPronto(ids.gil, `Loft da Praça ${sufixo}`, { ativo: true, preco: 3000 });
    // O Ivo: 90 dias num bloco (o período), chaves entregues ao 40.º dia (o dia da entrega conta).
    const c = await contrato(ids.ivo, 90);
    const inicio = dia(-200);
    const fim = dia(-111);
    const chaves = dia(-161);
    const { error: eb } = await adm()
      .from("contrato_blocos")
      .insert({ contrato_id: c, numero_bloco: 1, inicio, fim, meses: 3, valor: 9000, caucao: 3000, status: "encerrado" });
    if (eb) throw eb;
    const { error: ec } = await adm().from("conferencias").insert({ contrato_id: c, tipo: "saida", chaves_entregues_em: chaves });
    if (ec) throw ec;
    // A Eva e a Rita: contratos sem blocos (o período é o prazo).
    await contrato(ids.eva, 31);
    await contrato(ids.rita, 1);
    await criarLead(ids.gil, ids.ivo, ids.imovel);
  });
  test.afterAll(async () => {
    await apagarContas([ids.ivo, ids.eva, ids.rita, ids.gil]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o espelho do Ivo: 40 dias (encerrado ao dia 40), "1 mês morado"`, async ({ browser }) => {
      const p = await entrar(browser, ivo.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      await abrirNumero(p, "estadias", "1 estadia concluída", "40 dias em 1 estadia");
      await abrirNumero(p, "meses", "1 mês morado pela Viva", "40 dias em 1 estadia");
      await expect(p.getByTestId("seu-perfil-publico")).not.toContainText(/90 dias|3 meses/);
      await semEstouro(p);
    });

    test(`${largura} px — a candidatura do Ivo que o Gil vê: a mesma conta`, async ({ browser }) => {
      const p = await entrar(browser, gil.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/leads");
      await expect(p.getByTestId("candidato-resumo")).toHaveText("1 estadia concluída · 1 mês morado pela Viva", { timeout: 20_000 });
      await semEstouro(p);
    });

    test(`${largura} px — o espelho do Gil (proprietário): a mesma estadia, 40 dias`, async ({ browser }) => {
      const p = await entrar(browser, gil.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      // O Gil é dono das três estadias (40 + 31 + 1 = 72 dias → 2 meses).
      await abrirNumero(p, "meses", "2 meses alugados pela Viva", "72 dias em 3 estadias");
      await semEstouro(p);
    });

    test(`${largura} px — a Eva (sem blocos): o prazo do contrato, "31 dias em 1 estadia"`, async ({ browser }) => {
      const p = await entrar(browser, eva.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      await abrirNumero(p, "estadias", "1 estadia concluída", "31 dias em 1 estadia");
      await abrirNumero(p, "meses", "1 mês morado pela Viva", "31 dias em 1 estadia");
      await semEstouro(p);
    });

    test(`${largura} px — a Rita: "1 dia em 1 estadia", no singular`, async ({ browser }) => {
      const p = await entrar(browser, rita.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/conta/perfil");
      await abrirNumero(p, "estadias", "1 estadia concluída", "1 dia em 1 estadia");
      await expect(p.getByTestId("perfil-numeros").locator('[data-numero="meses"]')).toHaveCount(0);
      await semEstouro(p);
    });
  }
});
