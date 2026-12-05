import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";

/*
  T2123 — E614 @E614: o "N% pronto" do rascunho anda com o que o dono faz. E1328 (etapa C) + decisão do Gerente: no
  assistente, o número mora na prévia do anúncio, e o cartão de Meus imóveis lê o MESMO número (função única).
  Regra decidida (E614; unitário e614-percentual.test.ts): o preço sugerido, a garantia e o período padrão NÃO contam no
  número só por estarem preenchidos. Contam quando o dono os confirma: o "Continuar" do Passo 8 confirma o preço e a
  garantia, e eles ficam gravados no rascunho (draft_data.confirmados).
  Rascunho com preço, caução e período preenchidos, ainda sem nada confirmado:
    1. no Passo 8, o "N% pronto" é P0, e reabrir o passo não muda o número (entrar não conta como fazer);
    2. o "Continuar" leva ao Passo 9 com P1 > P0, e o rascunho grava "preco" e "garantia" como confirmados;
    3. reaberto o Passo 8, o número segue P1 (vem do rascunho, não da tela).
  390 e 1280 px.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2123.${sufixo}@lab.vivanomads.test`, nome: "Paulo Percentual", role: "owner" as const };
const ids: Record<string, string> = {};
/*
  Segunda mordida da Pista 3 (05/12): com o draft_data só com as chaves do passo 8, o cartão dizia 64% e o assistente 29%.
  Medem coisas diferentes: o cartão sobrepõe o draft_data às colunas (chave ausente = a coluna, E556) e a linha de
  criarImovelPronto tem descrição, tipo de entrada, 300 Mbps e a declaração das câmeras; o assistente carrega o formulário
  só do draft_data. Provado em src/lib/cadastro-v2/e1328-t2123-numero.test.ts. O rascunho daqui passa a ser o que o
  assistente grava: as mesmas chaves, com os valores da linha e as três respostas (quem opera, disponibilidade, consumo)
  ainda por dar.
*/
const DESCRICAO_DA_LINHA = "Imóvel de teste do laboratório: mobiliado, com home office, internet e cozinha completa. Pronto para morar.";
const DADOS = {
  propertyType: "apartamento", bedrooms: "2", bathrooms: "1", areaM2: "58", neighborhood: "Santa Mônica",
  minPeriod: "30", monthlyPrice: "3200", garantias: { caucao_avista: true, caucao_parcelada: false, seguro_fianca: false },
  confirmados: [],
  description: DESCRICAO_DA_LINHA, tipoEntrada: "porteiro", internetMbps: "300", privacidade: { semCamerasInterior: true },
  ownershipType: null, availableFrom: "", utilitiesMode: null, utilitiesEstimate: 0, manualProximities: [],
};

/**
 * E1328 (Cadastro v2, etapa C) + decisão do Gerente (mordida da Pista 3, 05/12): o assistente e o cartão de Meus
 * imóveis leem o MESMO número, da mesma função única das pendências (pendenciasParaPublicar). No assistente, o número
 * mora na prévia do anúncio (coluna fixa a 1280; a 390, a folha do "Ver prévia").
 */
async function prontoNoAssistente(page: Page, largura: number): Promise<number> {
  const ler = async (onde: ReturnType<Page["getByTestId"]>) => {
    const pct = onde.getByTestId("previa-pct");
    await expect(pct).toHaveText(/^\d+%$/, { timeout: 20_000 });
    return parseInt((await pct.textContent()) ?? "", 10);
  };
  if (largura >= 1024) return ler(page.getByTestId("novo-resumo"));
  await page.getByTestId("v2-ver-previa").click();
  const folha = page.getByTestId("v2-folha-previa");
  const n = await ler(folha);
  await page.keyboard.press("Escape");
  await expect(folha).toHaveCount(0);
  return n;
}

/** O número do cartão do rascunho em Meus imóveis (a mesma prontidão, lida no servidor). */
async function prontoNoCartao(page: Page): Promise<number> {
  await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
  const pct = page.getByTestId("cartao-pct");
  await expect(pct).toHaveCount(1, { timeout: 20_000 });
  await expect(pct).toHaveText(/^\d+%$/, { timeout: 20_000 });
  return parseInt((await pct.textContent()) ?? "", 10);
}

async function abrir(page: Page, id: string, passo: "preco" | "disponibilidade") {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=${passo}`, { waitUntil: "domcontentloaded" });
  await noPasso(page, passo, 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

test.describe("T2123 — E614: o N% pronto sobe quando o dono confirma, não ao entrar no passo @E614", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — Passo 8: entrar não muda o número; Continuar confirma preço e garantia e o número sobe`, async ({ browser }) => {
      const id = await prepararRascunho(ids.dono, `Rascunho T2123 ${largura} ${sufixo}`, DADOS, 8);
      const contexto = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      const page = await entrarNaPagina(await contexto.newPage(), dono.email, senha);

      // 1. entrar no Passo 8 (duas vezes) não muda o número; o cartão de Meus imóveis diz o mesmo
      await abrir(page, id, "preco");
      const p0 = await prontoNoAssistente(page, largura);
      await abrir(page, id, "preco");
      expect(await prontoNoAssistente(page, largura), "reabrir o Passo 8 sem fazer nada não mexe no número").toBe(p0);
      expect(await prontoNoCartao(page), "antes de confirmar, o cartão de Meus imóveis diz o mesmo número do assistente").toBe(p0);

      // 2. Continuar confirma preço e garantia: o rascunho grava a confirmação e o número sobe — nos dois lados
      await abrir(page, id, "preco");
      await page.getByTestId("cadastro-continuar").click();
      await noPasso(page, "disponibilidade", 30_000);
      await expect
        .poll(async () => {
          const { data } = await adm().from("properties").select("draft_data").eq("id", id).single();
          return ((data?.draft_data as { confirmados?: string[] } | null)?.confirmados ?? []).slice().sort().join(",");
        }, { timeout: 15_000, message: "o rascunho grava preco e garantia como confirmados" })
        .toContain("garantia,preco");
      const p1 = await prontoNoAssistente(page, largura);
      expect(p1, `Continuar no Passo 8 faz o número subir (${p0}% → ${p1}%)`).toBeGreaterThan(p0);
      expect(await prontoNoCartao(page), "depois de confirmar, o cartão de Meus imóveis lê o mesmo número do assistente").toBe(p1);

      // 3. reaberto o Passo 8, o número vem do rascunho
      await abrir(page, id, "preco");
      expect(await prontoNoAssistente(page, largura), "reaberto, o Passo 8 mostra o número já confirmado").toBe(p1);

      await contexto.close();
      await adm().from("properties").delete().eq("id", id);
    });
  }
});
