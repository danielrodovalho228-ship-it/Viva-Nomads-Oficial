import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, aceitarTermoIaSePreciso } from "../fixtures/laboratorio";
import { abrirSecoesPasso10 } from "../fixtures/cadastro";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/*
  T653 — E251: Passo 10 (Revisão) em duas colunas (desenho aprovado pelo coordenador em 29/10). 1280 e 390, com prints.
   1. 1280: à esquerda "Antes de publicar" (lista + seções em acordeão, fechadas); à direita a prévia FIXA (sticky) com
      Mensal · Total por mês (com contas) · Estadia mínima (N meses) e UM "Publicar anúncio" (o rodapé fica sem primário),
      travado com o motivo em UMA linha. A seção que falta abre no lugar; tocar no motivo abre o que falta.
   2. 390: coluna única — a lista primeiro, a prévia recolhida ("Ver como fica o anúncio") e "Publicar anúncio" no
      rodapé fixo, com o motivo em uma linha logo acima.
   3. As regras não mudam: sem os 12 itens do essencial o Publicar trava ("padrão mínimo de conforto"); convenção "Não"
      trava ("declarações do imóvel"); "Não sei" publica com pendência (libera com o aceite).
   5. E251 (b): o resumo agrupado — cada grupo feito da lista de conferência tem "Editar", que leva ao passo dele.
   4. Parecer do coordenador: (b) a identidade "a confirmar" tem tom neutro (nunca a cor de "falta"); (d) o anúncio não
      tem contrato — na prévia e no cartão de Meus anúncios o total do período é "Estadia mínima (N meses): R$ X".
  Rodadas fora do lab completo (teto L-5): 30/10, sobre a main com o #1560 (E251-B), no lab-crítico do #1558 (bloco 67).
*/
const SAIDA = "tests/laboratorio/saida";
const FOTOS_LOCAIS = ["sala", "quarto", "cozinha", "banheiro", "fachada", "sala", "quarto", "cozinha"];

/** Uma linha só: a altura do motivo não passa de uma linha e meia do próprio texto. */
const umaLinha = (p: Page) =>
  p.getByTestId("publicar-motivo").evaluate((el) => {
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

  test("1. 1280 px: lista e acordeão à esquerda; prévia fixa com a caixa de preço da página e um Publicar travado com o motivo", async ({ browser }) => {
    const p = await abrir(1280, browser);
    const lista = p.getByTestId("passo10-coluna-lista");
    const previa = p.getByTestId("passo10-coluna-previa");
    await expect(lista).toContainText("Antes de publicar");
    expect((await lista.boundingBox())!.x, "lista à esquerda").toBeLessThan((await previa.boundingBox())!.x);
    expect(await previa.evaluate((el) => getComputedStyle(el).position), "prévia fixa").toBe("sticky");
    await expect(p.getByTestId("previa-recolhida")).toBeHidden();
    // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): a prévia é a caixa de preço da página pública (CaixaDoTotal) —
    // o /mês, a composição do mês (com o valor mensal) e o "Total por N meses (estadia mínima)". Antes: as três linhas
    // Mensal · Total por mês (com contas) · Estadia mínima (N meses).
    const precos = p.getByTestId("previa-precos");
    await expect(precos.getByTestId("cartao-lateral-mes")).toContainText(/R\$\s?[\d.]+/);
    await expect(precos.getByTestId("cartao-lateral-mes-composicao")).toContainText(/valor mensal R\$\s?3\.200/);
    await expect(precos.getByTestId("cartao-lateral-estadia")).toContainText(/Total por \d+ m(ês|eses) \(estadia mínima\):/);
    // Um Publicar só, na coluna da prévia; o rodapé fica sem primário.
    await expect(p.getByTestId("publicar-anuncio")).toHaveCount(1);
    await expect(previa.getByTestId("publicar-anuncio")).toBeDisabled();
    await expect(p.getByTestId("assistente-rodape").getByTestId("publicar-anuncio")).toHaveCount(0);
    // Travado (falta o aceite do termo da IA): o motivo em UMA linha.
    await expect(previa.getByTestId("publicar-motivo")).toHaveText("Falta: aceite do termo da IA");
    expect(await umaLinha(p), "motivo em uma linha").toBe(true);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: `${SAIDA}/t653-revisao-topo-1280.png` });
    // Acordeão: as seções chegam fechadas, com estado; a que falta abre no lugar.
    for (const s of ["operacao", "identidade", "documento", "declaracoes"]) await expect(p.getByTestId(`antes-secao-${s}`)).toHaveAttribute("data-aberta", "0");
    // (b) A identidade nunca aparece como "falta": ✓ ou "a confirmar" em tom neutro (sem vermelho).
    const identidade = p.getByTestId("antes-secao-identidade");
    await expect(identidade).not.toHaveAttribute("data-estado", "falta");
    await expect(identidade.getByTestId("sinal-falta")).toHaveCount(0);
    if ((await identidade.getAttribute("data-estado")) === "aviso") {
      const cor = await identidade.getByTestId("sinal-a-confirmar").evaluate((el) => getComputedStyle(el).color);
      const [r, g, b] = cor.match(/\d+/g)!.map(Number);
      expect(r - Math.min(g, b), `"a confirmar" sem tom de erro (${cor})`).toBeLessThan(40);
    }
    await expect(p.getByTestId("antes-secao-documento")).toHaveAttribute("data-estado", "ok");
    await expect(p.getByTestId("antes-conteudo-declaracoes")).toBeHidden();
    await p.getByTestId("antes-secao-declaracoes-abrir").click();
    await expect(p.getByTestId("antes-conteudo-declaracoes")).toBeVisible();
    await expect(p.getByTestId("declaracao-iptu")).toBeVisible();
    await p.screenshot({ path: `${SAIDA}/t653-revisao-1280.png` });
    // Com o aceite, o Publicar libera e o motivo some.
    await aceitarTermoIaSePreciso(p);
    await expect(previa.getByTestId("publicar-anuncio")).toBeEnabled({ timeout: 10_000 });
    await expect(p.getByTestId("publicar-motivo")).toHaveCount(0);
    // E251 (b): resumo agrupado — cada grupo feito ganha "Editar", que leva ao passo dele; o que falta segue com "Resolver".
    const listaConf = p.getByTestId("lista-conferencia");
    for (const id of ["fotos", "endereco", "detalhes", "comodidades", "regras", "preco", "disponibilidade"]) {
      const linha = listaConf.getByTestId(`conferencia-${id}`);
      if ((await linha.getAttribute("data-ok")) === "1") await expect(linha.getByTestId(`conferencia-editar-${id}`)).toHaveText("Editar");
      else await expect(linha.getByTestId(`conferencia-editar-${id}`)).toHaveCount(0);
    }
    await listaConf.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${SAIDA}/t653-editar-grupos-1280.png` });
    await listaConf.getByTestId("conferencia-editar-preco").click();
    // #4400 (moldura v2, E1328 etapa C): o rótulo do passo mora na barra do topo, "8 de 10 · Preço" (passoDoTopo).
    await expect(p.getByTestId("v2-topo-texto")).toHaveText("8 de 10 · Preço", { timeout: 15_000 });
    await p.context().close();
  });

  test("2. 390 px: a lista primeiro, a prévia recolhida e o Publicar no rodapé fixo, com o motivo em uma linha", async ({ browser }) => {
    const p = await abrir(390, browser);
    const lista = p.getByTestId("passo10-coluna-lista");
    const recolhida = p.getByTestId("previa-recolhida");
    await expect(recolhida).toBeVisible();
    await expect(recolhida).toHaveText(/Ver como fica o anúncio/);
    await expect(p.getByTestId("revisao-cartao")).toBeHidden();
    expect((await lista.boundingBox())!.y, "a lista vem antes da prévia").toBeLessThan((await recolhida.boundingBox())!.y);
    // O Publicar mora no rodapé fixo (no lugar do "Continuar"), e é o único.
    const rodape = p.getByTestId("assistente-rodape");
    await expect(rodape.getByTestId("publicar-anuncio")).toBeVisible();
    await expect(p.getByTestId("publicar-anuncio")).toHaveCount(1);
    await expect(rodape.getByTestId("cadastro-continuar")).toHaveCount(0);
    expect(await rodape.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
    await expect(rodape.getByTestId("publicar-anuncio")).toBeDisabled();
    await expect(p.getByTestId("publicar-motivo")).toHaveText("Falta: aceite do termo da IA");
    expect(await umaLinha(p), "motivo em uma linha").toBe(true);
    await p.screenshot({ path: `${SAIDA}/t653-revisao-390.png`, fullPage: true });
    // A prévia abre com os três preços.
    await recolhida.click();
    await expect(p.getByTestId("revisao-cartao")).toBeVisible();
    // Asserção alterada (4420 delta 2): o total da prévia é o da caixa da página pública.
    await expect(p.getByTestId("previa-precos").getByTestId("cartao-lateral-estadia")).toContainText(/Total por \d+ m(ês|eses) \(estadia mínima\):/);
    await p.getByTestId("revisao-cartao").screenshot({ path: `${SAIDA}/t653-previa-aberta-390.png` });
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // E251 (b): no celular, o mesmo "Editar" por grupo.
    const lista390 = p.getByTestId("lista-conferencia");
    await expect(lista390.getByTestId("conferencia-editar-fotos")).toBeVisible();
    await lista390.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${SAIDA}/t653-editar-grupos-390.png` });
    await p.context().close();
  });

  test("3. as regras não mudam: sem os 12 itens trava; convenção 'Não' trava; 'Não sei' publica com pendência", async ({ browser }) => {
    const p = await abrir(1280, browser);
    await aceitarTermoIaSePreciso(p);
    const publicar = p.getByTestId("passo10-coluna-previa").getByTestId("publicar-anuncio");
    await abrirSecoesPasso10(p, ["declaracoes"]);
    // Convenção "Não": trava, com o motivo das declarações.
    await p.getByTestId("convencao-no").click();
    await expect(publicar).toBeDisabled();
    // E260 (b): o motivo aponta para a lista (sem repetir o item); a seção diz qual é.
    await expect(p.getByTestId("publicar-motivo")).toHaveText(/^Faltam? \d+ ite(m|ns) antes de publicar( e o aceite do termo da IA)?$/);
    await expect(p.getByTestId("antes-secao-declaracoes")).toHaveAttribute("data-estado", "falta");
    await p.screenshot({ path: `${SAIDA}/t653-convencao-nao-1280.png` });
    // "Não sei": publica com pendência.
    await p.getByTestId("convencao-unknown").click();
    await expect(publicar).toBeEnabled({ timeout: 10_000 });
    await expect(p.getByTestId("antes-secao-declaracoes")).toHaveAttribute("data-estado", "ok");
    // Sem os 12 itens do essencial: trava, e o motivo leva ao padrão mínimo.
    const { error } = await adm().from("conforto_declaracoes").delete().eq("property_id", ids.imovel!);
    expect(error).toBeNull();
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
    await expect(publicar).toBeDisabled({ timeout: 20_000 });
    await expect(p.getByTestId("publicar-motivo")).toHaveText(/^Faltam? \d+ ite(m|ns) antes de publicar( e o aceite do termo da IA)?$/);
    await expect(p.getByTestId("etapa-revisar").locator('[data-itens~="conforto"]')).toHaveAttribute("data-ok", "0");
    await p.screenshot({ path: `${SAIDA}/t653-sem-essencial-1280.png` });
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
