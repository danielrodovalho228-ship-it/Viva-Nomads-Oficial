import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T2282 — E1346 @E1346 (ORDEM-DUET-1964 e ORDEM-DUET-1970): o Passo 8 (preço) e a sugestão da conta do W-3 — a
  mediana dos anúncios ATIVOS parecidos (mesma cidade e mesmos quartos, de preferência o mesmo bairro; pelo menos 3).
  Rascunho novo aberto no Passo 8, com a chave (cidade + quartos) posta:
    A. Uberlândia, 2 quartos, com 3 parecidos no bairro (3.000, 3.300, 3.600): o campo nasce vazio; ao lado,
       "Sugestão para imóveis parecidos: R$ 3.300" e o botão "Usar a sugestão"; o botão preenche "3.300"; o valor
       continua editável (3.450); nenhuma linha honesta.
    B. Uberlândia, N quartos com só 2 parecidos na cidade: o campo nasce vazio; a linha honesta "Ainda não há imóveis
       parecidos suficientes na região para sugerir um valor.", sem botão e sem número.
    C. Sem a chave (quartos em branco): nem número nem linha — ainda não há região para comparar.
  390 e 1280 px.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2282.${sufixo}@lab.vivanomads.test`, nome: "Paulo Preço", role: "owner" as const };
const vizinho = { email: `vizinho.t2282.${sufixo}@lab.vivanomads.test`, nome: "Vera Vizinha", role: "owner" as const };
const BAIRRO = `Bairro T2282 ${sufixo}`;
const LINHA_HONESTA = "Ainda não há imóveis parecidos suficientes na região para sugerir um valor.";
const ids: Record<string, string> = {};
const comparaveis: string[] = [];
let quartosPoucos = 0;

const BASE = { propertyType: "apartamento", bathrooms: "1", areaM2: "58", monthlyPrice: "", confirmados: [] };

async function comparavel(titulo: string, preco: number, extra: Record<string, unknown>) {
  const id = await criarImovelPronto(ids.vizinho, titulo, { ativo: true, preco });
  const { error } = await adm().from("properties").update({ city: "Uberlândia", ...extra }).eq("id", id);
  if (error) throw error;
  comparaveis.push(id);
}

async function abrirPreco(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=preco`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "preco", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

test.describe("T2282 — E1346: a sugestão do preço no Passo 8, e a linha honesta quando há poucos parecidos @E1346", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.vizinho = await criarConta(vizinho, senha);
    // A: 3 parecidos ATIVOS de 2 quartos no mesmo bairro → mediana 3.300.
    for (const [letra, preco] of [["A", 3000], ["B", 3300], ["C", 3600]] as const) {
      await comparavel(`Comparável ${letra} T2282 ${sufixo}`, preco, { bedrooms: 2, address: BAIRRO });
    }
    // B: um número de quartos sem nenhum anúncio ativo em Uberlândia no laboratório; depois, só 2 parecidos.
    for (const q of [7, 8, 9, 10, 11, 12]) {
      const { count } = await adm().from("properties").select("id", { count: "exact", head: true }).eq("status", "active").ilike("city", "Uberlândia").eq("bedrooms", q);
      if ((count ?? 0) === 0) {
        quartosPoucos = q;
        break;
      }
    }
    expect(quartosPoucos, "há um número de quartos livre no laboratório").toBeGreaterThan(0);
    for (const [letra, preco] of [["D", 5000], ["E", 5400]] as const) {
      await comparavel(`Comparável ${letra} T2282 ${sufixo}`, preco, { bedrooms: quartosPoucos, address: "Centro" });
    }
  });
  test.afterAll(async () => {
    if (comparaveis.length) await adm().from("properties").delete().in("id", comparaveis);
    await apagarContas([ids.dono, ids.vizinho]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — chave posta com ≥3: o número e o botão; com <3: a linha honesta; sem chave: nada`, async ({ browser }) => {
      const contexto = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      const page = await entrarNaPagina(await contexto.newPage(), dono.email, senha);
      const criados: string[] = [];

      // A. ≥3 parecidos (o caso (c) da ORDEM-DUET-1970): a sugestão aparece; o botão preenche; o valor fica editável.
      const a = await prepararRascunho(ids.dono, `Rascunho A T2282 ${largura} ${sufixo}`, { ...BASE, bedrooms: "2", neighborhood: BAIRRO }, 8);
      criados.push(a);
      await abrirPreco(page, a);
      await expect(page.getByTestId("preco-regiao")).toContainText(/Sugestão para imóveis parecidos: R\$\s?3\.300/, { timeout: 15_000 });
      await expect(page.getByTestId("cadastro-preco"), "nada nasce preenchido").toHaveValue("");
      await expect(page.getByTestId("preco-sem-parecidos")).toHaveCount(0);
      await page.getByTestId("usar-sugestao-preco").click();
      await expect(page.getByTestId("cadastro-preco")).toHaveValue("3.300");
      await page.getByTestId("cadastro-preco").fill("3450");
      await expect(page.getByTestId("cadastro-preco"), "o valor continua editável").toHaveValue("3.450");

      // B. <3 parecidos: a linha honesta, sem botão nem número; o campo vazio.
      const b = await prepararRascunho(ids.dono, `Rascunho B T2282 ${largura} ${sufixo}`, { ...BASE, bedrooms: String(quartosPoucos), neighborhood: "Centro" }, 8);
      criados.push(b);
      await abrirPreco(page, b);
      await expect(page.getByTestId("preco-sem-parecidos")).toHaveText(LINHA_HONESTA, { timeout: 15_000 });
      await expect(page.getByTestId("preco-regiao")).toHaveCount(0);
      await expect(page.getByTestId("usar-sugestao-preco")).toHaveCount(0);
      await expect(page.getByTestId("cadastro-preco")).toHaveValue("");

      // C. Sem a chave (quartos em branco): nem número nem linha.
      const c = await prepararRascunho(ids.dono, `Rascunho C T2282 ${largura} ${sufixo}`, { ...BASE, bedrooms: "", neighborhood: "Centro" }, 8);
      criados.push(c);
      await abrirPreco(page, c);
      await page.waitForTimeout(2_000); // a leitura da região já teria chegado (a de A e B chega bem antes)
      await expect(page.getByTestId("preco-sem-parecidos")).toHaveCount(0);
      await expect(page.getByTestId("preco-regiao")).toHaveCount(0);
      await expect(page.getByTestId("cadastro-preco")).toHaveValue("");

      await contexto.close();
      await adm().from("properties").delete().in("id", criados);
    });
  }
});
