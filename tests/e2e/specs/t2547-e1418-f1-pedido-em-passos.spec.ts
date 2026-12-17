import { test, expect, type Page } from "@playwright/test";
import { abrirMaisDetalhes, irAoPassoDoPedido } from "../fixtures/pedido";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2547 — E1418 F1 (mockup pedido-moradia-sequencia-completa, celular e computador, aprovado pelo Daniel a 12/12/2026):
  o formulário do pedido de moradia em passos.
  1. O começo: "Pedir uma moradia", os 3 passos, quem vê o pedido, "Começar o pedido".
  2. Onde e quando (passo 1 de 3): cidade e entrada obrigatórias; a cidade sempre com o estado, nunca adivinhada entre
     homónimas; a saída por extenso.
  3. Quanto e quem vai (passo 2 de 3): o orçamento obrigatório (o total do mês).
  4. Os motivos (passo 3 de 3): até 3, pela ordem de importância; "Prefiro não dizer" não se mistura; a partilha vem
     desligada; saúde só com autorização expressa. Opcional ("Saltar este passo").
  5. Rever e publicar: o resumo, o aviso que avisa sem travar e o "Publicar o pedido".
  6. O banco guarda a escolha inteira em `motivos` e, em `motivo` (o que o mural lê), só o partilhado.
  390 e 1280 px, sem rolagem lateral.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const SAIDA = "tests/laboratorio/saida";

async function semRolagemLateral(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

async function pedidoDe(inquilino: string) {
  const { data } = await adm()
    .from("pedidos_moradia")
    .select("id, motivo, motivos, motivos_partilhados, saude_autorizada_em, orcamento_mensal, cidade, uf")
    .eq("inquilino_id", inquilino)
    .order("criado_em", { ascending: false })
    .limit(1)
    .single();
  return data as { id: string; motivo: string | null; motivos: string[]; motivos_partilhados: boolean; saude_autorizada_em: string | null; orcamento_mensal: number; cidade: string; uf: string };
}

test.describe("T2547 — E1418 F1: o pedido de moradia em passos", () => {
  test.describe.configure({ mode: "default", timeout: 240_000 });

  test("visitante: o começo, a cidade nunca adivinhada, a entrada e o orçamento obrigatórios, os motivos até 3", async ({ browser }) => {
    for (const largura of [390, 1280]) {
      const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      const p = await ctx.newPage();
      await p.goto("/pedidos/novo", { waitUntil: "networkidle" });
      const form = p.getByTestId("pedido-formulario");
      await expect(form).toHaveAttribute("data-passo", "0");
      await expect(p.getByRole("heading", { name: "Pedir uma moradia" })).toBeVisible();
      await expect(p.getByTestId("pedido-passos-comeco").getByRole("listitem")).toHaveCount(3);
      await expect(p.getByTestId("pedido-quem-ve")).toContainText("Não veem o seu telefone nem o seu e-mail.");
      // E1418 conformidade (mockup tela 1): sem herói; o começo abre no «← Voltar».
      await expect(p.getByTestId("pedido-lateral")).toHaveCount(0);
      await expect(p.getByTestId("pedido-voltar-comeco")).toBeVisible();
      await semRolagemLateral(p);
      await p.screenshot({ path: `${SAIDA}/t2547-1-comeco-${largura}.png`, fullPage: true });

      // Passo 1: sem cidade escolhida na lista, não avança; homónimas pedem a lista.
      await p.getByTestId("pedido-comecar").click();
      await expect(form).toHaveAttribute("data-passo", "1");
      await expect(p.getByRole("heading", { name: "Onde e quando" })).toBeFocused();
      await expect(p.getByText("Passo 1 de 3. A cidade, a entrada e a saída são obrigatórias.")).toBeVisible();
      await p.getByTestId("pedido-cidade").fill("Bom Jesus");
      await p.getByTestId("pedido-cidade").blur();
      await p.getByTestId("pedido-continuar").click();
      await expect(p.getByTestId("pedido-erro")).toHaveText(/Escolha a cidade na lista de sugestões/);
      await expect(form).toHaveAttribute("data-passo", "1");
      await p.getByTestId("pedido-cidade").fill("Bom Jesus");
      const lista = p.getByRole("listbox", { name: "Cidades" });
      await expect(lista.getByRole("option").filter({ hasText: "Bom Jesus" })).not.toHaveCount(1); // várias, cada uma com o estado
      await p.getByTestId("pedido-cidade").fill("uberl");
      await lista.getByRole("option", { name: /Uberlândia – MG/ }).click();
      await expect(p.getByTestId("pedido-cidade")).toHaveValue("Uberlândia – MG");
      // Sem entrada, não avança.
      await p.getByTestId("pedido-continuar").click();
      await expect(p.getByTestId("pedido-erro")).toHaveText("Escolha a data de entrada.");
      await p.getByTestId("pedido-data").fill("2027-12-10");
      await p.getByTestId("pedido-prazo").selectOption("4");
      // Asserção alterada (E1418 conformidade, mockup tela 2, 17/12): a duração escolhe-se no cartão Saída, que diz a data.
      await expect(p.getByTestId("pedido-prazo").locator("option:checked")).toHaveText("10 de abril de 2028 · 4 meses");
      await p.screenshot({ path: `${SAIDA}/t2547-2-onde-e-quando-${largura}.png`, fullPage: true });
      await p.getByTestId("pedido-continuar").click();

      // Passo 2: sem orçamento, não avança.
      await expect(form).toHaveAttribute("data-passo", "2");
      await p.getByTestId("pedido-continuar").click();
      await expect(p.getByTestId("pedido-erro")).toHaveText("Diga até quanto pode pagar por mês.");
      await p.getByTestId("pedido-orcamento").fill("4100");
      await expect(p.getByTestId("pedido-mais-detalhes")).not.toHaveAttribute("open", "");
      await abrirMaisDetalhes(p);
      await expect(p.getByTestId("pedido-apresentacao-contador")).toHaveText("0/500");
      await p.screenshot({ path: `${SAIDA}/t2547-3-quanto-${largura}.png`, fullPage: true });
      await p.getByTestId("pedido-continuar").click();

      // Passo 3: até 3, pela ordem; o quarto fica travado; tirar um reabre; "Prefiro não dizer" limpa os outros.
      await expect(form).toHaveAttribute("data-passo", "3");
      await expect(p.getByTestId("pedido-partilhar")).toHaveAttribute("aria-checked", "false");
      for (const m of ["relocacao_corporativa", "trabalho_remoto", "mudanca_familiar"]) await p.getByTestId(`pedido-motivo-${m}`).click();
      await expect(p.getByTestId("pedido-motivo-relocacao_corporativa")).toHaveAttribute("data-ordem", "1");
      await expect(p.getByTestId("pedido-motivo-trabalho_remoto")).toHaveAttribute("data-ordem", "2");
      await expect(p.getByTestId("pedido-motivo-mudanca_familiar")).toHaveAttribute("data-ordem", "3");
      await expect(p.getByTestId("pedido-motivo-viagem_longa")).toBeDisabled();
      await expect(p.getByTestId("pedido-motivos-cheio")).toContainText("Já tem 3. Para trocar, tire um primeiro.");
      await p.getByTestId("pedido-motivo-trabalho_remoto").click();
      await expect(p.getByTestId("pedido-motivo-mudanca_familiar")).toHaveAttribute("data-ordem", "2");
      await expect(p.getByTestId("pedido-motivo-viagem_longa")).toBeEnabled();
      await p.getByTestId("pedido-motivo-prefiro-nao-dizer").click();
      await expect(p.getByTestId("pedido-motivos").locator('button[aria-pressed="true"]')).toHaveCount(1);
      await expect(p.getByTestId("pedido-motivo-prefiro-nao-dizer")).toHaveAttribute("aria-pressed", "true");
      // Saúde: o aviso aparece; a autorização só com a partilha ligada.
      await p.getByTestId("pedido-motivo-tratamento_medico").click();
      await expect(p.getByTestId("pedido-saude")).toContainText("só com a sua autorização expressa");
      await expect(p.getByTestId("pedido-autorizo-saude")).toHaveCount(0);
      await p.getByTestId("pedido-partilhar").click();
      await expect(p.getByTestId("pedido-autorizo-saude")).not.toBeChecked();
      await p.screenshot({ path: `${SAIDA}/t2547-4-motivos-${largura}.png`, fullPage: true });
      await p.getByTestId("pedido-rever").click();

      // Rever: o resumo, com a cidade e o estado.
      await expect(form).toHaveAttribute("data-passo", "4");
      const rev = p.getByTestId("pedido-revisao");
      await expect(rev).toContainText("Uberlândia · MG");
      await expect(rev).toContainText("10/12 a 10/04 · 4 meses");
      await expect(rev).toContainText("R$ 4.100");
      await expect(rev).toContainText("1 escolhido · partilhado");
      await expect(p.getByTestId("pedido-publicar")).toHaveText("Publicar o pedido");
      await expect(p.getByTestId("pedido-ao-publicar")).toContainText("Pode ter até 2 pedidos ativos.");
      await semRolagemLateral(p);
      await p.screenshot({ path: `${SAIDA}/t2547-5-rever-${largura}.png`, fullPage: true });
      // Asserção alterada (E1418 conformidade, mockup tela 5, 17/12): a revisão é só a leitura, sem «Alterar»; o «← Voltar»
      // volta um passo de cada vez.
      await expect(rev.getByRole("button")).toHaveCount(0);
      await p.getByTestId("pedido-voltar").click();
      await expect(form).toHaveAttribute("data-passo", "3");
      await p.getByTestId("pedido-voltar").click();
      await expect(form).toHaveAttribute("data-passo", "2");
      await ctx.close();
    }
  });

  test.describe("no laboratório: o que o banco guarda", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

    test.afterAll(async () => {
      for (const k of ["m1", "m2", "m3"]) if (ids[k]) await adm().from("pedidos_moradia").delete().eq("inquilino_id", ids[k]!);
      await apagarContas([ids.m1, ids.m2, ids.m3]);
    });

    test("partilha desligada: os motivos ficam só com a pessoa; o mural não lê nenhum", async ({ browser }) => {
      ids.m1 = await criarConta({ email: `m1.t2547.${sufixo}@lab.vivanomads.test`, nome: "Morador Um", role: "tenant" }, senha);
      const p = await entrar(browser, `m1.t2547.${sufixo}@lab.vivanomads.test`, senha);
      await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${dia(20)}&meses=3&orcamento=3500`, { waitUntil: "domcontentloaded" });
      await irAoPassoDoPedido(p, 3);
      for (const m of ["relocacao_corporativa", "trabalho_remoto"]) await p.getByTestId(`pedido-motivo-${m}`).click();
      await irAoPassoDoPedido(p, 4);
      await expect(p.getByTestId("pedido-revisao")).toContainText("2 escolhidos · não partilhados");
      await p.getByTestId("pedido-publicar").click();
      await expect(p.getByRole("heading", { name: "Pedido no ar" })).toBeVisible({ timeout: 30_000 });
      const ped = await pedidoDe(ids.m1!);
      expect([ped.motivos, ped.motivos_partilhados, ped.motivo, ped.saude_autorizada_em]).toEqual([["relocacao_corporativa", "trabalho_remoto"], false, null, null]);
      await p.context().close();
    });

    test("partilha ligada com saúde: sem autorização, saúde fica de fora; com ela, o mural lê 'Saúde'", async ({ browser }) => {
      ids.m2 = await criarConta({ email: `m2.t2547.${sufixo}@lab.vivanomads.test`, nome: "Morador Dois", role: "tenant" }, senha);
      const p = await entrar(browser, `m2.t2547.${sufixo}@lab.vivanomads.test`, senha);
      await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${dia(20)}&meses=3&orcamento=3500`, { waitUntil: "domcontentloaded" });
      await irAoPassoDoPedido(p, 3);
      for (const m of ["tratamento_medico", "viagem_longa"]) await p.getByTestId(`pedido-motivo-${m}`).click();
      await p.getByTestId("pedido-partilhar").click();
      await irAoPassoDoPedido(p, 4);
      await p.getByTestId("pedido-publicar").click();
      await expect(p.getByRole("heading", { name: "Pedido no ar" })).toBeVisible({ timeout: 30_000 });
      let ped = await pedidoDe(ids.m2!);
      expect([ped.motivos, ped.motivos_partilhados, ped.motivo, ped.saude_autorizada_em]).toEqual([["tratamento_medico", "viagem_longa"], true, "viagem_longa", null]);

      // Editar e autorizar: agora o primeiro (saúde) é o partilhado.
      await p.goto(`/pedidos/novo?editar=${ped.id}`, { waitUntil: "domcontentloaded" });
      await expect(p.getByText("Carregando o pedido…")).toHaveCount(0, { timeout: 45_000 });
      await irAoPassoDoPedido(p, 3);
      await expect(p.getByTestId("pedido-motivo-tratamento_medico")).toHaveAttribute("data-ordem", "1");
      await expect(p.getByTestId("pedido-partilhar")).toHaveAttribute("aria-checked", "true");
      await p.getByTestId("pedido-autorizo-saude").check();
      await irAoPassoDoPedido(p, 4);
      await p.getByRole("button", { name: "Salvar alterações" }).click();
      await p.waitForURL(/\/dashboard\/pedidos\?editado=1/, { timeout: 30_000 });
      ped = await pedidoDe(ids.m2!);
      expect([ped.motivo, ped.motivos_partilhados, Boolean(ped.saude_autorizada_em)]).toEqual(["tratamento_medico", true, true]);
      await p.context().close();
    });

    test("saltar os motivos publica sem motivo; o aviso da revisão avisa sem travar", async ({ browser }) => {
      ids.m3 = await criarConta({ email: `m3.t2547.${sufixo}@lab.vivanomads.test`, nome: "Morador Tres", role: "tenant" }, senha);
      const p = await entrar(browser, `m3.t2547.${sufixo}@lab.vivanomads.test`, senha);
      // Orçamento baixíssimo: nenhuma casa combina hoje.
      await p.goto(`/pedidos/novo?cidade=Uberl%C3%A2ndia&uf=MG&inicio=${dia(20)}&meses=3&orcamento=300`, { waitUntil: "domcontentloaded" });
      await irAoPassoDoPedido(p, 3);
      await p.getByTestId("pedido-motivo-viagem_longa").click();
      await p.getByTestId("pedido-saltar").click();
      await expect(p.getByTestId("pedido-formulario")).toHaveAttribute("data-passo", "4");
      await expect(p.getByTestId("pedido-revisao")).toContainText("Nenhum escolhido");
      await expect(p.getByTestId("pedido-aviso-sem-travar")).toContainText("Um aviso, sem travar:", { timeout: 20_000 });
      await expect(p.getByTestId("pedido-aviso-sem-travar")).toContainText("O pedido publica na mesma.");
      await expect(p.getByTestId("pedido-publicar")).toBeEnabled();
      await p.getByTestId("pedido-publicar").click();
      await expect(p.getByRole("heading", { name: "Pedido no ar" })).toBeVisible({ timeout: 30_000 });
      const ped = await pedidoDe(ids.m3!);
      expect([ped.motivos, ped.motivo, Number(ped.orcamento_mensal)]).toEqual([[], null, 300]);
      await p.context().close();
    });
  });
});
