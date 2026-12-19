// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { abrirSecoesPasso10 } from "../fixtures/cadastro";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/**
 * T435 — Cadastro 03: Endereço. 390 e 1280, com prints.
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 3 do protótipo aprovado): o mockup cadastro-imovel-03 deu lugar ao desenho
 * aprovado (docs/capturas/e1328-cadastro-v2/passo-03-*; a t2300 compara os pixels). Saíram o "Endereço completo" numa
 * linha, o "Mapa do bairro" com o nome do bairro, a caixa do aviso de privacidade (a linha de ajuda da etapa diz o mesmo:
 * o endereço exato só aparece depois do aceite), o "Confira…" e as etiquetas; o cartão branco (E104) também.
 *   1. "3 de 10", um H1 ("Onde fica o imóvel?") e a linha de ajuda. Com o endereço preenchido: a busca mostra "rua,
 *      número", a cidade só com a cidade e a UF no campo Estado (E1432) e o mapa com o pino arrastável fica na caixa do desenho, com a
 *      pergunta do pino (E1432). Sem "hóspede"/"reserva"; sem rolagem lateral; nada fixo por cima
 *      do "Continuar".
 *   2. Sem a rua, o mapa sai e a caixa fica, com a linha do pino.
 */
const SAIDA = "tests/laboratorio/saida";
const FOTOS_LOCAIS = ["sala", "quarto", "cozinha", "banheiro", "fachada", "sala", "quarto", "cozinha"];

test.describe("T435 — Cadastro 03: Endereço (cadastro-imovel-03)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t435.${sufixo}@lab.vivanomads.test`, nome: "Rui Teixeira", role: "owner" as const };
  const ids: { dono?: string; imovel?: string } = {};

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
          step: 2,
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
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono!]);
  });

  async function abrir(w: number, browser: Parameters<typeof entrar>[0]): Promise<Page> {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    await p.goto(`/dashboard/imoveis/novo?draft=${ids.imovel}&etapa=endereco`, { waitUntil: "domcontentloaded" });
    await p.getByTestId("etapa-onde-fica").waitFor({ timeout: 30_000 });
    await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    return p;
  }

  for (const w of [390, 1280]) {
    test(`1. a ${w} px: endereço completo, mapa do bairro e etiquetas`, async ({ browser }) => {
      const p = await abrir(w, browser);
      // Asserção alterada (E1436 fatia 1, 11/12): o topo diz "Etapa N de 10 · nome" (mockup e1436) e a ordem é a nova: o Endereço é a Etapa 2.
      await expect(p.getByTestId("v2-topo-texto")).toHaveText(/^Etapa 2 de 10 · /);
      await expect(p.locator("h1")).toHaveCount(1);
      await expect(p.locator("h1")).toHaveText("Onde fica o imóvel?");
      await expect(p.getByTestId("passo-titulo").locator("xpath=following-sibling::p[1]")).toHaveText("Conferimos a cidade logo no começo, para você não perder tempo se a Viva ainda não chegou lá."); // Asserção alterada (E1436 fatia 1, 12/12): a linha do porquê do mockup e1436.
      await expect(p.getByTestId("cadastro-busca-endereco")).toHaveValue("Rua Santos Dumont, 100");
      // E1432 (mockup aprovado; substitui a decisão do #4433 de mostrar "Uberlândia (MG)"): a cidade só com a cidade, a UF no campo Estado.
      await expect(p.getByTestId("cadastro-cidade")).toHaveValue("Uberlândia");
      const mapa = p.getByTestId("v2-mapa");
      await expect(mapa).toBeVisible();
      await expect(p.getByTestId("cadastro-estado")).toHaveValue("MG");
      await expect(mapa).toContainText("O pino está no lugar certo? Se não estiver, arraste o pino até a porta do imóvel.");
      // O mapa do real (Leaflet, com o pino arrastável) dentro da caixa do desenho, depois da cidade.
      await expect(mapa.getByTestId("endereco-mapa")).toBeVisible({ timeout: 20_000 });
      await expect(mapa.locator(".leaflet-marker-draggable")).toHaveCount(1, { timeout: 20_000 });
      const m = (await mapa.boundingBox())!;
      expect(m.y, "o mapa depois dos campos").toBeGreaterThan((await p.getByTestId("cadastro-cidade").boundingBox())!.y);
      expect(m.height, "o mapa tem altura").toBeGreaterThan(120);
      for (const saiu of ["endereco-resumo", "mapa-bairro", "endereco-privacidade", "endereco-confira", "endereco-etiquetas"]) await expect(p.getByTestId(saiu), saiu).toHaveCount(0);
      await expect(p.locator("main")).not.toContainText(/h[oó]spede|reserva|temporada/i);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      const continuar = p.getByTestId("cadastro-continuar");
      await continuar.scrollIntoViewIfNeeded();
      const livre = await continuar.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!topo && (topo === el || el.contains(topo));
      });
      expect(livre, "nada fixo por cima do Continuar").toBe(true);
      await mapa.scrollIntoViewIfNeeded();
      await p.waitForTimeout(800);
      await p.screenshot({ path: `${SAIDA}/t435-endereco-${w}.png`, fullPage: w === 390 });
      await p.context().close();
    });
  }

  for (const w of [390, 1280]) {
    test(`E104 a ${w} px: Passo 3 só endereço, direto sobre o fundo (sem o cartão branco); nenhum exemplo nos campos`, async ({ browser }) => {
      const p = await abrir(w, browser);
      // Só endereço: nada de IA, quem opera, identidade, documento do imóvel nem importar.
      // E1328 (etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão do desenho aprovado (etapa-revisar, com
      // "Quem opera o imóvel?" e o documento em revisao-documento) no lugar do cartão "Antes de publicar".
      // E1328 (etapa D — Passo 1): a linha "atalhos-passo1" deu lugar aos grupos fechados do Passo 1 (importar e pedir
      // ajuda); são eles que não podem aparecer no Passo 3.
      for (const fora of ["cartao-ia", "v2-grupo-importar", "v2-grupo-ajuda", "documento-vinculo", "documento-operacao", "etapa-identidade", "etapa-revisar", "v2-revisao-operacao", "revisao-documento"]) {
        await expect(p.getByTestId(fora), fora).toHaveCount(0);
      }
      for (const texto of ["Deixe a IA preencher o anúncio para você", "Quem opera este imóvel?", "Quem opera o imóvel?", "Confirme sua identidade", "Já tem anúncio em outro site?"]) {
        await expect(p.getByText(texto), texto).toHaveCount(0);
      }
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 3): sem o cartão branco do E104 — o passo direto sobre o fundo clean
      // (#f7f7f7, E166) da moldura, como no desenho aprovado; sem o nome do bairro por cima do mapa (o zoom fica livre).
      const coluna = p.getByTestId("novo-coluna-form");
      expect(await coluna.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
      expect(await p.getByTestId("moldura-assistente").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(247, 247, 247)");
      await expect(p.getByTestId("mapa-bairro-nome")).toHaveCount(0);
      // Nenhum exemplo dentro dos campos (o desenho não tem nenhum; o Complemento, então, não supõe o tipo do imóvel).
      await expect(p.getByTestId("etapa-onde-fica").locator("input[placeholder]")).toHaveCount(0);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(800);
      await p.screenshot({ path: `${SAIDA}/t435-e104-passo3-${w}.png`, fullPage: true });
      await p.getByTestId("v2-mapa").scrollIntoViewIfNeeded();
      await p.waitForTimeout(500);
      await p.getByTestId("v2-mapa").screenshot({ path: `${SAIDA}/t435-e104-mapa-${w}.png` });
      // O que saiu do Passo 3 continua no cadastro: na Revisão.
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem o cartão "Antes de publicar"
      // em acordeão — "Quem opera o imóvel?" e o documento do imóvel ficam sempre à vista na Revisão; verificar a
      // identidade é o grupo fechado "Verificar a identidade" (opcional), que se abre no <summary>.
      const url = new URL(p.url());
      // Asserção alterada (E1436 fatia 1, 11/12): o que saiu do Passo 3 (quem opera, o documento e verificar a identidade) mora agora na etapa 9, Documentos e confiança, e não na Revisão.
      url.searchParams.set("etapa", "documentos");
      await p.goto(url.pathname + url.search, { waitUntil: "domcontentloaded" });
      const antes = p.getByTestId("etapa-documentos");
      await expect(antes).toBeVisible({ timeout: 30_000 });
      await abrirSecoesPasso10(p);
      await expect(antes.getByTestId("v2-revisao-operacao")).toContainText("Quem opera o imóvel?");
      await expect(antes.getByTestId("revisao-documento").getByTestId("documento-vinculo")).toBeVisible();
      const grupoIdentidade = antes.getByTestId("v2-grupo-identidade");
      await expect(grupoIdentidade).toContainText("Verificar a identidade");
      await grupoIdentidade.locator(":scope > summary").click();
      await expect(grupoIdentidade).toHaveAttribute("open", "");
      await expect(grupoIdentidade.getByTestId("etapa-identidade")).toBeVisible();
      // Asserção alterada (E1436 fatia 1, 11/12): o bloco da etapa 9 é v2-documentos (o "Antes de publicar" da Revisão ficou só com o aceite).
      await antes.getByTestId("v2-documentos").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t435-e104-antes-de-publicar-${w}.png`, fullPage: false });
      await p.context().close();
    });
  }

  test("2. a 390 px, sem a rua: o mapa sai, a caixa fica com a linha do pino", async ({ browser }) => {
    const p = await abrir(390, browser);
    await expect(p.getByTestId("endereco-mapa")).toBeVisible({ timeout: 20_000 });
    await p.getByTestId("cadastro-rua").fill("");
    await expect(p.getByTestId("endereco-mapa")).toHaveCount(0);
    // Asserção alterada (Grupo C do laboratório, #4843 / ORDEM-DUET-2136, 17/12): sem mapa, a caixa declara o estado ao leitor
    // de ecrã (role="status", sr-only) antes da linha do pino; o desenho não muda. A caixa tem exatamente estas duas linhas.
    await expect(p.getByTestId("v2-mapa").locator(":scope > *")).toHaveText([
      "O mapa aparece quando a rua e a cidade estiverem preenchidas.",
      "O pino está no lugar certo? Se não estiver, arraste o pino até a porta do imóvel.",
    ]);
    await expect(p.getByTestId("v2-mapa").getByRole("status")).toHaveText("O mapa aparece quando a rua e a cidade estiverem preenchidas.");
    await p.context().close();
  });
});
