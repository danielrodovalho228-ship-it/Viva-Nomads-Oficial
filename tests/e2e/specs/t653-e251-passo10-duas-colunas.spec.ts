import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, aceitarTermoIaSePreciso } from "../fixtures/laboratorio";
import { abrirSecoesPasso10, noPasso } from "../fixtures/cadastro";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/*
  T653 — E251: Passo 10 (Revisão) em duas colunas (desenho aprovado pelo coordenador em 29/10). 1280 e 390, com prints.
   1. 1280: à esquerda a Revisão (a lista do que falta e os blocos, sempre à vista); à direita a prévia FIXA (sticky) e
      UM "Publicar anúncio" (no rodapé), travado com o motivo em UMA linha ao lado dele.
   2. 390: coluna única — a Revisão primeiro, depois "Ver prévia" (a prévia numa folha) e "Publicar anúncio" no rodapé
      fixo, com o motivo em uma linha logo acima.
   3. As regras não mudam: sem os 12 itens do essencial o Publicar trava ("padrão mínimo de conforto"); convenção "Não"
      trava ("declarações do imóvel"); "Não sei" publica com pendência (libera com o aceite).
   5. O que falta leva ao passo dele ("Resolver").
   4. Parecer do coordenador: (b) a identidade "a confirmar" tem tom neutro (nunca a cor de "falta"); (d) o anúncio não
      tem contrato — no cartão de Meus anúncios o total do período é "Estadia mínima (N meses): R$ X".
  E1328 (etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão do desenho aprovado (RevisaoVista) no lugar das
  duas colunas do E251 — ver as MUDANÇAS DECLARADAS em cada caso.
  Rodadas fora do lab completo (teto L-5): 30/10, sobre a main com o #1560 (E251-B), no lab-crítico do #1558 (bloco 67).
*/
const SAIDA = "tests/laboratorio/saida";
const FOTOS_LOCAIS = ["sala", "quarto", "cozinha", "banheiro", "fachada", "sala", "quarto", "cozinha"];

/** Uma linha só: a altura do motivo não passa de uma linha e meia do próprio texto. */
const umaLinha = (p: Page, testid: "v2-publicar-motivo-rodape" | "v2-publicar-motivo") =>
  p.getByTestId(testid).evaluate((el) => {
    const cs = getComputedStyle(el);
    const linha = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
    return (el as HTMLElement).getBoundingClientRect().height <= linha * 1.5;
  });

test.describe("T653 — E251: Passo 10 em duas colunas", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t653.${sufixo}@lab.vivanomads.test`, nome: "Rui Colunas", role: "owner" as const };
  const ids: { dono?: string; imovel?: string; ativo?: string } = {};

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio no Centro ${sufixo}`);
    // Fotos do acervo local (carregam de verdade no laboratório) no lugar do armazenamento.
    const fotos = FOTOS_LOCAIS.map((n, i) => ({ id: `lab-${i}`, url: `/images/imoveis/placeholder-imovel-${n}.webp`, name: "", path: `${ids.dono}/${ids.imovel}-${i}.webp`, demo: false }));
    const { error } = await adm()
      .from("properties")
      .update({
        draft_data: {
          title: `Studio no Centro ${sufixo}`,
          description: "Studio mobiliado no Centro, com home office, internet rápida e cozinha completa. Pronto para morar.",
          propertyType: "studio",
          tipoEntrada: "porteiro",
          internetMbps: "300",
          bedrooms: "1",
          bathrooms: "1",
          areaM2: "40",
          maxGuests: "2",
          minPeriod: "30",
          maxPeriod: "180",
          monthlyPrice: "3200",
          street: "Rua Santos Dumont",
          numero: "100",
          neighborhood: "Centro",
          city: "Uberlândia",
          uf: "MG",
          cep: "38400-060",
          garantias: { caucao: true },
          privacidade: { semCamerasInterior: true, camerasExternas: false, tipoAcesso: "chave", senhaTrocadaEstadia: false },
          ownershipType: "own",
          // E1322 (ORDEM-DUET-1866): as respostas que um dono real dá — quem opera, o consumo (modo e estimativa pelo
          // número de quartos) e a data em que o imóvel fica livre.
          operacaoRespondida: true,
          utilitiesMode: "fixed",
          utilitiesEstimate: 150,
          modoConsumoRespondido: true,
          availableFrom: emDiasBR(0),
          subleaseAuthorized: false,
          photos: fotos,
          iaAnalisadas: fotos.map((f) => f.url),
          step: 9,
          ordemEtapas: 5,
          etapaMax: 9,
        },
      })
      .eq("id", ids.imovel!);
    if (error) throw error;
    const { error: eQual } = await adm()
      .from("qualification_checklists")
      .update({ document_path: `${ids.dono}/${ids.imovel}-documento.png`, formulario: { versao: 1, elig: { furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, condoAllows: "yes" } } })
      .eq("property_id", ids.imovel!);
    if (eQual) throw eQual;
    // (d) Um anúncio ativo de estadia mínima de 60 dias (2 meses) para o cartão de Meus anúncios.
    ids.ativo = await criarImovelPronto(ids.dono, `Apartamento Estadia ${sufixo}`, { ativo: true, preco: 3000 });
    const { error: eMin } = await adm().from("properties").update({ min_period_days: 60 }).eq("id", ids.ativo);
    if (eMin) throw eMin;
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  async function abrir(w: number, browser: Parameters<typeof entrar>[0]): Promise<Page> {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    await p.goto(`/dashboard/imoveis/novo?draft=${ids.imovel}&etapa=revisao`, { waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    return p;
  }

  test("1. 1280 px: a Revisão à esquerda, sempre à vista; prévia fixa e um Publicar travado com o motivo", async ({ browser }) => {
    const p = await abrir(1280, browser);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): as colunas próprias do Passo 10
    // (passo10-coluna-lista/-previa) deram lugar à Revisão (etapa-revisar) e à prévia lateral dos outros passos
    // (novo-resumo), que é a prévia inteira; não há prévia recolhida.
    const lista = p.getByTestId("etapa-revisar");
    const previa = p.getByTestId("novo-resumo");
    await expect(lista.getByTestId("v2-revisao-antes")).toContainText("Antes de publicar");
    expect((await lista.boundingBox())!.x, "lista à esquerda").toBeLessThan((await previa.boundingBox())!.x);
    expect(await previa.locator(":scope > div").evaluate((el) => getComputedStyle(el).position), "prévia fixa").toBe("sticky");
    await expect(p.getByTestId("previa-recolhida")).toHaveCount(0);
    await expect(p.getByTestId("passo10-coluna-previa")).toHaveCount(0);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem os três preços (Mensal · Total
    // por mês · Estadia mínima) na Revisão nem na prévia — não há cartão com preços dentro da página.
    await expect(p.locator('[data-testid^="previa-preco-"]')).toHaveCount(0);
    await expect(lista).not.toContainText(/R\$\s?3\.200|Estadia mínima|Total por mês/);
    await expect(previa).not.toContainText(/Estadia mínima|Total por mês/);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): um Publicar só, no rodapé (em
    // todas as larguras), com o motivo ao lado (antes, E251: na coluna da prévia, e o rodapé sem primário).
    const rodape = p.getByTestId("assistente-rodape");
    await expect(p.getByTestId("publicar-anuncio")).toHaveCount(1);
    await expect(rodape.getByTestId("publicar-anuncio")).toBeDisabled();
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o aceite do termo da IA é item da
    // lista (Passo 10); o motivo conta os itens e já não o nomeia à parte. Travado: o motivo em UMA linha.
    // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
    await expect(rodape.getByTestId("v2-publicar-motivo-rodape")).toHaveText("Resolva o item acima para publicar.");
    await expect(lista.getByTestId("v2-revisao-passo-10")).toContainText("Aceite do termo da IA");
    expect(await umaLinha(p, "v2-publicar-motivo-rodape"), "motivo em uma linha").toBe(true);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: `${SAIDA}/t653-revisao-topo-1280.png` });
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem acordeão nem estado por seção
    // (data-aberta, data-estado, sinal-falta/sinal-a-confirmar) — os blocos chegam todos à vista, sem toque; o que
    // segura a publicação está na lista do que falta.
    // Asserção alterada (E1436 fatia 1, 12/12): quem opera, a identidade, o documento e as declarações saem da revisão
    // para a etapa 9, Documentos e confiança (conferidos lá, no fim deste teste); a revisão não os repete.
    for (const bloco of ["v2-revisao-operacao", "v2-identidade-revisao", "revisao-documento", "v2-revisao-declaracoes"]) await expect(lista.getByTestId(bloco), bloco).toHaveCount(0);
    await expect(lista.locator("[data-aberta]")).toHaveCount(0);
    // (b) A identidade nunca aparece como "falta": fora da lista do que falta, e o estado em tom neutro (sem vermelho).
    const falta = lista.getByTestId("v2-revisao-falta");
    await expect(falta).not.toContainText(/identidade/i);
    // O documento (aprovado) não está na lista do que falta.
    await expect(falta).not.toContainText("Documento do imóvel");
    await p.screenshot({ path: `${SAIDA}/t653-revisao-1280.png` });
    // Com o aceite, o Publicar libera e o motivo some.
    await aceitarTermoIaSePreciso(p);
    await expect(rodape.getByTestId("publicar-anuncio")).toBeEnabled({ timeout: 10_000 });
    await expect(p.getByTestId("v2-publicar-motivo-rodape")).toHaveCount(0);
    await expect(p.getByTestId("v2-publicar-motivo")).toHaveCount(0);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a lista só mostra os passos com
    // pendência — sem as linhas "feitas" com "Editar" (E251 b). Tudo feito: nenhum grupo, nenhum "Editar"; o que falta
    // leva ao passo pelo "Resolver" (caso 3).
    await expect(falta.locator("#falta-titulo")).toHaveText("Tudo pronto para publicar");
    await expect(falta.locator('[data-testid^="v2-revisao-passo-"]')).toHaveCount(0);
    await expect(p.locator('[data-testid^="conferencia-editar-"]')).toHaveCount(0);
    await falta.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${SAIDA}/t653-editar-grupos-1280.png` });
    await p.context().close();
  });

  test("2. 390 px: a Revisão primeiro, \"Ver prévia\" e o Publicar no rodapé fixo, com o motivo em uma linha", async ({ browser }) => {
    const p = await abrir(390, browser);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a prévia recolhida ("Ver como fica
    // o anúncio", revisao-cartao) deu lugar ao "Ver prévia" dos outros passos (a prévia numa folha), depois da Revisão.
    const lista = p.getByTestId("etapa-revisar");
    const ver = p.getByTestId("previa-ver-passo").getByTestId("v2-ver-previa");
    await expect(ver).toBeVisible();
    await expect(ver).toHaveText(/Ver prévia/);
    await expect(p.getByTestId("previa-recolhida")).toHaveCount(0);
    await expect(p.getByTestId("revisao-cartao")).toHaveCount(0);
    await expect(p.getByTestId("novo-resumo")).toBeHidden();
    expect((await lista.boundingBox())!.y, "a lista vem antes da prévia").toBeLessThan((await ver.boundingBox())!.y);
    // O Publicar mora no rodapé fixo (no lugar do "Continuar"), e é o único.
    const rodape = p.getByTestId("assistente-rodape");
    await expect(rodape.getByTestId("publicar-anuncio")).toBeVisible();
    await expect(p.getByTestId("publicar-anuncio")).toHaveCount(1);
    await expect(rodape.getByTestId("cadastro-continuar")).toHaveCount(0);
    expect(await rodape.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
    await expect(rodape.getByTestId("publicar-anuncio")).toBeDisabled();
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): no telemóvel o motivo fica logo
    // acima do rodapé (v2-publicar-motivo) e conta os itens — o aceite é item da lista (Passo 10).
    const motivo = p.getByTestId("v2-publicar-motivo");
    await expect(motivo).toBeVisible();
    // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
    await expect(motivo).toHaveText("Resolva o item acima para publicar.");
    await expect(p.getByTestId("v2-publicar-motivo-rodape")).toBeHidden();
    expect(await umaLinha(p, "v2-publicar-motivo"), "motivo em uma linha").toBe(true);
    await p.screenshot({ path: `${SAIDA}/t653-revisao-390.png`, fullPage: true });
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a prévia abre na folha, sem os
    // três preços (não há cartão com preços na Revisão).
    await ver.click();
    const folha = p.getByTestId("v2-folha-previa");
    await expect(folha.getByTestId("previa-anuncio")).toBeVisible();
    await expect(folha).not.toContainText(/Estadia mínima|Total por mês/);
    await expect(folha.locator('[data-testid^="previa-preco-"]')).toHaveCount(0);
    await folha.getByTestId("previa-anuncio").screenshot({ path: `${SAIDA}/t653-previa-aberta-390.png` });
    await p.keyboard.press("Escape");
    await expect(folha).toHaveCount(0);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem "Editar" por grupo feito (a
    // lista só mostra os passos com pendência); no celular, o mesmo.
    const lista390 = p.getByTestId("v2-revisao-falta");
    await expect(lista390.locator('[data-testid^="v2-revisao-passo-"]')).toHaveCount(1);
    await expect(lista390.getByTestId("v2-revisao-passo-10")).toBeVisible();
    await expect(p.locator('[data-testid^="conferencia-editar-"]')).toHaveCount(0);
    await lista390.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${SAIDA}/t653-editar-grupos-390.png` });
    await p.context().close();
  });

  test("3. as regras não mudam: sem os 12 itens trava; convenção 'Não' trava; 'Não sei' publica com pendência", async ({ browser }) => {
    const p = await abrir(1280, browser);
    await aceitarTermoIaSePreciso(p);
    // E1328 (etapa D — Passo 10): o Publicar mora no rodapé; o motivo, ao lado dele (computador).
    const publicar = p.getByTestId("assistente-rodape").getByTestId("publicar-anuncio");
    const motivo = p.getByTestId("v2-publicar-motivo-rodape");
    const falta = p.getByTestId("v2-revisao-falta");
    // Asserção alterada (E1436 fatia 1, 12/12): as declarações moram na etapa 9, Documentos e confiança. Resolve-se lá
    // (pelo índice do topo, sem recarregar; a revisão não tem "Voltar") e o "Continuar" traz de volta; na revisão o item
    // fica no grupo do Passo 9.
    const declaracoesNaEtapa9 = async (resposta: "convencao-no" | "convencao-unknown") => {
      await p.getByTestId("v2-topo-passo-9").click();
      await noPasso(p, "documentos", 30_000);
      await abrirSecoesPasso10(p, ["declaracoes"]);
      await p.getByTestId("v2-revisao-declaracoes").getByTestId(resposta).click();
      await p.getByTestId("cadastro-continuar").click();
      await noPasso(p, "revisao", 30_000);
    };
    // Convenção "Não": trava, com o motivo das declarações.
    await declaracoesNaEtapa9("convencao-no");
    await expect(publicar).toBeDisabled();
    // E260 (b): o motivo aponta para a lista (sem repetir o item); a lista diz qual é.
    // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
    await expect(motivo).toHaveText(/^Resolva (?:o item|os \d+ itens) acima para publicar\.$/);
    await expect(motivo).not.toContainText("Declarações");
    await expect(falta.getByTestId("v2-revisao-passo-9")).toContainText("Declarações do imóvel (IPTU, água, luz e gás)");
    await p.screenshot({ path: `${SAIDA}/t653-convencao-nao-1280.png` });
    // "Não sei": publica com pendência.
    await declaracoesNaEtapa9("convencao-unknown");
    await expect(publicar).toBeEnabled({ timeout: 10_000 });
    await expect(falta).not.toContainText("Declarações do imóvel");
    // Sem os 12 itens do essencial: trava, e o motivo leva ao padrão mínimo.
    const { error } = await adm().from("conforto_declaracoes").delete().eq("property_id", ids.imovel!);
    expect(error).toBeNull();
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
    await expect(publicar).toBeDisabled({ timeout: 20_000 });
    // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
    await expect(motivo).toHaveText(/^Resolva (?:o item|os \d+ itens) acima para publicar\.$/);
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem data-itens/data-ok — o padrão
    // mínimo é um item do grupo do Passo 5 (Comodidades), com o "Resolver" que leva ao passo.
    // Asserção alterada (E1436 fatia 1, 12/12): Detalhes e comodidades são o Passo 4 (id "detalhes").
    const comodidades = falta.getByTestId("v2-revisao-passo-4");
    await expect(comodidades).toContainText("Padrão mínimo da Viva confirmado");
    await p.screenshot({ path: `${SAIDA}/t653-sem-essencial-1280.png` });
    // 5. O que falta leva ao passo dele (antes, E251 b: o "Editar" do grupo feito levava ao Passo 8).
    await comodidades.getByTestId("conferencia-resolver-detalhes").click();
    // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" (mockup e1436) e a ordem é a nova: Detalhes e comodidades são a Etapa 4.
    await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 4 de 10 · /, { timeout: 15_000 });
    await p.context().close();
  });

  test("4. (d) Meus anúncios: 'Total por 2 meses (estadia mínima): R$ X' no cartão, sem 'Total do contrato' (1280 e 390)", async ({ browser }) => {
    for (const w of [1280, 390]) {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await p.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
      // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): o cartão do dono diz o total da página pública.
      const preco = p.getByTestId("preco-contexto").filter({ hasText: /Total por 2 meses \(estadia mínima\)/ });
      await expect(preco).toHaveCount(1, { timeout: 30_000 });
      await expect(preco).toContainText(/Total por 2 meses \(estadia mínima\): R\$\s?[\d.]+/);
      await expect(p.getByText("Total do contrato")).toHaveCount(0);
      await preco.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t653-meus-anuncios-${w}.png` });
      await p.context().close();
    }
  });
});
