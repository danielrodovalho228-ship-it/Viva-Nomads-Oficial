import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo, tornarContratoVigente } from "../fixtures/laboratorio";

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

  for (const largura of [390, 1280] as const) {
    test(`${largura} px: no ritmo da prova (cômodo a cômodo pelo "Próximo"), o item está na lista quando aparece "Item guardado."`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      const p = await entrarNaPagina(await ctx.newPage(), mor.email, senha);
      await p.goto(`/dashboard/estadia/${ids.c}/conferencia/entrada/roteiro`, { waitUntil: "domcontentloaded" });
      const primeiro = p.getByTestId("roteiro-comodo").first();
      await expect(primeiro).toBeVisible({ timeout: 30_000 });
      await primeiro.click();
      await p.evaluate(() => ((window as unknown as { __semRecarga?: boolean }).__semRecarga = true));
      for (let n = 1; n <= 4; n++) {
        await expect(p.getByTestId("comodo-form")).toBeVisible({ timeout: 30_000 });
        // O defeito da prova: a navegação do "Próximo" só muda o ?comodo= e o formulário ficava com o estado do cômodo
        // anterior — o "Item guardado." já estava à vista antes de guardar o item deste cômodo.
        await expect(p.getByText("Item guardado."), `cômodo ${n}: nenhum "Item guardado." antes de guardar aqui`).toHaveCount(0);
        const descricao = `Item ${n} a ${largura} px ${sufixo}`;
        await p.getByTestId("comodo-descricao").fill(descricao);
        await p.getByTestId("comodo-estado-ok").click();
        await p.getByTestId("comodo-registrar").click();
        await expect(p.getByText("Item guardado.")).toBeVisible({ timeout: 30_000 });
        const t0 = Date.now();
        // A medida do atraso entre "Item guardado." e a lista, para o relato (a prova é a asserção a seguir).
        await p.getByTestId("comodo-itens").getByText(descricao).waitFor({ timeout: 15_000 }).catch(() => {});
        console.log(`[t2489] ${largura} px, cômodo ${n}: a lista mostrou o item ${Date.now() - t0} ms depois de "Item guardado."`);
        await expect(p.getByTestId("comodo-itens"), `cômodo ${n}: o item está na lista já com "Item guardado." à vista`).toContainText(descricao, { timeout: 1_000 });
        await expect(p.getByTestId("comodo-itens-vazio")).toHaveCount(0);
        expect(await p.evaluate(() => (window as unknown as { __semRecarga?: boolean }).__semRecarga), "sem recarregar a página").toBe(true);
        if (n < 4) {
          const seguinte = p.getByTestId("comodo-seguinte");
          const href = await seguinte.getAttribute("href");
          await seguinte.click();
          // Só depois de a navegação chegar ao cômodo seguinte (o formulário antigo fica à vista durante a transição).
          await p.waitForURL((u) => `${u.pathname}${u.search}` === href, { timeout: 30_000 });
        }
      }
      await p.screenshot({ path: `tests/laboratorio/saida/t2489-ritmo-${largura}.png`, fullPage: true });
      await ctx.close();
    });
  }
});
