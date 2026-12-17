// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, aceitarTermoIaSePreciso, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, aprovarPelaCentral } from "../fixtures/laboratorio";
import { prontidaoDoImovel } from "../../../src/lib/anuncio/prontidao-servidor";
import { noPasso, naParteComodidades } from "../fixtures/cadastro";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/*
  T400 — E102-B: "Não tem internet" na chácara/sítio. Só no laboratório.
   1. Salvar rascunho com "Não tem internet": a opção existe, o rascunho guarda (cadastro e editor) e o tipo de internet
      conta como respondido.
   2. Publicar barrado com o motivo do padrão mínimo, na revisão e no "Falta resolver" (e em Meus imóveis, pelo
      servidor); o Passo 5 mostra "Sem internet no imóvel" no lugar do campo de velocidade, e os Mbps vazios não viram
      um segundo motivo.
   3. Trocar para "Fibra": o campo de velocidade volta a ser pedido; com a velocidade informada, publica.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.e102.${sufixo}@lab.vivanomads.test`, nome: "Nina Sítio", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};
const TITULO = `Chácara Sem Internet ${sufixo}`;
const PONTO = { lat: -18.95, lng: -48.4 };
const MOTIVO = 'Internet: o padrão mínimo da Viva exige internet no imóvel (item "Internet informada" do Essencial).';

const lerRascunho = async () => {
  const { data } = await adm().from("properties").select("status, internet_mbps, draft_data, detalhes_anuncio").eq("id", ids.imovel!).single();
  return data as { status: string; internet_mbps: number | null; draft_data: { chacara?: { internet?: string }; internetMbps?: string } | null; detalhes_anuncio: { chacara?: { internet?: string } } | null };
};

async function abrirCadastro(page: Page, etapa: "detalhes" | "comodidades" | "revisao") {
  await page.goto(`/dashboard/imoveis/novo?draft=${ids.imovel}&etapa=${etapa}`, { waitUntil: "domcontentloaded" });
  await noPasso(page, etapa, 30_000);
}

test.describe("T400 — E102-B: chácara/sítio sem internet", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { semInternet: true });
    // As 8 fotos que criarImovelPronto subiu (o Publicar sincroniza as fotos do rascunho com o armazenamento).
    const fotos = Array.from({ length: 8 }, (_, i) => {
      const caminho = `${ids.dono}/${ids.imovel}-${i}.png`;
      return { id: `lab-${i}`, url: `https://lab.vivanomads.test/storage/v1/object/public/property-photos/${caminho}`, name: "", path: caminho, demo: false };
    });
    const { error } = await adm()
      .from("properties")
      .update({
        property_type: "chacara",
        detalhes_anuncio: { chacara: { acesso: "terra", internet: "radio", pontoMarcado: true } },
        draft_data: {
          title: TITULO,
          description: "Casa de chácara mobiliada, com home office, cozinha completa e varanda. Pronta para morar por temporada.",
          propertyType: "chacara",
          chacara: { acesso: "terra", internet: "radio", ponto: PONTO },
          amenityKeys: { internet_fibra: true },
          tipoEntrada: "porteiro",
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
      .eq("id", ids.imovel);
    if (error) throw error;
    const { error: eQual } = await adm()
      .from("qualification_checklists")
      .update({ document_path: `${ids.dono}/${ids.imovel}-documento.png`, formulario: { versao: 1, elig: { furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, condoAllows: "yes" } } })
      .eq("property_id", ids.imovel!);
    if (eQual) throw eQual;
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("1. salvar rascunho com 'Não tem internet' (cadastro e editor)", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    // Cadastro: a opção existe e o rascunho guarda sozinho.
    await abrirCadastro(page, "detalhes");
    const campos = page.getByTestId("campos-chacara");
    await expect(campos.getByTestId("chacara-internet-nao_tem")).toBeVisible({ timeout: 20_000 });
    await expect(campos.getByTestId("chacara-internet-nao_tem")).toHaveText("Não tem internet");
    await campos.getByTestId("chacara-internet-nao_tem").check();
    // Resposta válida: o tipo de internet conta como respondido.
    await expect(campos).toHaveAttribute("data-falta", "");
    await expect.poll(async () => (await lerRascunho()).draft_data?.chacara?.internet, { timeout: 30_000 }).toBe("nao_tem");

    // Editor: a mesma resposta vai para o anúncio (o servidor aceita "nao_tem").
    await page.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "domcontentloaded" });
    const secao = page.getByTestId("secao-detalhes-anuncio");
    await expect(secao).toBeVisible({ timeout: 30_000 });
    if ((await secao.getAttribute("data-aberta")) !== "true") await secao.locator("button").first().click();
    await secao.getByTestId("campos-chacara").getByTestId("chacara-internet-nao_tem").check({ timeout: 20_000 });
    await secao.getByRole("button", { name: "Salvar seção" }).click();
    await expect.poll(async () => (await lerRascunho()).detalhes_anuncio?.chacara?.internet, { timeout: 30_000 }).toBe("nao_tem");
    expect((await lerRascunho()).status).toBe("draft");
    await page.context().close();
  });

  test("2. publicar barrado pelo padrão mínimo, com o motivo certo; o Passo 5 não pede a velocidade", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    // Passo 5: "Sem internet no imóvel" no lugar do campo de velocidade (mesmo com "Internet fibra" marcada).
    await abrirCadastro(page, "comodidades");
    // MUDANÇA DECLARADA (E1328, etapa D — regra W-1): a internet mora na 5.2, ao lado do padrão mínimo.
    await naParteComodidades(page, 2);
    const bloco = page.getByTestId("v2-obrigatorios");
    await expect(bloco.getByTestId("sem-internet-imovel")).toHaveText("Sem internet no imóvel", { timeout: 20_000 });
    await expect(bloco.getByLabel("Velocidade da internet em Mbps")).toHaveCount(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t400-2-passo5-sem-internet.png", fullPage: true });

    // Revisão: o motivo na lista e no "Falta resolver"; nada de "Velocidade da internet"; Publicar travado.
    await abrirCadastro(page, "revisao");
    await aceitarTermoIaSePreciso(page);
    // A lista do que falta: o motivo segura o passo Detalhes (onde se troca a resposta), não as Comodidades.
    // E1328 (etapa D — Passo 10): um grupo por passo com pendência (v2-revisao-passo-N), na frase da prontidão; o passo
    // sem pendência não aparece (já não há linha "feita" com data-ok/data-itens).
    const detalhes = page.getByTestId("v2-revisao-passo-4");
    await expect(detalhes).toBeVisible({ timeout: 20_000 });
    await expect(detalhes).toContainText("4. Detalhes");
    await expect(detalhes).toContainText(MOTIVO);
    // Asserção alterada (E1436 fatia 1, 12/12): Detalhes e comodidades são um passo só (o 4); o motivo aparece uma vez.
    await expect(page.getByTestId("v2-revisao-falta").locator("li li").filter({ hasText: MOTIVO }), "o motivo uma vez só").toHaveCount(1);
    await expect(page.getByTestId("v2-revisao-falta")).not.toContainText("Velocidade da internet");
    // E260: o motivo do botão (no computador, no rodapé) aponta para a lista (que já diz o porquê), sem repetir o item.
    const motivo = page.getByTestId("v2-publicar-motivo-rodape");
    // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
    await expect(motivo).toContainText("acima para publicar", { timeout: 20_000 });
    await expect(motivo).not.toContainText("Internet");
    await expect(page.getByTestId("publicar-falta")).toHaveCount(0);
    await expect(page.locator('[data-testid="publicar-anuncio"]:visible')).toBeDisabled();
    await page.screenshot({ path: "tests/laboratorio/saida/t400-2-revisao-barrado.png", fullPage: true });

    // ASSERÇÃO ALTERADA (ORDEM-DUET-2038; E1331 no PR #4379): o cartão de Meus imóveis diz QUANTO falta, nunca O QUE.
    // Antes: o motivo à letra no cartão. Agora: o cartão (prontidão do servidor) diz que falta e não está pronto, sem nomear
    // nem o motivo nem a velocidade; o motivo à letra é provado acima, no Passo 10, e no unitário internet-imovel.test.ts.
    await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    const cartao = page.getByTestId("meu-anuncio").filter({ hasText: TITULO }).getByTestId("prontidao");
    await expect(cartao).toHaveCount(1, { timeout: 30_000 });
    // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o cartão nomeia o passo que falta, não conta itens.
    await expect(cartao.getByTestId("cartao-faltam")).toHaveText(/^(Falta o passo .+|Faltam o passo .+ e mais \d+ passos?) para publicar\.$/);
    await expect(cartao).not.toContainText(MOTIVO);
    await expect(cartao).not.toContainText("Velocidade da internet");
    await page.context().close();

    // ORDEM-DUET-2070 §2: a prova de que o SERVIDOR dá a mesma razão passa do cartão para a acção de publicação, à mesma
    // força (banco real, sessão do dono). O portão da acção é `faltaParaPublicar` — createProperty e updateProperty o
    // chamam antes de gravar o status, e ele recusa com "Ainda falta para publicar: <faltam>." lido de prontidaoDoImovel.
    // O botão da tela já está travado (o cliente barra antes), por isso a mesma função corre aqui, com a sessão do dono.
    const acoes = readFileSync("src/lib/data/actions.ts", "utf8");
    expect(acoes).toMatch(/async function faltaParaPublicar\([\s\S]*?const pr = await prontidaoDoImovel\(supabase, ownerId, id\);[\s\S]*?if \(pr\.podePublicar\) return null;\s*return `Ainda falta para publicar: \$\{pr\.faltam\.join\("; "\)\}\.`;/);
    for (const [acao, chamada] of [["createProperty", "faltaParaPublicar(supabase, user.id, data.id as string)"], ["updateProperty", "faltaParaPublicar(supabase, user.id, id)"]] as const) {
      const corpo = acoes.slice(acoes.indexOf(`export async function ${acao}(`));
      const fim = corpo.indexOf("\nexport async function ", 1);
      expect(corpo.slice(0, fim), `${acao} passa pelo portão`).toContain(`const falta = await ${chamada};`);
    }
    const sessao = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await sessao.auth.signInWithPassword({ email: dono.email, password: senha });
    expect(eLogin).toBeNull();
    const pr = await prontidaoDoImovel(sessao, ids.dono!, ids.imovel!);
    expect(pr?.podePublicar, "a acção de publicação recusa").toBe(false);
    expect(pr?.faltam, "com o motivo do padrão mínimo, à letra").toContain(MOTIVO);
    expect(pr?.faltam.join("; ") ?? "", "e a velocidade vazia não vira um segundo motivo").not.toContain("Velocidade da internet");
  });

  test("3. trocar para 'Fibra': a velocidade volta a ser pedida; informada, publica", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await abrirCadastro(page, "detalhes");
    await page.getByTestId("campos-chacara").getByTestId("chacara-internet-fibra").check({ timeout: 20_000 });
    await expect.poll(async () => (await lerRascunho()).draft_data?.chacara?.internet, { timeout: 30_000 }).toBe("fibra");
    // Sem a velocidade, o campo volta a ser obrigatório; o motivo da falta de internet sai.
    await abrirCadastro(page, "revisao");
    // E1328 (etapa D — Passo 10): a velocidade volta como item do grupo do Passo 5 (v2-revisao-passo-5).
    // Asserção alterada (E1436 fatia 1, 12/12): a velocidade é item do Passo 4, Detalhes e comodidades.
    await expect(page.getByTestId("v2-revisao-passo-4")).toContainText("Velocidade da internet", { timeout: 20_000 });
    await expect(page.getByTestId("v2-revisao-falta")).not.toContainText(MOTIVO);
    await expect(page.getByTestId("v2-revisao-falta")).toContainText("Velocidade da internet");

    await abrirCadastro(page, "comodidades");
    await naParteComodidades(page, 2);
    const bloco = page.getByTestId("v2-obrigatorios");
    await expect(bloco.getByTestId("sem-internet-imovel")).toHaveCount(0);
    await bloco.getByLabel("Velocidade da internet em Mbps").fill("250");
    await expect.poll(async () => (await lerRascunho()).draft_data?.internetMbps, { timeout: 30_000 }).toBe("250");

    await abrirCadastro(page, "revisao");
    await aceitarTermoIaSePreciso(page);
    const publicar = page.locator('[data-testid="publicar-anuncio"]:visible');
    await expect(publicar).toBeEnabled({ timeout: 20_000 });
    // E1328 (etapa D — Passo 10): o motivo mora no rodapé (computador) e acima dele (telemóvel); nenhum dos dois.
    await expect(page.getByTestId("v2-publicar-motivo-rodape"), "nada mais falta para publicar").toHaveCount(0);
    await expect(page.getByTestId("v2-publicar-motivo"), "nada mais falta para publicar").toHaveCount(0);
    await expect(page.getByTestId("v2-revisao-falta").locator("#falta-titulo")).toHaveText("Tudo pronto para publicar");
    await publicar.click();
    await page.waitForURL(/\/dashboard\/imoveis$/, { timeout: 30_000 });
    // Central, fatia 1b: o anúncio novo foi para a revisão; a Central aprova e ele vai ao ar.
    await aprovarPelaCentral(ids.imovel!);
    await expect
      .poll(async () => {
        const r = await lerRascunho();
        return { status: r.status, mbps: r.internet_mbps, internet: r.detalhes_anuncio?.chacara?.internet };
      }, { timeout: 60_000 })
      .toEqual({ status: "active", mbps: 250, internet: "fibra" });
    await page.context().close();
  });
});
