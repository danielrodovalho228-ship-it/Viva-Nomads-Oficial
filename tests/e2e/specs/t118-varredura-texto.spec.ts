import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, fotosReais, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { achadoTamanhoDescription, achadosNasMetas, achadosNoTexto, rotaVarreLeis, rotaVarreTermos, rotaVarreVocabulario, semTabelaComparativa } from "../../../src/lib/varredura-texto";

/**
 * T118 — VARREDURA DE TEXTO (ordem 0569d129, item 6). Percorre as rotas públicas do sitemap e as telas do
 * inquilino e do proprietário a 390 px e FALHA se aparecer termo proibido (aluguel, comissão, vistoria,
 * corretagem, intermediação, temporada, art. 48), código de status cru (pendente_aceite), data ISO,
 * UUID inteiro ou "undefined/null/NaN". /termos, /privacidade e contratos (parecer jurídico) ficam fora só
 * da parte de termos. Admin fica de fora (2FA). Todos os achados saem juntos (expect.soft).
 * E1119 (ORDEM-DUET-512): exceção nomeada e estreita para a frase da regra da caução ("aluguel" só dentro dela, lida
 * da fonte src/lib/caucao-regra.ts) — mora em achadosNoTexto (src/lib/varredura-texto.ts, semFraseDaCaucao).
 */
/**
 * E1778 (ORDEM-DUET-1778): exceção nomeada e estreita ao limite de 155 caracteres da description (ordem 49c2dbef). O
 * texto da /buscar em pré-lançamento é o do coordenador (lote de textos de 03/12, E1297-c, PR 4327) e tem 189
 * caracteres. Só ESTE literal passa; qualquer outra description acima de 155 (inclusive outra redação da /buscar) cai.
 */
const DESCRICAO_BUSCAR_APROVADA_E1297C =
  "Plataforma em pré-lançamento: vitrine de imóveis mobiliados de 30 a 180 dias. Os anúncios de exemplo vêm marcados no cartão. Filtre por cidade, preço, quartos e pelo selo Pronto para Morar.";
const senha = novaSenha();
const sufixo = novoSufixo();
const inq = { email: `inq.txt.${sufixo}@lab.vivanomads.test`, nome: "Tânia Texto Inquilina", role: "tenant" as const };
const dono = { email: `dono.txt.${sufixo}@lab.vivanomads.test`, nome: "Túlio Texto Dono", role: "owner" as const };
const ids: { inq?: string; dono?: string; imovel?: string } = {};

const TELAS_LOGADAS = [
  "/dashboard",
  "/dashboard/mensagens",
  "/dashboard/candidaturas",
  "/dashboard/pedidos",
  "/dashboard/garantias",
  "/dashboard/locacoes",
  "/dashboard/contratos",
  "/dashboard/reembolsos",
  "/dashboard/solicitacoes",
  "/dashboard/simulador",
  "/dashboard/conta",
  "/dashboard/imoveis",
  "/dashboard/leads",
  "/dashboard/ferramentas",
  "/dashboard/viabilidade",
  "/dashboard/roi-imovel",
];

async function textoDaTela(page: Page, rota: string, esperado404 = false): Promise<string[]> {
  try {
    const resp = await page.goto(rota, { waitUntil: "networkidle", timeout: 40_000 });
    const status = resp?.status() ?? 0;
    // A rota inexistente de propósito TEM de dar 404 (a página "não encontrada" também é varrida); qualquer outra, não.
    if (esperado404 ? status !== 404 : status >= 400) return [`HTTP ${status}`];
    // Exceção: texto da tabela comparativa (src/config/compare-precos.ts) é intocável e sai da varredura.
    const texto = semTabelaComparativa(await page.locator("body").innerText());
    const opcoes = { termos: rotaVarreTermos(rota), vocabulario: rotaVarreVocabulario(rota), leis: rotaVarreLeis(rota) };
    const metas = await page.evaluate(() =>
      ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]', 'meta[name="twitter:title"]', 'meta[name="twitter:description"]']
        .map((q) => document.querySelector(q)?.getAttribute("content") ?? ""),
    );
    return [...achadosNoTexto(texto, opcoes), ...achadosNasMetas(metas, opcoes), ...achadoTamanhoDescription(metas[0] === DESCRICAO_BUSCAR_APROVADA_E1297C ? "" : metas[0])];
  } catch (e) {
    return [`não abriu: ${String(e).slice(0, 160)}`];
  }
}

test.describe("T118 — Varredura de texto", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeAll(async () => {
    ids.inq = await criarConta(inq, senha);
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio do texto ${sufixo}`, { ativo: true });
    await fotosReais(ids.imovel, ids.dono);
  });

  test.afterAll(async () => {
    await apagarContas([ids.inq, ids.dono]);
  });

  test("visitante: rotas públicas do sitemap sem texto proibido", async ({ page, request }) => {
    test.setTimeout(600_000);
    const xml = await (await request.get("/sitemap.xml")).text();
    const rotas = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];
    expect(rotas.length, "o sitemap lista rotas").toBeGreaterThan(10);
    for (const rota of rotas) {
      expect.soft(await textoDaTela(page, rota), rota).toEqual([]);
    }
    expect.soft(await textoDaTela(page, "/404-inexistente-t118", true), "/404-inexistente-t118").toEqual([]);
  });

  for (const [nome, conta, extra] of [
    ["inquilino", inq, [] as string[]],
    ["proprietário", dono, () => [`/dashboard/imoveis/novo`, `/dashboard/imoveis/${ids.imovel}/editar`]],
  ] as const) {
    test(`${nome}: telas do painel sem texto proibido`, async ({ browser }) => {
      test.setTimeout(600_000);
      const page = await entrar(browser, conta.email, senha);
      const mais = typeof extra === "function" ? extra() : extra;
      for (const rota of [...TELAS_LOGADAS, ...mais]) {
        expect.soft(await textoDaTela(page, rota), rota).toEqual([]);
      }
      await page.context().close();
    });
  }
});
