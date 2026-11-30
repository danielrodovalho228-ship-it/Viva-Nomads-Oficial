import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T1824 — E1272 (ORDEM-DUET 1471): "Recibos e notas" (/dashboard/recibos) abre para o dono, com o recibo emitido. Em
  produção, a tela dava "Não conseguimos abrir esta tela…" (persistente): a leitura de src/lib/data/recibos.ts embutia
  contratos a partir de documentos_fiscais sem a coluna, e desde a 0374 (a 2.ª ligação, encerramento_contrato_id) o
  PostgREST recusa o embed ambíguo. O caminho é o de produção: o morador confirma pela tela, o REC é emitido, e o dono
  abre a tela e lê o recibo com o imóvel. Simulação declarada: o contrato e o registro por confirmar gravados pelo
  laboratório. Laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t1824.${sufixo}@lab.vivanomads.test`, nome: "Rosa Recibos", role: "owner" as const };
const inq = { email: `inq.t1824.${sufixo}@lab.vivanomads.test`, nome: "Saulo Confirma", role: "tenant" as const };
const ids: Record<string, string | undefined> = {};
const TITULO = `Studio recibos ${sufixo}`;
const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const documento = async () => (await adm().from("documentos_fiscais").select("numero").eq("pagamento_id", ids.pagamento!).maybeSingle()).data as { numero: string } | null;

test.describe("T1824 — E1272: Recibos e notas abre para o dono, com o recibo emitido @E1272", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq]);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { ativo: true, preco: 3360 });
    const agora = new Date().toISOString();
    const { data: c, error } = await adm()
      .from("contratos")
      .insert({
        property_id: ids.imovel, tenant_id: ids.inq, owner_plan: "free", faixa: "temporada", prazo_total_dias: 60, aluguel_mensal: 3360,
        tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 806.4, qtd_ocupantes: 1, status: "ativo", garantia: "caucao",
        assinado_proprietario_em: agora, assinado_inquilino_em: agora,
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = c.id as string;
    const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: ids.contrato, numero_bloco: 1, inicio: dia(-10), fim: dia(49), meses: 2, valor: 6720, caucao: 0, status: "ativo" }).select("id").single();
    if (eb) throw eb;
    const { data: pg, error: ep } = await adm()
      .from("pagamentos_bloco")
      .insert({ bloco_id: bl!.id, contrato_id: ids.contrato, tipo: "aluguel", valor: 3360, data_pagamento: dia(-1), marcado_por: ids.dono, confirmado_pelo_inquilino: false, confirmado_em: null })
      .select("id")
      .single();
    if (ep) throw ep;
    ids.pagamento = pg!.id as string;
  });
  test.afterAll(async () => {
    await apagarContas([ids.inq, ids.dono]);
  });

  test("1. o morador confirma: o REC é emitido", async ({ browser }) => {
    const m = await entrar(browser, inq.email, senha);
    await m.goto("/dashboard/locacoes", { waitUntil: "domcontentloaded" });
    const confirmar = m.getByTestId("confirmar-pagamentos");
    await expect(confirmar).toBeVisible({ timeout: 20_000 });
    await confirmar.getByRole("button", { name: /Confirmar/ }).click();
    await expect
      .poll(async () => (await documento())?.numero ?? (await adm().from("documentos_falhas").select("etapa, motivo").eq("pagamento_id", ids.pagamento!).maybeSingle()).data ?? null, { timeout: 60_000, message: "o REC emitido" })
      .toEqual(expect.stringMatching(/^REC-\d{4}-\d{6}$/));
    await m.context().close();
  });

  test("2. o dono abre Recibos e notas: a tela carrega e mostra o recibo, com o imóvel", async ({ browser }) => {
    const numero = (await documento())!.numero;
    const p = await entrar(browser, dono.email, senha);
    await p.goto("/dashboard/recibos", { waitUntil: "domcontentloaded" });
    await expect(p.getByText("Não conseguimos abrir esta tela"), "a tela não cai (E1272)").toHaveCount(0);
    await expect(p.getByTestId("recibos-dono")).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("recibos-filtro-imovel")).toContainText(TITULO);
    await expect(p.getByTestId("recibos-lista")).toContainText(numero, { timeout: 20_000 });
    await p.context().close();
  });
});
