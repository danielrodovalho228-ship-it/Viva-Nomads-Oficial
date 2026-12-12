import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2234 — E1298 @E1298: o "ocupado" da busca é o do calendário público (bloqueios + contratos ativos), e a data de
  entrada confere a janela do mínimo do próprio anúncio. Na /buscar, sem login:
   T1 um imóvel com contrato À ESPERA DE ASSINATURAS (status ativo, ninguém assinou) a partir do 10.º dia:
      • com entrada no 1.º dia, o imóvel NÃO aparece; no calendário da página do imóvel, os dias 10 e 30 estão
        indisponíveis como "ocupado";
      • controlo: com entrada no 80.º dia (depois do contrato) aparece; o dia 5 do calendário está disponível.
   T2 um imóvel com mínimo de 60 dias e bloqueio nos dias 31 a 59: com entrada no 1.º dia, NÃO aparece;
      • controlo: com entrada no 70.º dia aparece.
  Na main de antes do E1298, T1 (busca) e T2 caem: a busca só lia os bloqueios e conferia sempre 30 dias.
  Laboratório; não é prova ao vivo no site.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2234.${sufixo}@lab.vivanomads.test`, nome: "Odete Ocupacao Sobrenome", role: "owner" as const };
const inq = { email: `inq.t2234.${sufixo}@lab.vivanomads.test`, nome: "Otto Ocupacao Sobrenome", role: "tenant" as const };
const ids: { dono?: string; inq?: string; contrato?: string; minimo?: string; lead?: string } = {};

/** Dia n a partir de hoje em Brasília (AAAA-MM-DD). */
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

async function naBusca(page: Page, imovel: string, entrada: string): Promise<boolean> {
  await page.goto(`/buscar?entrada=${entrada}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("busca-lista")).toBeVisible({ timeout: 30_000 });
  // A /buscar lê a entrada da URL depois de montar (useEffect): antes disso a lista vem sem o filtro de datas. A pílula
  // "Datas" fica premida no mesmo desenho em que o filtro passa a valer — só então se conta.
  // Asserção alterada (E1390, 10/12): local e datas abrem pela linha de resumo da barra (barra-abrir); o valor lê-se em barra-resumo.
  await expect(page.getByTestId("barra-resumo")).toContainText(/Entrada \d{2}\/\d{2}/, { timeout: 30_000 });
  return (await page.locator(`[data-testid="card-resultado"][data-id="${imovel}"]`).count()) > 0;
}

test.describe("T2234 — E1298: ocupado da busca = calendário, janela com o mínimo do anúncio", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.contrato = await criarImovelPronto(ids.dono, `Studio com contrato ${sufixo}`, { ativo: true, preco: 2800 });
    ids.minimo = await criarImovelPronto(ids.dono, `Studio sessenta dias ${sufixo}`, { ativo: true, preco: 2800 });
    for (const [id, minimo] of [[ids.contrato, 30], [ids.minimo, 60]] as const) {
      const { data, error } = await adm().from("properties").update({ available_from: dia(0), min_period_days: minimo }).eq("id", id).select("min_period_days").single();
      if (error) throw error;
      expect(data?.min_period_days, "o mínimo do anúncio ficou gravado").toBe(minimo);
    }
    ids.lead = await criarLead(ids.dono, ids.inq, ids.contrato, true);
    // T1: contrato gerado e à espera das assinaturas (status ativo, nenhuma assinatura), dias 10 a 69.
    const { error } = await adm()
      .from("contratos")
      .insert({
        lead_id: ids.lead, property_id: ids.contrato, tenant_id: ids.inq, owner_plan: "essential", faixa: "media_estadia",
        prazo_total_dias: 60, aluguel_mensal: 2800, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 672,
        qtd_ocupantes: 1, garantia: "caucao", status: "ativo", periodo: `[${dia(10)},${dia(70)})`,
        assinado_proprietario_em: null, assinado_inquilino_em: null,
      });
    if (error) throw error;
    // T2: bloqueio manual do dono, dias 31 a 59.
    const b = await adm().from("property_blocks").insert({ property_id: ids.minimo, inicio: dia(31), fim: dia(59) });
    if (b.error) throw b.error;
  });

  test.afterAll(async () => {
    if (!NO_LABORATORIO) return;
    if (ids.lead) await adm().from("contratos").delete().eq("lead_id", ids.lead);
    if (ids.minimo) await adm().from("property_blocks").delete().eq("property_id", ids.minimo);
    await apagarContas([ids.dono, ids.inq]);
  });

  test("T1: contrato à espera de assinaturas a partir do dia 10 — fora da busca e ocupado no calendário", async ({ page }) => {
    expect(await naBusca(page, ids.contrato!, dia(1)), "entrada no dia 1: a estadia mínima cruza o contrato").toBe(false);
    expect(await naBusca(page, ids.contrato!, dia(80)), "controlo: entrada depois do contrato").toBe(true);

    // Asserção alterada (E1454 fatia 4, 12/12): sem sessão, os dias do calendário ficam atrás do login (a isca); a pessoa
    // entra antes de ler o calendário. O que se confere (ocupado no calendário = fora da busca) não muda.
    await entrarNaPagina(page, inq.email, senha);
    await page.goto(`/imoveis/${ids.contrato}`, { waitUntil: "domcontentloaded" });
    const dia10 = page.locator(`[data-dia="${dia(10)}"]`).first();
    await dia10.scrollIntoViewIfNeeded({ timeout: 30_000 });
    await expect(dia10).toHaveAttribute("data-estado-dia", "indisponivel");
    await expect(dia10).toHaveAttribute("data-tipo-dia", "ocupado");
    await expect(page.locator(`[data-dia="${dia(30)}"]`).first()).toHaveAttribute("data-tipo-dia", "ocupado");
    await expect(page.locator(`[data-dia="${dia(5)}"]`).first(), "controlo: antes do contrato, livre").toHaveAttribute("data-estado-dia", "disponivel");
  });

  test("T2: mínimo de 60 dias e bloqueio nos dias 31 a 59 — fora da busca", async ({ page }) => {
    expect(await naBusca(page, ids.minimo!, dia(1)), "entrada no dia 1: os 60 dias do anúncio cruzam o bloqueio").toBe(false);
    expect(await naBusca(page, ids.minimo!, dia(70)), "controlo: entrada depois do bloqueio").toBe(true);
  });
});
