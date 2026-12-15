import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, tornarContratoVigente } from "../fixtures/laboratorio";

/*
  T2489 — check-in, tela 3 (ordem do Gerente, ronda das 17:05 de 15/12; defeito da prova ao vivo em VN-CT-72174EE5):
  o morador regista um item no cômodo e, depois de "Item guardado.", a lista "Itens deste cômodo" mostra o item NA HORA,
  sem recarregar a página. Antes da cura ficava "Nenhum item registrado neste cômodo ainda." até recarregar.
  Um contrato ativo com as duas assinaturas e o bloco a começar hoje: a janela de 48 h da entrada está aberta.
  Laboratório; não é prova ao vivo no site.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2489.${sufixo}@lab.vivanomads.test`, nome: "Rita Roteiro", role: "owner" as const };
const mor = { email: `mor.t2489.${sufixo}@lab.vivanomads.test`, nome: "Caio Captura", role: "tenant" as const };
const ids: Record<string, string> = {};

test.describe("T2489 — tela 3: o item guardado aparece na lista do cômodo sem recarregar", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.mor = await criarConta(mor, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.mor]);
    ids.im = await criarImovelPronto(ids.dono, `Studio da captura ${sufixo}`, { ativo: true });
    const t = new Date().toISOString();
    const { data: c, error } = await adm()
      .from("contratos")
      .insert({ property_id: ids.im, tenant_id: ids.mor, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 768, qtd_ocupantes: 1, garantia: "caucao", status: "ativo", assinado_proprietario_em: t, assinado_inquilino_em: t })
      .select("id")
      .single();
    if (error) throw error;
    ids.c = c!.id as string;
    await tornarContratoVigente(ids.c, ids.dono);
  });

  test.afterAll(async () => {
    if (ids.c) {
      const { data: confs } = await adm().from("conferencias").select("id").eq("contrato_id", ids.c);
      const cids = (confs ?? []).map((x) => x.id as string);
      if (cids.length) {
        await adm().from("conferencia_itens").delete().in("conferencia_id", cids);
        await adm().from("conferencias").delete().in("id", cids);
      }
      await adm().from("pagamentos_bloco").delete().eq("contrato_id", ids.c);
      await adm().from("contrato_blocos").delete().eq("contrato_id", ids.c);
      await adm().from("contratos").delete().eq("id", ids.c);
    }
    await apagarContas([ids.dono, ids.mor]);
  });

  test("390 px: depois de 'Item guardado.', a lista do cômodo já tem o item (sem recarregar)", async ({ browser }) => {
    const p = await entrar(browser, mor.email, senha);
    await p.goto(`/dashboard/estadia/${ids.c}/conferencia/entrada/roteiro`, { waitUntil: "domcontentloaded" });
    const primeiro = p.getByTestId("roteiro-comodo").first();
    await expect(primeiro).toBeVisible({ timeout: 30_000 });
    await primeiro.click();
    await expect(p.getByTestId("comodo-form")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("comodo-itens-vazio")).toBeVisible();

    // Marca a página: se a lista só aparecer depois de uma recarga inteira, a marca some e o teste acusa.
    await p.evaluate(() => ((window as unknown as { __semRecarga?: boolean }).__semRecarga = true));
    const descricao = `Sofá de 3 lugares sem manchas ${sufixo}`;
    await p.getByTestId("comodo-descricao").fill(descricao);
    await p.getByTestId("comodo-estado-ok").click();
    await p.getByTestId("comodo-registrar").click();
    await expect(p.getByText("Item guardado.")).toBeVisible({ timeout: 30_000 });

    const lista = p.getByTestId("comodo-itens");
    await expect(lista, "o item entra na lista na hora").toContainText(descricao, { timeout: 15_000 });
    await expect(p.getByTestId("comodo-itens-vazio")).toHaveCount(0);
    expect(await p.evaluate(() => (window as unknown as { __semRecarga?: boolean }).__semRecarga), "sem recarregar a página").toBe(true);

    // O segundo item também entra (a lista acompanha cada gravação, não só a primeira).
    const outro = `Mesa de centro de vidro ${sufixo}`;
    await p.getByTestId("comodo-descricao").fill(outro);
    await p.getByTestId("comodo-estado-desgaste_normal").click();
    await p.getByTestId("comodo-registrar").click();
    await expect(lista).toContainText(outro, { timeout: 15_000 });
    await expect(lista).toContainText(descricao);
    await p.screenshot({ path: "tests/laboratorio/saida/t2489-lista-atualizada-390.png", fullPage: true });
    await p.context().close();
  });
});
