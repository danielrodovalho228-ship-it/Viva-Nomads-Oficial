import { mkdirSync, writeFileSync } from "node:fs";
import { test, expect, type Page, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo, aceitarTermoIaSePreciso } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { TAMANHOS } from "../fixtures/varredura";
import { CLASSES, escutarImagens, varrerPagina, type Classe } from "../fixtures/varredura-pagina";
import { emDiasBR } from "../fixtures/rascunho-cadastro";

/*
  T665 — BLOCO 65 (Pista C, 29/10): o Passo 10 do E251 (#1544, duas colunas). A t653 (Pista A) prova o desenho; aqui
  entra o que ela não cobre:
   1–2. (1280 e 390) o acordeão abre E fecha no toque; o motivo do "Publicar anúncio" travado leva ao que falta —
        "Falta: aceite do termo da IA" desce até o aceite; "Falta: declarações do imóvel…" REABRE a seção das
        declarações (fechada antes) e desce até ela. É a promessa do cabeçalho da t653 ("tocar no motivo abre o que
        falta"), que nenhum teste tocava. E1328 (decisão de 06/12): sem acordeão (os blocos sempre à vista); o aceite e
        as declarações são itens da lista; o motivo que se toca é só do telemóvel (no computador, texto no rodapé).
   3. Varredura da página inteira (protocolo do bloco 21, t385): seis classes, carregamento real de cada imagem, 390 e
      1280 px — o Passo 10 travado e, a 390, com a prévia aberta.
  Sem publicar. Cada teste com o seu rascunho (o rascunho se salva sozinho). Só no laboratório.
*/
const SAIDA = "tests/laboratorio/saida/varredura-bloco65";
const FOTOS_LOCAIS = ["sala", "quarto", "cozinha", "banheiro", "fachada", "sala", "quarto", "cozinha"];
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t665.${sufixo}@lab.vivanomads.test`, nome: "Rui Bloco Sessenta e Cinco", role: "owner" as const };
const ids: { dono?: string; rascunho: Record<string, string> } = { rascunho: {} };

/** O mesmo rascunho pronto para a Revisão da t653 (só falta o aceite do termo da IA). */
async function rascunhoNaRevisao(nome: string): Promise<string> {
  const id = await criarImovelPronto(ids.dono!, `Studio no Centro ${nome} ${sufixo}`);
  const fotos = FOTOS_LOCAIS.map((n, i) => ({ id: `lab-${i}`, url: `/images/imoveis/placeholder-imovel-${n}.webp`, name: "", path: `${ids.dono}/${id}-${i}.webp`, demo: false }));
  const { error } = await adm()
    .from("properties")
    .update({
      draft_data: {
        title: `Studio no Centro ${nome} ${sufixo}`,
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
    .eq("id", id);
  if (error) throw error;
  const { error: eQual } = await adm()
    .from("qualification_checklists")
    .update({ document_path: `${ids.dono}/${id}-documento.png`, formulario: { versao: 1, elig: { furnished: true, accepts30days: true, iptuOk: true, habitable: true, isOwnerOrAgent: true, condoAllows: "yes" } } })
    .eq("property_id", id);
  if (eQual) throw eQual;
  return id;
}

async function abrir(browser: Browser, largura: number, imovel: string): Promise<Page> {
  const p = await entrar(browser, dono.email, senha);
  await p.setViewportSize({ width: largura, height: largura === 1280 ? 900 : 844 });
  await p.goto(`/dashboard/imoveis/novo?draft=${imovel}&etapa=revisao`, { waitUntil: "domcontentloaded" });
  await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
  await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return p;
}

/** O elemento está (pelo menos em parte) dentro da janela visível. */
const naTela = (p: Page, testid: string) =>
  p.getByTestId(testid).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  });

test.describe("T665 — bloco 65: Passo 10 (E251 → E1328) — blocos à vista, motivo que leva ao que falta e varredura", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "default", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  test.beforeAll(async ({}, info) => {
    if (info.project.name !== "chromium") return;
    test.setTimeout(180_000);
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    for (const nome of ["m1280", "m390", "v1280", "v390"]) ids.rascunho[nome] = await rascunhoNaRevisao(nome);
  });
  test.afterAll(async ({}, info) => {
    if (info.project.name !== "chromium") return;
    await apagarContas([ids.dono]);
  });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (as larguras saem dentro do teste)");
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — os blocos à vista; o motivo leva ao aceite e às declarações`, async ({ browser }) => {
      const p = await abrir(browser, largura, ids.rascunho[`m${largura}`]);
      const telemovel = largura < 640;
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem acordeão — quem opera, a
      // identidade, as declarações e o "Antes de publicar" ficam sempre à vista (nada abre nem fecha no toque).
      // Asserção alterada (E1436 fatia 1, 12/12): quem opera, a identidade e as declarações saem da revisão para a etapa 9,
      // Documentos e confiança; na revisão fica o "Antes de publicar" com o aceite.
      await expect(p.getByTestId("v2-revisao-antes")).toBeVisible();
      await expect(p.getByTestId("etapa-revisar").getByTestId("v2-revisao-declaracoes")).toHaveCount(0);
      await expect(p.getByTestId("antes-secao-declaracoes-abrir")).toHaveCount(0);
      await expect(p.getByTestId("etapa-revisar").locator("[data-aberta]")).toHaveCount(0);

      // Motivo 1: falta o aceite → tocar desce até o aceite.
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o aceite do termo da IA é item da
      // lista (Passo 10), então o motivo só conta ("Falta 1 item…") em vez de nomeá-lo; o item está na lista, sem "Resolver".
      const titulo = p.locator("#falta-titulo");
      // Asserção alterada (etapa 10, 11/12): o título da lista é "Para publicar, falta: N".
      await expect(titulo).toHaveText("Para publicar, falta: 1");
      const lista = p.getByTestId("v2-revisao-falta");
      await expect(lista.locator('[data-testid^="v2-revisao-passo-"]')).toHaveCount(1);
      await expect(lista.getByTestId("v2-revisao-passo-10")).toContainText("Aceite do termo da IA");
      await expect(p.getByTestId("v2-revisao-antes").getByTestId("aceite-ia")).toBeVisible();
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): o motivo mora no rodapé, ao lado do
      // "Publicar anúncio" (v2-publicar-motivo-rodape, só texto) no computador; o motivo que se toca (v2-publicar-motivo)
      // é só do telemóvel (<640 px), logo acima do rodapé. No computador a Revisão inteira já está à vista.
      const motivo = p.getByTestId(telemovel ? "v2-publicar-motivo" : "v2-publicar-motivo-rodape");
      // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
      await expect(motivo).toHaveText("Resolva o item acima para publicar.");
      await expect(p.getByTestId(telemovel ? "v2-publicar-motivo-rodape" : "v2-publicar-motivo")).toBeHidden();
      if (telemovel) {
        await p.evaluate(() => window.scrollTo(0, 0));
        await motivo.click();
        await expect.poll(() => naTela(p, "aceite-ia"), { message: `@${largura}: o aceite aparece depois do toque no motivo`, timeout: 5_000 }).toBe(true);
      }

      // Motivo 2: com o aceite e a convenção "Não", falta a declaração → o motivo conta sem repetir o item (E260).
      // Asserção alterada (E1436 fatia 1, 12/12): as declarações moram na etapa 9; vai-se lá pelo índice do topo (sem
      // recarregar) e o "Continuar" volta à revisão; o item fica no grupo do Passo 9, com o "Resolver" que leva à etapa 9.
      await aceitarTermoIaSePreciso(p);
      await p.getByTestId("v2-topo-passo-9").click();
      await noPasso(p, "documentos", 30_000);
      const decl = p.getByTestId("v2-revisao-declaracoes");
      await decl.getByTestId("convencao-no").click();
      await expect(decl.getByTestId("v2-declaracao-iptu")).toBeVisible();
      await expect(decl.getByTestId("v2-declaracao-habitavel")).toBeVisible();
      await p.getByTestId("cadastro-continuar").click();
      await noPasso(p, "revisao", 30_000);
      // Asserção alterada (cadastro v2 lote 2, 11/12): o texto aprovado do protótipo (REVISAO.publicarMotivo).
      await expect(motivo).toHaveText("Resolva o item acima para publicar.");
      // Asserção alterada (etapa 10, 11/12): o título da lista é "Para publicar, falta: N".
      await expect(titulo).toHaveText("Para publicar, falta: 1");
      await expect(lista.getByTestId("v2-revisao-passo-1")).toHaveCount(0);
      await expect(lista.locator('[data-testid^="v2-revisao-passo-"]')).toHaveCount(1);
      await expect(lista.getByTestId("v2-revisao-passo-9")).toContainText("Declarações do imóvel");
      await expect(lista.getByTestId("v2-revisao-passo-9")).not.toContainText("Aceite do termo da IA");
      await expect(lista.getByTestId("conferencia-resolver-documentos")).toBeVisible();
      await p.screenshot({ path: `tests/laboratorio/saida/t665-motivo-declaracoes-${largura}.png` });
      await p.context().close();
    });
  }

  test("varredura: o Passo 10 travado (390 e 1280) e, a 390, com a prévia aberta — as seis classes, rolando a página inteira", async ({ browser }) => {
    mkdirSync(SAIDA, { recursive: true });
    const relatorio: Record<string, Record<string, string[]>> = {};
    const estados: { nome: string; largura: number; previa?: boolean }[] = [
      ...TAMANHOS.map((t) => ({ nome: `travado-${t.nome}`, largura: t.width })),
      { nome: "previa-aberta-390", largura: 390, previa: true },
    ];
    for (const e of estados) {
      const p = await abrir(browser, e.largura, ids.rascunho[e.largura === 1280 ? "v1280" : "v390"]);
      try {
        const respostas = escutarImagens(p);
        await p.reload({ waitUntil: "domcontentloaded" });
        await p.getByTestId("etapa-revisar").waitFor({ timeout: 30_000 });
        if (e.previa) {
          // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): sem a prévia recolhida dentro
          // da Revisão — no telemóvel a prévia é a folha do "Ver prévia", a mesma dos outros passos.
          await p.getByTestId("previa-ver-passo").getByTestId("v2-ver-previa").click();
          await expect(p.getByTestId("v2-folha-previa").getByTestId("previa-anuncio")).toBeVisible();
        }
        await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        const achados = await varrerPagina(p, respostas);
        for (const classe of Object.keys(CLASSES) as Classe[]) {
          await test.step(`${classe} — ${e.nome}`, async () => {
            for (const a of achados[classe]) console.log(`VARREDURA|${classe}|${e.nome}|proprietário|/dashboard/imoveis/novo?etapa=revisao|${a}`);
            expect.soft(achados[classe], `Passo 10 ${e.nome} — ${classe}: ${CLASSES[classe]}`).toEqual([]);
          });
        }
        await p.screenshot({ path: `${SAIDA}/passo10-${e.nome}.png`, fullPage: true }).catch(() => {});
        relatorio[e.nome] = achados;
      } finally {
        await p.context().close();
      }
    }
    writeFileSync(`${SAIDA}/passo10.json`, JSON.stringify(relatorio, null, 2));
  });
});
