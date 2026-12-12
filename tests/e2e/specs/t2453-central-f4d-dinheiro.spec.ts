import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";

/*
  T2453 — Central da equipe, fatia 4d (mockup central-equipe-sequencia-completa, tela 11 "Dinheiro e documentos",
  aprovado pelo Daniel em 12/12/2026) @central-f4d. "A visão da equipe sobre o dinheiro."
   1. A 390 px, pelo Início: a entrada leva à tela; a tela diz o contexto e a regra de ouro (a Viva não movimenta
      dinheiro); as cauções por devolver batem com a conta feita aqui, à parte, a partir do banco; uma caução confirmada
      num contrato de contas de teste fica FORA do número (cerca 3); os recibos levam à fila das falhas; só lê.
  O observador (sem a permissão de dinheiro) está no T604: a tela some da barra dele e mostra só o aviso.
*/

type Pg = { contrato_id: string; valor: number | string };
type Ctr = { id: string; tenant_id: string | null; properties: { owner_id: string | null } | null };

const reais = (v: number) => "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });

/** A conta à parte: cauções confirmadas, não anuladas, não devolvidas; fora = teste ou equipe em qualquer das partes. */
async function contaAParte(): Promise<{ n: number; total: number; fora: number }> {
  const { data: pgs, error } = await adm().from("pagamentos_bloco").select("contrato_id, valor").eq("tipo", "caucao").eq("confirmado_pelo_inquilino", true).is("anulado_em", null).limit(5000);
  if (error) throw error;
  const soma = new Map<string, number>();
  for (const p of (pgs ?? []) as Pg[]) soma.set(p.contrato_id, (soma.get(p.contrato_id) ?? 0) + Number(p.valor));
  const ids = [...soma.keys()];
  if (!ids.length) return { n: 0, total: 0, fora: 0 };
  const [{ data: ctrs }, { data: acs }, { data: prz }, { data: teste }, { data: equipe }] = await Promise.all([
    adm().from("contratos").select("id, tenant_id, properties(owner_id)").in("id", ids),
    adm().from("caucao_acertos").select("contrato_id").in("contrato_id", ids).in("status", ["devolvida_integral", "desconto_confirmado"]),
    adm().from("caucao_prazos").select("contrato_id").in("contrato_id", ids).not("devolvida_em", "is", null),
    adm().from("profiles").select("id").eq("is_teste", true).limit(5000),
    adm().from("profiles").select("id").eq("role", "admin").limit(1000),
  ]);
  const devolvidas = new Set([...(acs ?? []), ...(prz ?? [])].map((r) => (r as { contrato_id: string }).contrato_id));
  const fora = new Set([...(teste ?? []), ...(equipe ?? [])].map((p) => (p as { id: string }).id));
  const porId = new Map(((ctrs ?? []) as unknown as Ctr[]).map((c) => [c.id, c]));
  let n = 0;
  let total = 0;
  let nFora = 0;
  for (const id of ids) {
    const v = soma.get(id)!;
    if (devolvidas.has(id) || v <= 0) continue;
    const c = porId.get(id);
    if ([c?.tenant_id, c?.properties?.owner_id].some((x) => !!x && fora.has(x))) nFora++;
    else {
      n++;
      total += v;
    }
  }
  return { n, total: Math.round(total * 100) / 100, fora: nFora };
}

test.describe("T2453 — Central, fatia 4d: dinheiro e documentos @central-f4d", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ timeout: 150_000 });

  let pagamentoId: string | null = null;
  test.afterAll(async () => {
    if (pagamentoId) await adm().from("pagamentos_bloco").delete().eq("id", pagamentoId);
  });

  test("1. a 390 px: do Início à tela; a regra de ouro; as cauções batem com o banco; a de teste fica fora; só lê", async ({ browser }) => {
    // Um contrato de contas de teste, com bloco, sem caução registada nem acerto: recebe uma caução confirmada agora.
    const { data: teste } = await adm().from("profiles").select("id").eq("is_teste", true).limit(5000);
    const ids = ((teste ?? []) as { id: string }[]).map((p) => p.id);
    expect(ids.length).toBeGreaterThan(0);
    const { data: candidatos } = await adm()
      .from("contratos")
      .select("id, tenant_id, properties!inner(owner_id), contrato_blocos!inner(id)")
      .in("tenant_id", ids.slice(0, 300))
      // Contrato com seguro-fiança não recebe caução (0076).
      .or("garantia.is.null,garantia.neq.seguro_fianca")
      .order("created_at", { ascending: false })
      .limit(40);
    let escolhido: { id: string; bloco: string; dono: string } | null = null;
    for (const c of (candidatos ?? []) as unknown as { id: string; properties: { owner_id: string }; contrato_blocos: { id: string }[] }[]) {
      const [{ count: pg }, { count: ac }] = await Promise.all([
        adm().from("pagamentos_bloco").select("id", { count: "exact", head: true }).eq("contrato_id", c.id).eq("tipo", "caucao"),
        adm().from("caucao_acertos").select("id", { count: "exact", head: true }).eq("contrato_id", c.id),
      ]);
      if (!pg && !ac) {
        escolhido = { id: c.id, bloco: c.contrato_blocos[0].id, dono: c.properties.owner_id };
        break;
      }
    }
    test.skip(!escolhido, "nenhum contrato de teste livre para a caução");
    const antes = await contaAParte();
    const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    const { data: pg, error } = await adm()
      .from("pagamentos_bloco")
      .insert({ bloco_id: escolhido!.bloco, contrato_id: escolhido!.id, tipo: "caucao", valor: 1234, forma: "pix", data_pagamento: hoje, marcado_por: escolhido!.dono, confirmado_pelo_inquilino: true, confirmado_em: new Date().toISOString() })
      .select("id")
      .single();
    expect(error).toBeNull();
    pagamentoId = (pg as { id: string }).id;
    const depois = await contaAParte();
    // A caução nova é de contas de teste: entra no "fora", não no número.
    expect(depois.fora).toBe(antes.fora + 1);
    expect([depois.n, depois.total]).toEqual([antes.n, antes.total]);

    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    const entrada = page.getByTestId("central-entrada-dinheiro");
    await expect(entrada).toContainText("Dinheiro e documentos", { timeout: 30_000 });
    await expect(entrada).toHaveAttribute("href", "/admin/dinheiro");
    await entrada.click();
    await expect(page).toHaveURL(/\/admin\/dinheiro$/);
    const tela = page.getByTestId("central-dinheiro");
    await expect(page.getByTestId("dinheiro-contexto")).toHaveText("A visão da equipe sobre o dinheiro. Quem não tem a permissão de dinheiro não vê esta tela.", { timeout: 30_000 });
    await expect(page.getByTestId("dinheiro-regra")).toContainText("A Viva não movimenta dinheiro");

    const naTela = await tela.getByTestId("caucoes-guardadas-valor").textContent();
    const foraNaTela = (await tela.getByTestId("caucoes-fora").textContent()) ?? "";
    const fim = await contaAParte();
    // Outra spec pode mexer nas cauções ao mesmo tempo: só se compara quando a conta à parte não mudou.
    if (fim.n === depois.n && fim.total === depois.total && fim.fora === depois.fora) {
      expect(naTela).toBe(depois.n === 0 ? "Nenhuma" : `${depois.n} · ${reais(depois.total)}`);
      expect(foraNaTela).toContain(`${depois.fora} ${depois.fora === 1 ? "caução ficou" : "cauções ficaram"} fora (contas de teste e da equipe).`);
    }
    await expect(tela.getByTestId("caucoes-proxima-valor")).not.toHaveText("Não foi possível ler agora.");
    await expect(tela.getByTestId("recibos-falta")).toHaveAttribute("href", "/admin/documentos#falhas");
    await expect(tela.getByTestId("recibos-falta-valor")).not.toHaveText("Não foi possível ler agora.");
    await expect(tela.getByTestId("pagamentos-hoje")).toHaveAttribute("href", "/admin/financeiro");
    await expect(tela.getByTestId("pagamentos-hoje-valor")).not.toHaveText("Não foi possível ler agora.");
    await expect(tela.getByTestId("devolucoes-por-fazer-valor")).not.toHaveText("Não foi possível ler agora.");
    await expect(tela.locator("button, form, input, textarea, select")).toHaveCount(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t2453-central-dinheiro-390.png", fullPage: true });
    await ctx.close();
  });
});
