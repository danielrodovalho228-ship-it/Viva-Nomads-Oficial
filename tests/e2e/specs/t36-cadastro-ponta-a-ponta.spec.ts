import { test, expect } from "@playwright/test";
import { preencherPeriodoDaProposta } from "../fixtures/periodo-proposta";
import { authFile } from "../fixtures/auth";
import { FAIXAS_COMISSAO_PADRAO } from "../../../src/lib/cobranca/regra";
import {
  NO_LABORATORIO,
  adm,
  apagarContas,
  criarConta,
  cpfAleatorio,
  criarImovelPronto,
  definirPlano,
  entrar,
  fotosReais,
  novaSenha,
  novoSufixo,
  pdf,
  publicarPeloEditor,
  statusDoImovel,
  aprovarPelaCentral,
} from "../fixtures/laboratorio";
import { comCodigoDoEmail } from "../fixtures/confirmacao-dinheiro";

/**
 * T36 — CADASTRO COMPLETO DE PONTA A PONTA (laboratório). Contas NOVAS.
 * Dono pessoa física (plano Essencial) e inquilina, sem tocar nas personas:
 *  1. CPF do dono pela tela Conta → Documento (válido, mascarado).
 *  2. Imóvel (8 fotos geradas aqui) com o documento do imóvel NA FILA: o editor diz que está em análise e já deixa
 *     enviar à revisão (Central, fatia 1c).
 *  3. Admin: pré-conferência "Parece OK" → checklist → Aprovar.
 *  4. Dono publica pelo editor.
 *  5. Inquilina se candidata; o dono vê só o primeiro nome (identidade oculta).
 *  6. Dono aceita: nome completo aparece (E427) (prompt 6: antes do aceite, "Candidato(a)"), taxa da faixa do proprietário (1–2 imóveis: 12%) congelada
 *     no aceite — continua 8% depois de o dono subir para o Profissional.
 *  7. Inquilina envia os documentos (identidade e vínculo) depois do aceite.
 *  8. Fechamento: documentos completos, sem aviso pendente; contrato com contas reais e sem assinatura digital
 *     ligada: 503 "inativa" antes de reservar, e repetir não prende nada (prompt 24).
 * Limite desta versão: o contrato é gerado pela rota /api/contrato (a mesma que
 * a tela chama); o passo a passo visual do Fechamento tem seus próprios testes.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const CPF_NUM = cpfAleatorio(); // válido e único: o T31 e o T33 usam outros números
const CPF_DONO = `${CPF_NUM.slice(0, 3)}.${CPF_NUM.slice(3, 6)}.${CPF_NUM.slice(6, 9)}-${CPF_NUM.slice(9)}`;
const CPF_MASCARADO = `***.${CPF_NUM.slice(3, 6)}.${CPF_NUM.slice(6, 9)}-**`;
const dono = { email: `dono.ponta.${sufixo}@lab.vivanomads.test`, nome: "Pedro Ponta a Ponta", role: "owner" as const };
const inquilina = { email: `inq.ponta.${sufixo}@lab.vivanomads.test`, nome: "Iara Sobrenomeoculto", role: "tenant" as const };
const titulo = `Studio ponta a ponta ${sufixo}`;
const ids: { dono?: string; inquilina?: string; imovel?: string; lead?: string } = {};

test.describe("T36 — Cadastro completo, do CPF ao fechamento", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha, false);
    ids.inquilina = await criarConta(inquilina, senha, true);
    await definirPlano(ids.dono, "essential");
    ids.imovel = await criarImovelPronto(ids.dono, titulo, { documentoPendente: dono.nome });
  });

  test.afterAll(async () => {
    const { data } = await adm().from("documentos_inquilino").select("caminho").eq("lead_id", ids.lead ?? "");
    if (data?.length) await adm().storage.from("inquilino-docs").remove(data.map((d) => d.caminho as string));
    if (ids.lead) await adm().from("cobrancas_fechamento").delete().eq("lead_id", ids.lead);
    await apagarContas([ids.dono, ids.inquilina]);
  });

  test("1 a 4: CPF, documento do imóvel em análise, aprovação do admin e publicação", async ({ browser }) => {
    test.setTimeout(180_000);

    // 1) CPF do dono pela tela (mascarado depois de salvo).
    const donoPage = await entrar(browser, dono.email, senha);
    await donoPage.goto("/dashboard/conta#documento", { waitUntil: "networkidle" });
    const secao = donoPage.locator("#documento");
    await secao.getByLabel("CPF").fill(CPF_DONO);
    // Segurança F2b: o documento pede o código da confirmação extra.
    await comCodigoDoEmail(secao, "documento", dono.email, () => secao.getByRole("button", { name: "Salvar documento" }).click());
    await expect(donoPage.getByTestId("documento-cadastrado")).toBeVisible({ timeout: 15_000 });
    await expect(donoPage.getByTestId("documento-cadastrado").getByLabel("CPF")).toHaveValue(CPF_MASCARADO);

    // 2) Documento do imóvel em análise. Central, fatia 1c (ASSERÇÃO ALTERADA): antes o editor não deixava publicar; agora
    // o anúncio novo pode ir à revisão com o documento em análise (a Central só o põe no ar com o documento aprovado).
    await donoPage.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "networkidle" });
    await expect(donoPage.getByTestId("documento-em-analise")).toContainText("em análise pela equipe — pode enviar", { timeout: 15_000 });
    // O Publicar só liga depois do aceite do termo de IA (o passo 4 trata disso); o documento já não está no que falta.
    await expect(donoPage.locator("main")).not.toContainText(/Falta para publicar:[^\n]*Documento do imóvel/);
    expect(await statusDoImovel(ids.imovel!)).toBe("draft");
    await donoPage.screenshot({ path: "tests/laboratorio/saida/t36-1-documento-em-analise.png", fullPage: true });

    // 3) Admin: pré-conferência, checklist, aprovar.
    const ctxAdmin = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const admin = await ctxAdmin.newPage();
    await admin.goto("/admin/documentos", { waitUntil: "networkidle" });
    const card = admin.locator(`[data-testid="doc-card"][data-imovel="${titulo}"]`);
    await expect(card.getByTestId("pre-conferencia-veredito")).toHaveText("Parece OK", { timeout: 15_000 });
    const caixas = card.getByRole("checkbox");
    for (let i = 0; i < (await caixas.count()); i++) await caixas.nth(i).check();
    await card.getByRole("button", { name: /Aprovar/ }).click();
    await expect.poll(async () => (await adm().from("qualification_checklists").select("document_status").eq("property_id", ids.imovel!).single()).data?.document_status, { timeout: 20_000 }).toBe("approved");
    await ctxAdmin.close();

    // 4) Dono publica (documento aprovado + CPF).
    await publicarPeloEditor(donoPage, ids.imovel!);
    // Central, fatia 1b: o Publicar do anúncio novo envia-o para a revisão; vai ao ar com a aprovação da Central.
    await expect(donoPage.getByTestId("prontidao")).toHaveText("Enviado para revisão", { timeout: 20_000 });
    await aprovarPelaCentral(ids.imovel!);
    expect(await statusDoImovel(ids.imovel!)).toBe("active");
    await fotosReais(ids.imovel!, ids.dono!); // a página pública carrega as imagens geradas
    await donoPage.screenshot({ path: "tests/laboratorio/saida/t36-2-publicado.png", fullPage: true });
    await donoPage.context().close();
  });

  test("5 e 6: candidatura (identidade oculta), aceite e taxa da faixa congelada", async ({ browser }) => {
    test.setTimeout(150_000);

    // 5) Inquilina se candidata pela página pública do imóvel.
    const inq = await entrar(browser, inquilina.email, senha);
    await inq.goto(`/imoveis/${ids.imovel}`, { waitUntil: "networkidle" });
    // No celular o botão aparece no cartão E na barra fixa (t75): as duas fazem a mesma candidatura.
    await inq.getByRole("button", { name: "Pedir para morar", exact: true }).locator("visible=true").first().click();
    // Passo de confirmação (resumo) antes de enviar (610a1d5).
    const passo = inq.getByTestId("solicitacao-passo");
    await expect(passo).toBeVisible();
    // E520: o passo 1 exige um período certo (entrada e saída dentro da disponibilidade e do prazo).
    await preencherPeriodoDaProposta(passo);
    await passo.getByRole("button", { name: "Continuar" }).click();
    await passo.getByRole("button", { name: "Continuar" }).click();
    await passo.getByRole("button", { name: "Enviar candidatura" }).click();
    // A confirmação aparece no cartão E no chip da barra fixa (celular): basta uma visível.
    await expect(inq.getByText("Candidatura enviada").first()).toBeVisible({ timeout: 20_000 });
    await inq.screenshot({ path: "tests/laboratorio/saida/t36-3-candidatura-enviada.png", fullPage: true });
    await inq.context().close();
    const { data: lead } = await adm().from("leads").select("id, status").eq("property_id", ids.imovel!).eq("tenant_id", ids.inquilina!).single();
    ids.lead = lead!.id as string;
    expect(lead!.status).toBe("new");

    // O dono vê só o primeiro nome (e nenhum contato) enquanto não aceita.
    const donoPage = await entrar(browser, dono.email, senha);
    await donoPage.goto("/dashboard/leads", { waitUntil: "networkidle" });
    const antes = await donoPage.locator("body").innerText();
    expect(antes).toContain("Candidato(a)");
    expect(antes).not.toContain("Sobrenomeoculto");
    expect(antes).not.toContain(inquilina.email);
    await donoPage.screenshot({ path: "tests/laboratorio/saida/t36-4-dono-ve-primeiro-nome.png", fullPage: true });

    // 6) Aceite: nome completo aparece (E427; antes do aceite, "Candidato(a)"); a taxa da faixa do proprietário (regra única de regra.ts, sem assinatura) fica congelada.
    await donoPage.getByRole("button", { name: /Aprovar e responder/i }).first().click();
    await expect.poll(async () => (await adm().from("leads").select("status").eq("id", ids.lead!).single()).data?.status, { timeout: 20_000 }).toBe("accepted");
    await expect(donoPage.getByTestId("aceite-erro")).toHaveCount(0);
    const taxaFaixa = FAIXAS_COMISSAO_PADRAO[0].taxa; // dono com 1 imóvel ativo
    const aceito = (await adm().from("leads").select("accepted_commission_rate, accepted_plan").eq("id", ids.lead!).single()).data!;
    expect(Number(aceito.accepted_commission_rate)).toBe(taxaFaixa);
    await donoPage.reload({ waitUntil: "networkidle" });
    expect(await donoPage.locator("body").innerText()).toContain("Iara Sobrenomeoculto");
    expect(await donoPage.content()).not.toContain(inquilina.email);

    // Subir de plano depois do aceite NÃO muda a comissão deste contrato.
    await definirPlano(ids.dono!, "pro");
    const depois = (await adm().from("leads").select("accepted_commission_rate, accepted_plan").eq("id", ids.lead!).single()).data!;
    expect(Number(depois.accepted_commission_rate)).toBe(taxaFaixa);
    await donoPage.context().close();
  });

  test("7 e 8: documentos do inquilino, fechamento e contrato gerado uma vez", async ({ browser }) => {
    test.setTimeout(150_000);

    // 7) Inquilina envia identidade (pela tela) e vínculo (pela rota).
    const inq = await entrar(browser, inquilina.email, senha);
    await inq.goto("/dashboard/candidaturas", { waitUntil: "networkidle" });
    const bloco = inq.getByTestId("docs-inquilino");
    await bloco.getByLabel("Enviar documento de identidade").setInputFiles({ name: "rg.pdf", mimeType: "application/pdf", buffer: pdf() });
    await expect(inq.getByTestId("doc-inquilino-identidade")).toContainText("enviado", { timeout: 20_000 });
    const res = await inq.request.post("/api/upload/inquilino-doc", {
      multipart: { leadId: ids.lead!, tipo: "vinculo", file: { name: "vinculo.pdf", mimeType: "application/pdf", buffer: pdf() } },
    });
    expect(res.status()).toBe(200);
    await inq.screenshot({ path: "tests/laboratorio/saida/t36-5-inquilino-documentos.png", fullPage: true });
    await inq.context().close();

    // 8) Fechamento do dono: documentos completos, nenhum aviso pendente.
    const donoPage = await entrar(browser, dono.email, senha);
    await donoPage.goto(`/dashboard/fechamento?c=${ids.lead}`, { waitUntil: "networkidle" });
    await expect(donoPage.getByTestId("docs-inquilino-completos")).toBeVisible({ timeout: 15_000 });
    await expect(donoPage.getByTestId("documento-pendente")).toHaveCount(0);
    await donoPage.screenshot({ path: "tests/laboratorio/saida/t36-6-fechamento.png", fullPage: true });

    // Contrato com contas REAIS e sem assinatura digital ligada (laboratório): prompt 24 — 503 "inativa" ANTES de
    // reservar, e repetir dá a mesma resposta (nada fica preso; o botão continua disponível para depois).
    const corpo = { leadId: ids.lead, termMonths: 2, guarantee: "Caução", costSplit: {} };
    const primeira = await donoPage.request.post("/api/contrato", { data: corpo });
    expect(primeira.status()).toBe(503);
    expect((await primeira.json()).modo).toBe("inativa");
    const segunda = await donoPage.request.post("/api/contrato", { data: corpo });
    expect(segunda.status()).toBe(503);
    const { data: reservas } = await adm().from("cobrancas_fechamento").select("tipo").eq("lead_id", ids.lead!);
    expect((reservas ?? []).filter((r) => r.tipo === "contrato")).toHaveLength(0);
    await donoPage.context().close();
  });
});
