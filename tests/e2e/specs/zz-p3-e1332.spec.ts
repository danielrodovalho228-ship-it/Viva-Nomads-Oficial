import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, lerSaida, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  SONDA DA PISTA 3 (ORDEM-DUET-1900, nunca mergear): a 390 px reais, a tabela de blocos da caução cabe inteira na caixa
  e a linha do cadeado ocupa a largura cheia (sem colunas estreitas). Base: a t1726.
  T1726 — E1086 @E1086 (ORDEM-DUET-420): cada proposta aceita gera o SEU contrato.
  A prova ao vivo de 21/11: a proposta ORC-2026-0018 (aceita, datas novas) abriu no Fechamento o contrato JÁ ASSINADO
  de outra estadia; "Gerar contrato" não criou contrato nem mandou o e-mail de geração.
  A mesma sequência, pela tela, com contas de teste e uma só candidatura (o morador tem uma por imóvel):
   1. 1ª estadia: o dono envia a proposta, a moradora aceita, o dono gera o contrato. As duas partes assinam (gravado
      no banco do laboratório, como na t1720).
   2. 2ª estadia, datas novas, MESMA candidatura: proposta nova, aceite. O Fechamento reaberto NÃO diz "já tem
      contrato" (o que existe é de outra estadia). O dono gera: nasce um contrato NOVO, da proposta nova, com as datas
      e o prazo dela; o contrato assinado da 1ª estadia fica como estava. Há reserva e cobrança da taxa próprias, a
      proposta nova fica "em contrato" e o e-mail "contrato pronto" sai de novo.
   3. O Fechamento reaberto depois mostra o contrato da 2ª estadia (a 390 e a 1280 px).
   4. O caso de PRODUÇÃO, tal e qual (ORDEM-DUET-426): candidatura com um contrato LEGADO, assinado, SEM proposta
      gravada (criado antes de os contratos guardarem a proposta), com a reserva e a cobrança dele. Proposta nova
      aceita: o Fechamento não diz "já tem contrato"; o dono gera e nasce o contrato da proposta. O contrato legado
      continua SEM proposta e assinado, e a reserva e a cobrança dele ficam como estavam.
  Laboratório; não é prova ao vivo no site.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.p3e1332.${sufixo}@lab.vivanomads.test`, nome: "Dalva Estadia Sobrenome", role: "owner" as const };
const inq = { email: `inq.p3e1332.${sufixo}@lab.vivanomads.test`, nome: "Ines Estadia Sobrenome", role: "tenant" as const };
const ids: { dono?: string; inq?: string; imovel?: string; lead?: string; p1?: string; p2?: string; c1?: string; c2?: string; imovelLegado?: string; leadLegado?: string; cLegado?: string } = {};

const emDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
// 1ª estadia: 45 dias. 2ª estadia: 40 dias, depois da primeira (sem sobreposição no imóvel).
const E1 = { entrada: emDias(30), saida: emDias(75), dias: 45 };
const E2 = { entrada: emDias(100), saida: emDias(140), dias: 40 };
// Caso 4 (outro imóvel do mesmo dono): o contrato legado é de uma estadia mais adiante; a proposta nova, de 40 dias.
const E3 = { entrada: emDias(30), saida: emDias(70), dias: 40 };
const LEGADO = { inicio: emDias(200), fim: emDias(260), doc: `doc-legado-${sufixo}`, cobranca: `pay-legado-${sufixo}` };

type Contrato = { id: string; proposta_id: string | null; prazo_total_dias: number; periodo: string; assinado_proprietario_em: string | null; assinado_inquilino_em: string | null };
const contratos = async (lead = ids.lead!): Promise<Contrato[]> =>
  (((await adm().from("contratos").select("id, proposta_id, prazo_total_dias, periodo, assinado_proprietario_em, assinado_inquilino_em").eq("lead_id", lead).order("created_at")).data ?? []) as Contrato[]);
const reservas = async (lead = ids.lead!) =>
  (((await adm().from("cobrancas_fechamento").select("tipo, externo_id").eq("lead_id", lead)).data ?? []) as { tipo: string; externo_id: string | null }[]);
const statusDa = async (proposta: string) => (await adm().from("propostas").select("status").eq("id", proposta).single()).data?.status as string;
/** E-mails "contrato pronto" deste imóvel no que o laboratório "teria enviado" (morador e dono recebem um cada, a cada geração). */
const emailsContratoPronto = async () =>
  (await lerSaida()).filter((m) => m.servico === "email" && String(m.assunto ?? "").includes("contrato está pronto para assinar") && JSON.stringify(m).includes(sufixo)).length;

/** O dono monta e envia a proposta pela tela; a moradora aceita. Devolve o id da proposta. */
async function proporEAceitar(browser: Browser, estadia: { entrada: string; saida: string; dias: number }, lead = ids.lead!): Promise<string> {
  const pd = await entrar(browser, dono.email, senha);
  await pd.setViewportSize({ width: 1280, height: 900 });
  await pd.goto(`/dashboard/orcamentos/nova?interessado=${lead}`, { waitUntil: "domcontentloaded" });
  await expect(pd.getByTestId("montagem-proposta")).toBeVisible({ timeout: 30_000 });
  await pd.getByTestId("proposta-data").fill(estadia.entrada);
  await pd.getByTestId("proposta-saida").fill(estadia.saida);
  await expect(pd.getByTestId("proposta-dias")).toContainText(`${estadia.dias} dias`);
  await pd.getByTestId("proposta-validade").selectOption("7");
  await pd.getByTestId("enviar-proposta").click();
  await pd.waitForURL(/\/dashboard\/propostas\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  const proposta = pd.url().split("/").pop()!;
  await pd.context().close();

  const pi = await entrar(browser, inq.email, senha);
  await pi.goto(`/dashboard/propostas/${proposta}`, { waitUntil: "domcontentloaded" });
  await pi.getByTestId("proposta-aceitar").click({ timeout: 30_000 });
  await expect.poll(() => statusDa(proposta), { timeout: 30_000 }).toBe("aceita");
  await pi.context().close();
  return proposta;
}

async function noFechamento(browser: Browser, largura: 390 | 1280 = 1280, lead = ids.lead!): Promise<Page> {
  const page = await entrar(browser, dono.email, senha);
  await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  await page.goto(`/dashboard/fechamento?c=${lead}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Candidatura e verificação" })).toBeVisible({ timeout: 30_000 });
  return page;
}

/** O dono atravessa o Fechamento e clica "Gerar contrato" (os mesmos passos da t863). */
async function gerarContratoPelaTela(page: Page) {
  const continuar = page.getByRole("button", { name: /continuar/i });
  // Com a identidade já confirmada o passo abre liberado; senão, o clique "Verificar identidade".
  const verificar = page.getByRole("button", { name: /verificar identidade/i });
  if (await verificar.isVisible().catch(() => false)) await verificar.click();
  await expect(continuar).toBeEnabled({ timeout: 20_000 });
  await continuar.click();
  await page.getByRole("radio").and(page.locator(":not([disabled])")).first().click();
  await page.getByTestId("ciente-protecao").check({ timeout: 15_000 });
  await continuar.click();
  await expect(page.getByRole("heading", { name: /serviços adicionais/i })).toBeVisible({ timeout: 15_000 });
  await continuar.click();
  await page.getByRole("button", { name: /Seguir sem seguro patrimonial/ }).click();
  await continuar.click();
  await expect(page.getByTestId("marca-minuta")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("fechamento-gerar-contrato").click();
  await expect(page.getByTestId("fechamento-abrir-contrato")).toBeVisible({ timeout: 30_000 });
}

async function docsDoMorador(lead: string) {
  for (const tipo of ["identidade", "vinculo"]) {
    const u = () => crypto.randomUUID();
    const { error } = await adm().from("documentos_inquilino").insert({ lead_id: lead, tenant_id: ids.inq, tipo, caminho: `${u()}/${u()}/${u()}.pdf`, hash_sha256: "a".repeat(64) });
    if (error) throw error;
  }
}

// O preparo é do arquivo (não de um bloco): os dois blocos correm mesmo que o outro falhe.
test.beforeAll(async () => {
  if (!NO_LABORATORIO) return;
  ids.dono = await criarConta(dono, senha);
  ids.inq = await criarConta(inq, senha);
  // Contas de teste: contrato e cobrança saem no modo TESTE (nada vai à assinatura digital nem ao banco de cobrança).
  await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq]);
  ids.imovel = await criarImovelPronto(ids.dono, `[TESTE QA] Duas estadias ${sufixo}`, { ativo: true, preco: 2800 });
  ids.imovelLegado = await criarImovelPronto(ids.dono, `[TESTE QA] Contrato legado ${sufixo}`, { ativo: true, preco: 2800 });
  const { error: e1 } = await adm().from("properties").update({ min_period_days: 30, max_period_days: 180 }).in("id", [ids.imovel, ids.imovelLegado]);
  if (e1) throw e1;
  const { data, error } = await adm()
    .from("leads")
    .insert({ owner_id: ids.dono, tenant_id: ids.inq, property_id: ids.imovel, status: "new", inicio_desejado: E1.entrada, fim_desejado: E1.saida })
    .select("id")
    .single();
  if (error) throw error;
  ids.lead = data.id as string;
  await docsDoMorador(ids.lead);

  // Caso 4: a candidatura aceita com o contrato LEGADO (sem proposta), assinado, e a reserva e a cobrança dele.
  ids.leadLegado = await criarLead(ids.dono, ids.inq, ids.imovelLegado, true);
  await adm().from("leads").update({ accepted_commission_rate: 0.12, accepted_plan: "essential" }).eq("id", ids.leadLegado);
  await docsDoMorador(ids.leadLegado);
  const { data: c, error: e3 } = await adm()
    .from("contratos")
    .insert({ lead_id: ids.leadLegado, property_id: ids.imovelLegado, tenant_id: ids.inq, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 2800, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 672, qtd_ocupantes: 1, garantia: "caucao", status: "ativo", periodo: `[${LEGADO.inicio},${LEGADO.fim}]`, created_at: "2026-11-07T15:00:00Z", assinado_proprietario_em: "2026-11-07T16:00:00Z", assinado_inquilino_em: "2026-11-07T16:05:00Z" })
    .select("id")
    .single();
  if (e3) throw e3;
  ids.cLegado = c.id as string;
  const { error: e4 } = await adm().from("cobrancas_fechamento").insert([
    { lead_id: ids.leadLegado, tipo: "contrato", externo_id: LEGADO.doc },
    { lead_id: ids.leadLegado, tipo: "comissao", externo_id: LEGADO.cobranca },
  ]);
  if (e4) throw e4;
});

test.afterAll(async () => {
  const leads = [ids.lead, ids.leadLegado].filter(Boolean) as string[];
  if (leads.length) {
    await adm().from("cobrancas_fechamento").delete().in("lead_id", leads);
    await adm().from("contratos").delete().in("lead_id", leads);
    await adm().from("propostas").delete().in("lead_id", leads);
  }
  const imoveis = [ids.imovel, ids.imovelLegado].filter(Boolean) as string[];
  if (imoveis.length) await adm().from("messages").delete().in("property_id", imoveis);
  await apagarContas([ids.dono, ids.inq]);
});

test.describe("P3 — E1332/E1334 a 390 px", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.setTimeout(300_000);

  test("garantia caução a 390x844: tabela dentro da caixa e cadeado em largura cheia", async ({ browser }) => {
    ids.p1 = await proporEAceitar(browser, E1);
    const page = await noFechamento(browser, 390);
    const continuar = page.getByRole("button", { name: /continuar/i });
    const verificar = page.getByRole("button", { name: /verificar identidade/i });
    if (await verificar.isVisible().catch(() => false)) await verificar.click();
    await expect(continuar).toBeEnabled({ timeout: 20_000 });
    await continuar.click();
    const caucao = page.getByRole("radio", { name: /cau[cç][aã]o/i }).first();
    if (await caucao.count()) await caucao.click(); else await page.getByRole("radio").first().click();
    const tabela = page.locator("table").filter({ hasText: "Desembolso" }).first();
    await expect(tabela).toBeVisible({ timeout: 15_000 });
    await tabela.scrollIntoViewIfNeeded();
    const m = await page.evaluate(() => {
      const t = [...document.querySelectorAll("table")].find((x) => x.textContent?.includes("Desembolso"))!;
      const caixa = t.closest(".rounded-xl") as HTMLElement;
      const envoltorio = t.parentElement as HTMLElement;
      const rt = t.getBoundingClientRect(), rc = caixa.getBoundingClientRect();
      const ths = [...t.querySelectorAll("th")].map((th) => { const r = th.getBoundingClientRect(); return { txt: th.textContent?.trim(), dir: Math.round(r.right) }; });
      const tds = [...t.querySelectorAll("td")].map((td) => ({ txt: td.textContent?.trim().slice(0, 30), larg: td.scrollWidth - td.clientWidth }));
      const marca = [...document.querySelectorAll("p, div")].filter((p) => p.querySelector(":scope > svg") && p.textContent?.includes("A plataforma registra e documenta")).pop()!;
      const rp = marca.getBoundingClientRect();
      const rg = document.createRange();
      const lefts: number[] = []; let minL = 1e9, maxR = 0;
      for (const n of [...marca.childNodes]) {
        if ((n as Element).tagName?.toLowerCase() === "svg") continue;
        rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) { if (r.width < 1) continue; lefts.push(Math.round(r.left)); minL = Math.min(minL, r.left); maxR = Math.max(maxR, r.right); }
      }
      return {
        vw: window.innerWidth, scrollXpagina: document.scrollingElement!.scrollWidth - window.innerWidth,
        tabela: { esq: Math.round(rt.left), dir: Math.round(rt.right), larg: Math.round(rt.width), scroll: t.scrollWidth, envCliente: envoltorio.clientWidth, envScroll: envoltorio.scrollWidth },
        caixa: { esq: Math.round(rc.left), dir: Math.round(rc.right) }, ths, tdsTransbordam: tds.filter((d) => d.larg > 0),
        cadeado: { larg: Math.round(rp.width), filhos: marca.children.length, nos: marca.childNodes.length, esquerdasDistintas: [...new Set(lefts)].sort((a, b) => a - b), larguraTexto: Math.round(maxR - minL), display: getComputedStyle(marca).display },
      };
    });
    console.log("P3-E1332 " + JSON.stringify(m));
    await page.screenshot({ path: "tests/laboratorio/saida/p3-e1332-390.png", fullPage: false });
    expect(m.vw).toBe(390);
    expect(m.tabela.envScroll, "a tabela não rola dentro do envoltório").toBeLessThanOrEqual(m.tabela.envCliente);
    expect(m.tabela.dir, "a tabela acaba dentro da caixa").toBeLessThanOrEqual(m.caixa.dir);
    expect(m.tabela.esq).toBeGreaterThanOrEqual(m.caixa.esq);
    for (const th of m.ths) expect(th.dir, `cabeçalho ${th.txt} dentro da caixa`).toBeLessThanOrEqual(m.caixa.dir);
    expect(m.tdsTransbordam, "nenhuma célula transborda").toEqual([]);
    expect(m.scrollXpagina).toBeLessThanOrEqual(0);
    expect(["flex", "inline-flex", "grid", "inline-grid"], "o cadeado não é flex nem grelha").not.toContain(m.cadeado.display);
    expect(m.cadeado.larg, "a linha do cadeado tem a largura útil da caixa (a da tabela)").toBeGreaterThanOrEqual(m.tabela.envCliente - 4);
    expect(m.cadeado.larguraTexto, "o texto ocupa a largura da linha (menos o ícone)").toBeGreaterThanOrEqual(m.cadeado.larg - 40);
    await page.context().close();
  });
});
