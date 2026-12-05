import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPortaoDaIdentidade } from "../fixtures/fechamento-identidade";

/*
  T2271 — E1322 (PR 4366, ORDEM-DUET-1893): a forma da caução, EXECUTADA no laboratório.
  (a) F5 — um fechamento com o pedido FORJADO para 'preauth_cartao' (um separador antigo, ou alguém a mexer no pedido)
      grava 'avista' em todos os blocos. O pedido da ação do servidor é reescrito no caminho; a trava exige que a forja
      tenha mesmo acontecido (sem forja, a prova não vale). Trava de texto não apanha um nome de campo montado aos
      bocados: esta apanha qualquer servidor que volte a deixar o cliente decidir a forma.
  (b)/(c) R1 — a renovação (aditivo assinado, função aplicar_aditivo na ÚLTIMA migração aplicada ao laboratório) copia a
      forma dos blocos existentes: um contrato antigo com 'preauth_cartao' continua 'preauth_cartao' no bloco novo; um
      contrato 'avista' continua 'avista'. Uma migração nova que fixasse a forma na renovação cai aqui.
  Laboratório; não é prova ao vivo no site.
*/
const emDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2271.${sufixo}@lab.vivanomads.test`, nome: "Dora Forma Sobrenome", role: "owner" as const };
const inq = { email: `inq.t2271.${sufixo}@lab.vivanomads.test`, nome: "Iris Forma Sobrenome", role: "tenant" as const };
const ids: { dono?: string; inq?: string; imovel?: string; lead?: string; contratosR1: string[] } = { contratosR1: [] };
const continuar = (page: Page) => page.getByRole("button", { name: /continuar/i });

async function noFechamento(browser: Browser): Promise<Page> {
  const page = await entrar(browser, dono.email, senha);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/dashboard/fechamento?c=${ids.lead}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Candidatura e verificação" })).toBeVisible({ timeout: 30_000 });
  return page;
}

/** Um contrato com dois blocos na forma dada e um aditivo aceito que acrescenta o bloco 3; devolve a forma do bloco 3. */
async function renovar(forma: "avista" | "preauth_cartao"): Promise<string | null> {
  // Um imóvel próprio por renovação: o período do contrato não pode sobrepor outro no mesmo imóvel (exclusão em contratos).
  const imovel = await criarImovelPronto(ids.dono!, `[TESTE QA] Studio renovação ${forma} ${sufixo}`, { ativo: true, preco: 2800 });
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({ property_id: imovel, tenant_id: ids.inq, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 120, aluguel_mensal: 2800, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 672, qtd_ocupantes: 1 })
    .select("id")
    .single();
  if (error) throw error;
  ids.contratosR1.push(c.id as string);
  // Bloco além do 1.º só entra em vigor com os dois aceites (gatilho da 0063): o contrato antigo já os tem.
  const blocos = [1, 2].map((n) => ({ contrato_id: c.id, numero_bloco: n, inicio: emDias(10 + (n - 1) * 60), fim: emDias(10 + n * 60 - 1), meses: 2, valor: 5600, caucao: 2800, caucao_forma: forma, status: n === 1 ? "ativo" : "agendado", aceite_proprietario_em: new Date().toISOString(), aceite_inquilino_em: new Date().toISOString() }));
  const { error: eb } = await adm().from("contrato_blocos").insert(blocos);
  if (eb) throw eb;
  const { data: ad, error: ea } = await adm()
    .from("contrato_aditivos")
    .insert({ contrato_id: c.id, numero: 1, proposto_por: ids.dono, papel_proponente: "proprietario", mudancas: {}, resumo: "T2271 renovação", status: "aceito", expira_em: new Date(Date.now() + 86_400_000).toISOString() })
    .select("id")
    .single();
  if (ea) throw ea;
  const novo = { numero_bloco: 3, inicio: emDias(130), fim: emDias(189), meses: 2, valor: 5600, caucao: 2800, status: "agendado" };
  const { data: aplicou, error: er } = await adm().rpc("aplicar_aditivo", { p_aditivo: ad.id, p_refazer: [], p_novos: [novo], p_prazo_dias: 180, p_qtd: null, p_valor: null });
  if (er) throw er;
  expect(aplicou, `o aditivo (${forma}) foi aplicado`).toBe(true);
  const { data: b3 } = await adm().from("contrato_blocos").select("caucao_forma").eq("contrato_id", c.id).eq("numero_bloco", 3).single();
  return (b3?.caucao_forma as string) ?? null;
}

test.describe("T2271 — E1322: a forma da caução, executada @E1322", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(240_000);

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    // Contas de teste: a verificação é a simulada e o contrato sai no modo TESTE.
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq]);
    ids.imovel = await criarImovelPronto(ids.dono, `[TESTE QA] Studio forma ${sufixo}`, { ativo: true, preco: 2800 });
    const { error: e1 } = await adm()
      .from("properties")
      .update({ condo_fee: 0, utilities_mode: "fixed", utilities_estimate: 250, prep_fee: 300, checkout_cleaning_enabled: false, checkout_cleaning_fee: 0, limpeza_estadia: null, min_period_days: 30, max_period_days: 180 })
      .eq("id", ids.imovel);
    if (e1) throw e1;
    const { data, error } = await adm()
      .from("leads")
      .insert({ owner_id: ids.dono, tenant_id: ids.inq, property_id: ids.imovel, status: "accepted", inicio_desejado: emDias(30), fim_desejado: emDias(150) })
      .select("id")
      .single();
    if (error) throw error;
    ids.lead = data.id as string;
    for (const tipo of ["identidade", "vinculo"]) {
      const u = () => crypto.randomUUID();
      const { error: e2 } = await adm().from("documentos_inquilino").insert({ lead_id: ids.lead, tenant_id: ids.inq, tipo, caminho: `${u()}/${u()}/${u()}.pdf`, hash_sha256: "a".repeat(64) });
      if (e2) throw e2;
    }
  });

  test.afterAll(async () => {
    if (ids.lead) {
      await adm().from("cobrancas_fechamento").delete().eq("lead_id", ids.lead);
      await adm().from("contratos").delete().eq("lead_id", ids.lead);
    }
    if (ids.contratosR1.length) await adm().from("contratos").delete().in("id", ids.contratosR1);
    if (ids.imovel) await adm().from("messages").delete().eq("property_id", ids.imovel);
    await adm().from("tenant_verifications").delete().in("tenant_id", [ids.dono, ids.inq].filter(Boolean) as string[]);
    await apagarContas([ids.dono, ids.inq]);
  });

  test("(a) F5: o fechamento com o pedido forjado para preauth_cartao grava avista em todos os blocos", async ({ browser }) => {
    const pi = await entrar(browser, inq.email, senha);
    expect((await pi.request.post("/api/caf/verify")).status(), "a verificação simulada da moradora").toBe(200);
    await pi.context().close();

    const page = await noFechamento(browser);
    // A forja: toda chamada de ação do servidor que leve a forma da caução sai com 'preauth_cartao'.
    const forjados: string[] = [];
    await page.route("**/dashboard/fechamento**", async (route) => {
      const req = route.request();
      const corpo = req.postData();
      if (req.method() === "POST" && req.headers()["next-action"] && corpo && /"caucaoForma":"avista"/.test(corpo)) {
        const forjado = corpo.replace(/"caucaoForma":"avista"/g, '"caucaoForma":"preauth_cartao"');
        forjados.push(forjado);
        await route.continue({ postData: forjado });
        return;
      }
      await route.continue();
    });
    await abrirPortaoDaIdentidade(page);
    await continuar(page).click();
    await page.getByRole("radio", { name: /caução/i }).and(page.locator(":not([disabled])")).first().click();
    await page.getByTestId("ciente-protecao").check({ timeout: 15_000 });
    await continuar(page).click();
    await expect(page.getByRole("heading", { name: /serviços adicionais/i })).toBeVisible({ timeout: 15_000 });
    await continuar(page).click();
    await page.getByRole("button", { name: /Seguir sem seguro patrimonial/ }).click();
    await continuar(page).click();
    await page.getByTestId("fechamento-gerar-contrato").click();
    await expect(page.getByTestId("fechamento-abrir-contrato")).toBeVisible({ timeout: 40_000 });
    await page.context().close();

    expect(forjados.length, "a forja aconteceu: o pedido do registo saiu com preauth_cartao").toBeGreaterThan(0);
    expect(forjados.every((f) => f.includes('"caucaoForma":"preauth_cartao"'))).toBe(true);
    const { data: contrato } = await adm().from("contratos").select("id, contrato_blocos(numero_bloco, caucao, caucao_forma)").eq("lead_id", ids.lead!).single();
    const blocos = (contrato?.contrato_blocos ?? []) as { numero_bloco: number; caucao: number; caucao_forma: string }[];
    console.log("[t2271 a]", JSON.stringify({ forjados: forjados.length, blocos }));
    expect(blocos.length, "o contrato tem blocos").toBeGreaterThan(0);
    expect(blocos.some((b) => Number(b.caucao) > 0), "com caução (a forma importa)").toBe(true);
    expect(blocos.map((b) => b.caucao_forma), "o servidor ignora a forma pedida: todos à vista").toEqual(blocos.map(() => "avista"));
  });

  test("(b) R1: a renovação de um contrato antigo em preauth_cartao copia preauth_cartao para o bloco novo", async () => {
    expect(await renovar("preauth_cartao")).toBe("preauth_cartao");
  });

  test("(c) R1: a renovação de um contrato à vista copia avista para o bloco novo", async () => {
    expect(await renovar("avista")).toBe("avista");
  });
});
