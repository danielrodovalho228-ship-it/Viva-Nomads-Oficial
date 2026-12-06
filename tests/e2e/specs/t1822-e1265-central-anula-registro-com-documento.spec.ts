import { test, expect, type Browser, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, liberarLimiteChamados, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T1822 — E1265 (ORDEM-DUET 1462): a decisão da Central sobre um registro CONFIRMADO com o seu documento, pela tela, no
  laboratório (as migrações todas, a forma real das tabelas e das relações). A perna 6b no VN-000110: o cartão falhava
  sempre com "Não foi possível ler o registro.". A t1800 (caso 3) passava porque o registro dela é gravado pelo
  laboratório, SEM documento; em produção a confirmação do morador emite o REC, e a anulação do REC (dentro da
  anular_pagamento) dava 42501 desde a 0374 — a operação inteira desfeita. Aqui o caminho é o de produção:
   1. o morador confirma pela tela: o REC é emitido e o envio grava (a 2.ª coisa que a 0374 partiu);
   2. o dono pede a anulação à Central (o chamado do registro, com a nota do sistema);
   3. os caminhos de recusa continuam a recusar: o chamado de simulação com uma parte que não é de teste (E1244);
   4. a Central anula: o registro, o documento, o evento "pagamento_anulado" (caminho central, com o chamado) e o aviso ao
      morador; outra vez, "Este registro já foi anulado." e nada muda.
  A recusa da conta observadora (E1246) e a guarda do contexto (ORDEM-DUET 1170) ficam nas travas unitárias
  (src/lib/data/e1229-anulacao.test.ts); a prova executada da guarda do documento é a t1821.
  Simulação declarada: o contrato assinado e o registro por confirmar gravados pelo laboratório. Laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t1822.${sufixo}@lab.vivanomads.test`, nome: "Lena Pede Anulação", role: "owner" as const };
const inq = { email: `inq.t1822.${sufixo}@lab.vivanomads.test`, nome: "Rui Confirma Recibo", role: "tenant" as const };
const ids: Record<string, string | undefined> = {};
const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const MOTIVO_PEDIDO = "valor lançado em duplicidade no bloco";
const MOTIVO_CENTRAL = "anulação conferida pela Central, a pedido do proprietário";

async function abrir(browser: Browser, email: string, caminho: string): Promise<Page> {
  const p = await entrar(browser, email, senha);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(caminho, { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}
const pagamento = async () => (await adm().from("pagamentos_bloco").select("anulado_em, anulado_motivo, confirmado_pelo_inquilino").eq("id", ids.pagamento!).single()).data!;
const documento = async () =>
  (await adm().from("documentos_fiscais").select("id, numero, anulado_em, anulado_motivo, envio").eq("pagamento_id", ids.pagamento!).maybeSingle()).data as
    | { id: string; numero: string; anulado_em: string | null; anulado_motivo: string | null; envio: unknown[] }
    | null;
const eventos = async () => ((await adm().from("contrato_eventos").select("autor_id, dados").eq("contrato_id", ids.contrato!).eq("tipo", "pagamento_anulado")).data ?? []) as { autor_id: string; dados: Record<string, unknown> }[];

test.describe("T1822 — E1265: a Central anula um registro confirmado com o seu documento @E1265", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq]);
    await liberarLimiteChamados();
    ids.imovel = await criarImovelPronto(ids.dono, `Studio recibo anulado ${sufixo}`, { ativo: true, preco: 3360 });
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
    const { data: bl, error: eb } = await adm()
      .from("contrato_blocos")
      .insert({ contrato_id: ids.contrato, numero_bloco: 1, inicio: dia(-10), fim: dia(49), meses: 2, valor: 6720, caucao: 0, status: "ativo" })
      .select("id")
      .single();
    if (eb) throw eb;
    const { data: pg, error: ep } = await adm()
      .from("pagamentos_bloco")
      .insert({ bloco_id: bl!.id, contrato_id: ids.contrato, tipo: "aluguel", valor: 3360, data_pagamento: dia(-10), marcado_por: ids.dono, confirmado_pelo_inquilino: false, confirmado_em: null })
      .select("id")
      .single();
    if (ep) throw ep;
    ids.pagamento = pg!.id as string;
  });
  test.afterAll(async () => {
    if (ids.contrato) {
      const { data: ch } = await adm().from("chamados").select("id").eq("contexto_id", ids.contrato);
      const chs = ((ch ?? []) as { id: string }[]).map((x) => x.id);
      if (chs.length) await adm().from("chamados").delete().in("id", chs);
    }
    await apagarContas([ids.inq, ids.dono]);
  });

  test("1. o morador confirma pela tela: o REC é emitido e o envio grava", async ({ browser }) => {
    const m = await abrir(browser, inq.email, "/dashboard/locacoes");
    const confirmar = m.getByTestId("confirmar-pagamentos");
    await expect(confirmar).toBeVisible({ timeout: 20_000 });
    await confirmar.getByRole("button", { name: /Confirmar/ }).click();
    await expect.poll(async () => (await pagamento()).confirmado_pelo_inquilino, { timeout: 20_000 }).toBe(true);
    // O REC nasce no after() da confirmação; se não nascer, a falha da emissão diz porquê (documentos_falhas).
    await expect
      .poll(async () => (await documento())?.numero ?? (await adm().from("documentos_falhas").select("etapa, motivo").eq("pagamento_id", ids.pagamento!).maybeSingle()).data ?? null, { timeout: 60_000, message: "o REC emitido na confirmação" })
      .toEqual(expect.stringMatching(/^REC-\d{4}-\d{6}$/));
    await expect.poll(async () => (await documento())?.envio?.length ?? 0, { timeout: 45_000, message: "o envio do REC grava (a 0374 recusava com 42501)" }).toBeGreaterThan(0);
    await m.context().close();
  });

  test("2. o dono pede a anulação à Central: o chamado do registro", async ({ browser }) => {
    const p = await abrir(browser, dono.email, "/dashboard/contratos");
    const recibo = p.locator(`[data-contrato="${ids.contrato}"]`).getByTestId("recibo-pagamento").first();
    await expect(recibo).toBeVisible({ timeout: 20_000 });
    await expect(recibo.getByTestId("anular-registro")).toHaveText("Pedir anulação à Central");
    await recibo.getByTestId("anular-registro").click();
    await recibo.getByTestId("anular-motivo").fill(MOTIVO_PEDIDO);
    await recibo.getByTestId("anular-confirmar").click();
    await expect(recibo.getByTestId("anular-feito")).toContainText(/chamado/i, { timeout: 20_000 });
    const { data: ch } = await adm().from("chamados").select("id, simulacao, contexto_tipo, contexto_id").eq("contexto_id", ids.contrato!).eq("usuario_id", ids.dono!).maybeSingle();
    expect(ch, "o chamado do pedido").not.toBeNull();
    expect({ simulacao: ch!.simulacao, tipo: ch!.contexto_tipo }, "duas contas de teste → simulação, no contrato do registro (o caso do VN-000110)").toEqual({ simulacao: true, tipo: "contrato" });
    ids.chamado = ch!.id as string;
    expect((await pagamento()).anulado_em, "o registro continua ativo").toBeNull();
    await p.context().close();
  });

  test("3 e 4. a recusa da simulação com uma parte real continua; depois a Central anula o registro, o documento, a trilha e o aviso", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    // 3. o chamado de simulação com uma parte que não é de teste: recusa (E1244), e nada muda.
    await adm().from("profiles").update({ is_teste: false }).eq("id", ids.inq!);
    await p.goto(`/admin/atendimento/${ids.chamado}`, { waitUntil: "domcontentloaded" });
    const caixa = p.getByTestId("central-anular");
    await expect(caixa).toBeVisible({ timeout: 20_000 });
    await caixa.getByTestId("central-anular-motivo").fill(MOTIVO_CENTRAL);
    await caixa.getByTestId("central-anular-registro").click();
    await expect(caixa.getByTestId("central-anular-erro")).toHaveText("Este chamado é de simulação: só anula registros de um contrato em que as duas contas são de teste.", { timeout: 20_000 });
    expect((await pagamento()).anulado_em, "a recusa não anula").toBeNull();
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.inq!);

    // 4. a Central anula.
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.getByTestId("central-anular-motivo").fill(MOTIVO_CENTRAL);
    await p.getByTestId("central-anular-registro").click();
    await expect(p.getByTestId("central-anulado"), "o cartão anula (na perna 6b: 'Não foi possível ler o registro.')").toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("central-anular-erro")).toHaveCount(0);
    const pg = await pagamento();
    expect({ anulado: !!pg.anulado_em, motivo: pg.anulado_motivo }, "o registro").toEqual({ anulado: true, motivo: MOTIVO_CENTRAL });
    const doc = (await documento())!;
    expect({ anulado: !!doc.anulado_em, motivo: doc.anulado_motivo }, "o documento ligado").toEqual({ anulado: true, motivo: MOTIVO_CENTRAL });
    const ev = await eventos();
    expect(ev.length, "um evento na trilha").toBe(1);
    expect(ev[0].dados).toMatchObject({ caminho: "central", pagamento_id: ids.pagamento, documento: doc.numero, motivo: MOTIVO_CENTRAL });
    expect(String(ev[0].dados.chamado ?? "")).toMatch(/^VN-\d+$/);
    // O aviso ao morador (como na t1800: pelo começo do título — o guarda de contato pode mascarar os dígitos do número).
    await expect
      .poll(async () => ((await adm().from("avisos").select("titulo").eq("usuario_id", ids.inq!).ilike("titulo", "A equipe da Viva anulou, a pedido do proprietário, o registro%")).data ?? []).length, { timeout: 20_000, message: "o aviso ao morador" })
      .toBe(1);

    // Outra vez: já anulado, e nada muda.
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.getByTestId("central-anular-motivo").fill(MOTIVO_CENTRAL);
    await p.getByTestId("central-anular-registro").click();
    await expect(p.getByTestId("central-anular-erro")).toHaveText("Este registro já foi anulado.", { timeout: 20_000 });
    expect((await eventos()).length, "uma só anulação").toBe(1);
    await ctx.close();
  });
});
