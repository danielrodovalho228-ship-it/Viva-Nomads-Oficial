import { test, expect, type Browser, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { SILENCIO, emSilencio } from "../../../src/lib/notifications/silencio";

/*
  T585 — E205-B: os e-mails novos (desenho do coordenador, msg 65 de 28/10), lidos na caixa de QA (emails_teste) das
  contas de teste:
  a. boas-vindas UMA vez na primeira entrada (tela de intenção), pelo perfil, com a linha do dinheiro;
  b. aceite: DOIS e-mails — ao dono ("Proposta aceita: Inês quer morar…", "Preparar o contrato", taxa) e ao morador
     ("Você garantiu o seu próximo lar", linha do tempo com os prazos do sistema; sem taxa);
  c. recusa pelo morador → ao dono "Inês recusou a proposta" com o motivo e "Ajustar e enviar nova versão"; recusa pelo
     dono → ao morador "Dona recusou a proposta" e "Ver outros imóveis parecidos";
  d. visita: expirada (todos os horários passaram → "cancelado" com motivo "expirou", e-mail aos dois, cartão
     "Expirada"); cancelada (quem, motivo, horário; ao morador "Pedir outro horário"); véspera na hora quando a
     confirmação vem com menos de 24 h (morador: endereço exato + "Ver a visita" na plataforma, sem link externo de mapa;
     dono: primeiro nome, sem endereço).
     ORDEM-DUET-175: a véspera é aviso proativo e obedece ao silêncio do E326 (22h–7h de Brasília, `emSilencio`). O d2
     afirma o comportamento DESENHADO à hora em que corre: fora do silêncio, a véspera sai na hora; no silêncio, NÃO sai
     (nem e-mail, nem chave de envio), e o envio fica para o disparo diário. Determinístico nas três corridas do dia
     (07:17Z cai no silêncio; 15:17Z e 23:17Z, fora). Se a confirmação cair a menos de 2 min de uma virada do
     silêncio, espera a virada passar antes de confirmar.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: string[] = [];
const ENDERECO = "Rua das Palmeiras, 77";

async function conta(papel: "owner" | "tenant", nome: string): Promise<{ id: string; email: string }> {
  const email = `${papel}.${randomBytes(3).toString("hex")}.${sufixo}@lab.vivanomads.test`;
  const id = await criarConta({ email, nome, role: papel }, senha);
  ids.push(id);
  const { error } = await adm().from("profiles").update({ is_teste: true }).eq("id", id);
  if (error) throw error;
  return { id, email };
}

/** O último e-mail do evento na caixa de QA (com espera: os avisos saem depois da resposta). */
async function emailDe(usuarioId: string, evento: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const { data } = await adm().from("emails_teste").select("corpo").eq("usuario_id", usuarioId).eq("evento", evento).order("criado_em", { ascending: false }).limit(1);
    const corpo = String(data?.[0]?.corpo ?? "");
    if (corpo) return corpo;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`sem e-mail ${evento} na caixa de teste`);
}

/** E269/E270: o assunto do último e-mail do evento. */
async function assuntoDe(usuarioId: string, evento: string): Promise<string> {
  await emailDe(usuarioId, evento);
  const { data } = await adm().from("emails_teste").select("assunto").eq("usuario_id", usuarioId).eq("evento", evento).order("criado_em", { ascending: false }).limit(1);
  return String(data?.[0]?.assunto ?? "");
}

async function contar(usuarioId: string, evento: string): Promise<number> {
  const { count } = await adm().from("emails_teste").select("id", { count: "exact", head: true }).eq("usuario_id", usuarioId).eq("evento", evento);
  return count ?? 0;
}

/** ORDEM-DUET-175: se faltam menos de 2 min para o silêncio do E326 começar ou acabar, espera a virada passar. */
async function longeDaViradaDoSilencio(): Promise<void> {
  const minutoBRT = () => {
    const d = new Date(Date.now() - 3 * 3_600_000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  };
  const viradas = [SILENCIO.inicio * 60, SILENCIO.fim * 60];
  for (;;) {
    const m = minutoBRT();
    const perto = viradas.some((v) => (v - m + 1440) % 1440 < 2);
    if (!perto) return;
    await new Promise((r) => setTimeout(r, 15_000));
  }
}

const emDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

async function cenario(nome: string) {
  const dono = await conta("owner", `Dona ${nome} Sobrenome`);
  const inq = await conta("tenant", `Inês ${nome} Sobrenome`);
  const imovel = await criarImovelPronto(dono.id, `Studio E205 ${nome} ${sufixo}`, { ativo: true, preco: 3200 });
  await adm().from("properties").update({ exact_address: ENDERECO, city: "Uberlândia" }).eq("id", imovel);
  const lead = await criarLead(dono.id, inq.id, imovel);
  return { dono, inq, imovel, lead };
}

async function propostaNoBanco(c: Awaited<ReturnType<typeof cenario>>, autor: "owner" | "tenant", entrada = emDias(20)) {
  const { data: numero } = await adm().rpc("next_document_number", { p_type: "orcamento", p_year: new Date().getFullYear() });
  const { data: p, error } = await adm()
    .from("propostas")
    .insert({ numero, lead_id: c.lead, property_id: c.imovel, owner_id: c.dono.id, tenant_id: c.inq.id, status: "enviada", versao_atual: 1, validade_dias: 7, valida_ate: emDias(7) + "T23:00:00Z" })
    .select("id")
    .single();
  if (error) throw error;
  await adm().from("proposta_versoes").insert({ proposta_id: p.id, versao: 1, autor, valor_base: 3200, valor_mensal: 3200, meses: 4, data_entrada: entrada, total_mensal: 3200, total_contrato: 12800 });
  return p.id as string;
}

async function abrir(browser: Browser, email: string, caminho: string, largura = 390): Promise<Page> {
  const page = await entrar(browser, email, senha);
  await page.setViewportSize({ width: largura, height: 900 });
  await page.goto(caminho, { waitUntil: "domcontentloaded" });
  return page;
}

const ddmmaaaa = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

test.describe("T585 — E205-B: e-mails novos @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas de teste).");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("a. boas-vindas: uma vez, na primeira entrada, pelo perfil (proprietário)", async ({ browser }) => {
    const c = await conta("owner", "Olga Boasvindas Sobrenome");
    const p = await abrir(browser, c.email, "/auth/intencao");
    const tela = p.getByTestId("tela-intencao");
    await expect(tela).toBeVisible({ timeout: 20_000 });
    // Asserção alterada (E1486 peça 1, 14/12): um toque no cartão já grava e avança; não há "Continuar".
    await tela.getByTestId("intencao-anunciar").click();
    const corpo = await emailDe(c.id, "boas_vindas");
    expect(corpo).toContain("Boas-vindas: como anunciar o seu imóvel");
    expect(corpo).toContain("Como anunciar");
    expect(corpo).toMatch(/1\. Qualificação[\s\S]*2\. Cadastro[\s\S]*3\. Publicar/);
    expect(corpo).toContain("A Viva não recebe nem guarda dinheiro: o pagamento é direto entre vocês.");
    expect(corpo).toContain("Anunciar meu imóvel");
    // Responder a intenção de novo (Conta) não manda outra.
    await p.goto("/auth/intencao", { waitUntil: "domcontentloaded" });
    if (await p.getByTestId("tela-intencao").isVisible().catch(() => false)) {
      await p.getByTestId("intencao-agora-nao").click().catch(() => null);
    }
    await new Promise((r) => setTimeout(r, 4000));
    expect(await contar(c.id, "boas_vindas")).toBe(1);
    await p.context().close();
  });

  test("b. aceite pelo morador: dois e-mails (dono com a taxa e 'Preparar o contrato'; morador com a linha do tempo)", async ({ browser }) => {
    const c = await cenario("Aceite");
    const entrada = emDias(20);
    const id = await propostaNoBanco(c, "owner", entrada);
    const inq = await abrir(browser, c.inq.email, `/dashboard/propostas/${id}`);
    await inq.getByTestId("proposta-aceitar").click();
    await inq.getByTestId("proposta-confirmar-aceite").click(); // fatia 1: o aceite passa pelo resumo
    await expect.poll(async () => (await adm().from("propostas").select("status").eq("id", id).single()).data?.status, { timeout: 25_000 }).toBe("aceita");
    const aoDono = await emailDe(c.dono.id, "proposta_aceita");
    expect(aoDono).toContain("Proposta aceita: Inês quer morar no seu imóvel");
    expect(aoDono).not.toContain("Inês Aceite Sobrenome");
    expect(aoDono).toContain("Preparar o contrato");
    expect(aoDono).toContain(`/dashboard/fechamento?c=${c.lead}`);
    expect(aoDono).toMatch(/taxa de serviço/i);
    expect(aoDono).toContain("R$ 3.200");
    const aoMorador = await emailDe(c.inq.id, "proposta_aceita");
    expect(aoMorador).toContain("Você garantiu o seu próximo lar");
    expect(aoMorador).toMatch(/1\. Contrato para assinar\n2\. Caução[^\n]*: até a entrada, em /);
    expect(aoMorador).toContain(`até a entrada, em ${ddmmaaaa(entrada)}`);
    const d7 = new Date(Date.parse(`${entrada}T12:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
    expect(aoMorador).toContain(`Instruções de chegada: 7 dias antes da entrada, em ${ddmmaaaa(d7)}`);
    expect(aoMorador).toContain("Ver os próximos passos");
    expect(aoMorador).not.toMatch(/taxa de serviço|comiss/i);
    await inq.context().close();
  });

  test("c. recusa: pelo morador (ao dono, com motivo) e pelo dono (ao morador, imóveis parecidos)", async ({ browser }) => {
    const c = await cenario("Recusa");
    const id = await propostaNoBanco(c, "owner");
    const inq = await abrir(browser, c.inq.email, `/dashboard/propostas/${id}`);
    await inq.getByTestId("proposta-recusar").click();
    await inq.getByTestId("form-recusa").getByText("Datas", { exact: true }).click();
    await inq.getByTestId("confirmar-recusa").click();
    await expect(inq.getByTestId("proposta-status")).toHaveText("Recusada", { timeout: 15_000 });
    await inq.context().close();
    const aoDono = await emailDe(c.dono.id, "proposta_recusada");
    expect(aoDono).toContain("Inês recusou a proposta");
    expect(aoDono).toContain("Motivo: Datas.");
    expect(aoDono).toContain("Ajustar e enviar nova versão");
    // E269: a cópia da MORADORA que recusou (os dois lados, 1 cada).
    const copiaMoradora = await emailDe(c.inq.id, "proposta_recusada");
    expect(copiaMoradora).toContain("você recusou a proposta. Motivo: Datas.");
    expect(copiaMoradora).toContain("Ver outros imóveis parecidos");
    expect(await assuntoDe(c.inq.id, "proposta_recusada")).toBe("Você recusou a proposta · Viva Nomads");
    expect(await contar(c.inq.id, "proposta_recusada")).toBe(1);
    expect(await contar(c.dono.id, "proposta_recusada")).toBe(1);

    const c2 = await cenario("RecusaDono");
    const id2 = await propostaNoBanco(c2, "tenant");
    const dono = await abrir(browser, c2.dono.email, `/dashboard/propostas/${id2}`);
    await dono.getByTestId("proposta-recusar").click();
    await dono.getByTestId("form-recusa").getByText("Valor", { exact: true }).click();
    await dono.getByTestId("confirmar-recusa").click();
    await expect(dono.getByTestId("proposta-status")).toHaveText("Recusada", { timeout: 15_000 });
    await dono.context().close();
    const aoMorador = await emailDe(c2.inq.id, "proposta_recusada");
    expect(aoMorador).toContain("Dona recusou a proposta");
    expect(aoMorador).toContain("Ver outros imóveis parecidos");
    expect(aoMorador).toContain("/buscar?cidade=Uberl%C3%A2ndia");
    // E269: e a cópia do dono que recusou.
    const copiaDono = await emailDe(c2.dono.id, "proposta_recusada");
    expect(copiaDono).toContain("você recusou a proposta. Motivo: Valor.");
    expect(copiaDono).toContain("Ver a proposta");
    expect(await contar(c2.inq.id, "proposta_recusada")).toBe(1);
  });

  test("d1. visita expirada: abrir as visitas aplica a regra — cancelado/expirou, e-mail aos dois, cartão Expirada", async ({ browser }) => {
    const c = await cenario("Expira");
    const passados = [new Date(Date.now() - 2 * 86_400_000).toISOString(), new Date(Date.now() - 86_400_000).toISOString()];
    const { data: v, error } = await adm().from("visitas_video").insert({ property_id: c.imovel, owner_id: c.dono.id, tenant_id: c.inq.id, horarios: passados, modalidade: "presencial" }).select("id").single();
    if (error) throw error;
    const inq = await abrir(browser, c.inq.email, "/dashboard/visitas");
    await expect
      .poll(async () => (await adm().from("visitas_video").select("status, motivo_recusa").eq("id", v.id).single()).data, { timeout: 30_000 })
      .toEqual({ status: "cancelado", motivo_recusa: "expirou" });
    expect(await emailDe(c.inq.id, "visita_expirada")).toContain("o pedido expirou sem resposta. Peça outros horários.");
    expect(await emailDe(c.dono.id, "visita_expirada")).toContain("um pedido de visita expirou sem resposta. Responder rápido aumenta as suas chances.");
    await inq.reload({ waitUntil: "domcontentloaded" });
    const cartao = inq.locator(`#visita-${v.id}`);
    await expect(cartao.getByTestId("visita-status")).toHaveText("Expirada", { timeout: 20_000 });
    await expect(cartao.getByTestId("visita-status")).toHaveText("Expirada");
    // Rodar de novo não repete o aviso.
    await inq.reload({ waitUntil: "domcontentloaded" });
    await new Promise((r) => setTimeout(r, 3000));
    expect(await contar(c.inq.id, "visita_expirada")).toBe(1);
    await inq.context().close();
  });

  test("d2. véspera na hora (confirmada com < 24 h; no silêncio do E326 não sai) e cancelada com quem/motivo/horário", async ({ browser }) => {
    test.setTimeout(330_000);
    await longeDaViradaDoSilencio();
    const c = await cenario("Vespera");
    const daqui3h = new Date(Date.now() + 3 * 3600_000);
    daqui3h.setUTCMinutes(0, 0, 0);
    const { data: v, error } = await adm().from("visitas_video").insert({ property_id: c.imovel, owner_id: c.dono.id, tenant_id: c.inq.id, horarios: [daqui3h.toISOString()], modalidade: "presencial" }).select("id").single();
    if (error) throw error;
    const dono = await abrir(browser, c.dono.email, "/dashboard/visitas?de=dono", 1280);
    const cartao = dono.locator(`#visita-${v.id}`);
    const silencioAntes = emSilencio(new Date());
    await cartao.getByTestId("visita-confirmar").first().click();
    await expect.poll(async () => (await adm().from("visitas_video").select("status").eq("id", v.id).single()).data?.status, { timeout: 25_000 }).toBe("confirmado");
    expect(emSilencio(new Date()), "a confirmação não atravessou a virada do silêncio").toBe(silencioAntes);
    if (silencioAntes) {
      // E326: no silêncio a véspera NÃO sai na hora, para nenhum dos dois, e a chave de envio não é gravada (o disparo
      // diário ainda a apanha). Espera o mesmo tempo que um envio leva a chegar e confere que nada chegou.
      await new Promise((r) => setTimeout(r, 8_000));
      expect(await contar(c.inq.id, "visita_vespera"), "no silêncio do E326 a véspera não sai ao morador").toBe(0);
      expect(await contar(c.dono.id, "visita_vespera"), "no silêncio do E326 a véspera não sai ao dono").toBe(0);
      const { count } = await adm().from("automacoes_envios").select("chave", { count: "exact", head: true }).like("chave", `visita_vespera:${v.id}:%`);
      expect(count ?? 0, "no silêncio a chave de envio da véspera não é gravada").toBe(0);
    } else {
      const aoMorador = await emailDe(c.inq.id, "visita_vespera");
      // E270: o assunto acompanha o caso — hoje ou amanhã no calendário de Brasília (a visita é daqui a 3 h).
      const diaBRT = (t: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(t);
      const quando = diaBRT(daqui3h) === diaBRT(new Date()) ? "hoje" : "amanhã";
      expect(await assuntoDe(c.inq.id, "visita_vespera")).toBe(`Sua visita é ${quando} · Viva Nomads`);
      expect(await assuntoDe(c.dono.id, "visita_vespera")).toBe(`Sua visita é ${quando} · Viva Nomads`);
      expect(aoMorador).toContain(`a visita presencial é ${quando}.`);
      expect(aoMorador).toContain(`Endereço: ${ENDERECO}`);
      // E744 (asserção alterada, tabela da Fable #3832): o e-mail não leva mais link externo de mapa; o morador abre a
      // visita na plataforma (o endereço segue no corpo).
      expect(aoMorador).not.toMatch(/Abrir no mapa|https?:\/\/(www\.)?(google|maps|waze)/i);
      expect(aoMorador).toMatch(/Ver a visita: \S+\/dashboard\/visitas/);
      expect(aoMorador).toContain("horário de Brasília");
      const aoDono = await emailDe(c.dono.id, "visita_vespera");
      expect(aoDono).toContain("Morador: Inês");
      expect(aoDono).not.toContain(ENDERECO);
      expect(aoDono).not.toContain("Inês Vespera Sobrenome");
    }
    // O dono cancela com motivo: o morador recebe quem, o motivo, o horário e "Pedir outro horário".
    await dono.reload({ waitUntil: "domcontentloaded" });
    // E269-B: a folha do cancelamento — opção do lado do dono + texto; o motivo vai só ao morador.
    await cartao.getByTestId("visita-cancelar").click();
    const folha = cartao.getByTestId("visita-folha-cancelar");
    await expect(folha.getByTestId("visita-cancelar-opcao-outro_imovel")).toHaveCount(0); // opção só do morador
    await folha.getByTestId("visita-cancelar-opcao-indisponivel").click();
    await folha.getByTestId("visita-cancelar-texto").fill("Vazamento no banheiro");
    await folha.getByTestId("visita-cancelar-confirmar").click();
    await expect.poll(async () => (await adm().from("visitas_video").select("status, motivo_recusa").eq("id", v.id).single()).data, { timeout: 25_000 }).toEqual({
      status: "cancelado",
      motivo_recusa: "O imóvel não está mais disponível: Vazamento no banheiro",
    });
    await dono.reload({ waitUntil: "domcontentloaded" });
    await expect(cartao.getByTestId("visita-status")).toHaveText("Cancelada · O imóvel não está mais disponível: Vazamento no banheiro");
    const cancelada = await emailDe(c.inq.id, "visita_cancelada");
    expect(cancelada).toContain("Motivo: O imóvel não está mais disponível: Vazamento no banheiro");
    expect(cancelada).toContain("Dona cancelou a visita presencial");
    expect(cancelada).toContain("Cancelada por: Dona");
    expect(cancelada).toMatch(/Horário: .*horário de Brasília/);
    expect(cancelada).toContain("Pedir outro horário");
    // E269: a cópia do DONO que cancelou.
    const copia = await emailDe(c.dono.id, "visita_cancelada");
    expect(copia).toContain("você cancelou a visita presencial");
    expect(copia).toContain("O morador já recebeu o aviso.");
    expect(copia).toContain("Cancelada por: Você");
    expect(copia, "quem cancelou não recebe o motivo de volta").not.toContain("Motivo:");
    expect(await assuntoDe(c.dono.id, "visita_cancelada")).toBe("Você cancelou a visita · Viva Nomads");
    expect(await contar(c.inq.id, "visita_cancelada")).toBe(1);
    expect(await contar(c.dono.id, "visita_cancelada")).toBe(1);
    await dono.context().close();
  });

  test("d3. E269-B: o morador cancela sem motivo (nenhuma linha de motivo) e com texto (sem HTML, até 140)", async ({ browser }) => {
    const c = await cenario("Cancela");
    const amanha = new Date(Date.now() + 26 * 3600_000).toISOString();
    const { data: v1, error: e1 } = await adm().from("visitas_video").insert({ property_id: c.imovel, owner_id: c.dono.id, tenant_id: c.inq.id, horarios: [amanha], modalidade: "video" }).select("id").single();
    if (e1) throw e1;
    const inq = await abrir(browser, c.inq.email, "/dashboard/visitas");
    // 1) Sem escolher nada: "Cancelar a visita" funciona; o e-mail do dono não tem a linha de motivo.
    const c1 = inq.locator(`#visita-${v1.id}`);
    await c1.getByTestId("visita-cancelar-morador").click();
    await expect(c1.getByTestId("visita-cancelar-opcao-indisponivel")).toHaveCount(0); // opção só do dono
    await c1.getByTestId("visita-cancelar-confirmar").click();
    await expect.poll(async () => (await adm().from("visitas_video").select("status, motivo_recusa").eq("id", v1.id).single()).data, { timeout: 25_000 }).toEqual({ status: "cancelado", motivo_recusa: null });
    const semMotivo = await emailDe(c.dono.id, "visita_cancelada");
    expect(semMotivo).not.toContain("Motivo:");

    // 2) Só o texto, com HTML e mais de 140 caracteres: grava limpo e cortado; chega ao dono, não volta à moradora.
    const { data: v2, error: e2 } = await adm().from("visitas_video").insert({ property_id: c.imovel, owner_id: c.dono.id, tenant_id: c.inq.id, horarios: [amanha], modalidade: "video" }).select("id").single();
    if (e2) throw e2;
    await inq.reload({ waitUntil: "domcontentloaded" });
    const c2 = inq.locator(`#visita-${v2.id}`);
    await c2.getByTestId("visita-cancelar-morador").click();
    // O campo tem maxlength 140; o servidor corta e limpa de novo (não confia na tela).
    await expect(c2.getByTestId("visita-cancelar-texto")).toHaveAttribute("maxlength", "140");
    await c2.getByTestId("visita-cancelar-texto").fill(`<b>Mudei</b> de planos ${"x".repeat(200)}`);
    await c2.getByTestId("visita-cancelar-confirmar").click();
    await expect.poll(async () => (await adm().from("visitas_video").select("status").eq("id", v2.id).single()).data?.status, { timeout: 25_000 }).toBe("cancelado");
    const { data: gravado } = await adm().from("visitas_video").select("motivo_recusa").eq("id", v2.id).single();
    expect(gravado?.motivo_recusa).toMatch(/^Mudei de planos x+$/);
    expect(String(gravado?.motivo_recusa).length).toBeLessThanOrEqual(140);
    await expect.poll(async () => (await adm().from("emails_teste").select("corpo").eq("usuario_id", c.dono.id).eq("evento", "visita_cancelada")).data?.length ?? 0, { timeout: 30_000 }).toBe(2);
    const { data: doDono } = await adm().from("emails_teste").select("corpo").eq("usuario_id", c.dono.id).eq("evento", "visita_cancelada");
    expect((doDono ?? []).some((e) => String(e.corpo).includes("Motivo: Mudei de planos"))).toBe(true);
    expect((doDono ?? []).every((e) => !String(e.corpo).includes("<b>"))).toBe(true);
    // Instável de 25/11 (corrida 45568928758, fatia 16: "Expected: 2 Received: 1"): o produto manda o e-mail ao dono e SÓ
    // DEPOIS a cópia a quem cancelou (src/lib/visitas/avisos-servidor.ts); ler a moradora logo após esperar o dono podia cair
    // entre os dois envios. Espera-se a cópia da moradora como se espera a do dono.
    await expect
      .poll(async () => (await adm().from("emails_teste").select("corpo").eq("usuario_id", c.inq.id).eq("evento", "visita_cancelada")).data?.length ?? 0, { timeout: 30_000, message: "a moradora recebe a cópia de cada cancelamento (2)" })
      .toBe(2);
    const { data: daMoradora } = await adm().from("emails_teste").select("corpo").eq("usuario_id", c.inq.id).eq("evento", "visita_cancelada");
    expect((daMoradora ?? []).every((e) => !String(e.corpo).includes("Motivo:"))).toBe(true);
    await inq.context().close();
  });
});
