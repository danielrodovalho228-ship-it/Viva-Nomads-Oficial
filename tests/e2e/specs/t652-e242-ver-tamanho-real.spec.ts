import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TITULO_PASSO, noPasso, type PassoCadastro } from "../fixtures/cadastro";

/*
  T652 — E242 (aprovado, parecer msg 63): o "Ver no tamanho real" sai de entre o selo e o título, em TODOS os passos.
   • Guarda: entre o selo e o título só existe o próprio título (o irmão seguinte da linha do selo é o título do passo).
   • 1280: o link fica dentro do cartão da prévia lateral, embaixo da foto, e não aparece no passo.
   • 390: o link fica no fim do conteúdo do passo, acima do rodapé.
  E1328 (Cadastro v2, etapa C), mudanças declaradas: o selo saiu (a coluna do formulário abre no título); a 390, nos
  Passos 1–9, o link mora na prévia da folha do "Ver prévia" (o último bloco do passo); no Passo 10, no fim do passo.
  MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a prévia lateral (computador) é a prévia
  inteira também no Passo 10 — sem o cartão da revisão (revisao-cartao) nem o link solto no fim do passo
  (previa-tamanho-real-passo); o Passo 10 segue a regra dos outros: a 1280 o link na prévia lateral, a 390 na folha do
  "Ver prévia".
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t652.${sufixo}@lab.vivanomads.test`, nome: "Rita Real", role: "owner" as const };
const ids: Record<string, string> = {};
const PASSOS = Object.keys(TITULO_PASSO) as PassoCadastro[];

/**
 * E1328 (etapa C): o primeiro elemento da coluna do formulário (era o irmão seguinte da linha do selo).
 * MUDANÇA DECLARADA (E1328, etapa D — Passo 5, E1325): nas três partes das Comodidades o título vem logo depois da
 * linha "Parte N de 3" (v2-sobretitulo, a moldura aprovada) — essa linha é do título, não um link; o "Ver no tamanho
 * real" continua sem lugar ali. Conta-se o elemento depois dela.
 */
const depoisDoSelo = (p: Page) =>
  p.getByTestId("novo-coluna-form").evaluate((coluna) => {
    let prox = coluna.firstElementChild as HTMLElement | null;
    if (prox?.getAttribute("data-testid") === "v2-sobretitulo") prox = prox.nextElementSibling as HTMLElement | null;
    return { testid: prox?.getAttribute("data-testid") ?? prox?.tagName ?? null, tag: prox?.tagName ?? null };
  });

test.describe("T652 — E242: 'Ver no tamanho real' fora de entre o selo e o título", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "default", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  test("1280 px: nos 10 passos, título logo depois do selo; o link no cartão da prévia, embaixo da foto", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    for (const passo of PASSOS) {
      await p.goto(`/dashboard/imoveis/novo?etapa=${passo}`, { waitUntil: "domcontentloaded" });
      await noPasso(p, passo, 30_000);
      expect((await depoisDoSelo(p)).testid, `${passo}: depois do selo`).toBe("passo-titulo");
      const cartao = "previa-anuncio";
      if (passo === "revisao") await expect(p.getByTestId("revisao-cartao"), "revisao: sem o cartão da revisão").toHaveCount(0);
      const visiveis = p.locator('[data-testid="previa-tamanho-real-abrir"]:visible');
      await expect(visiveis, `${passo}: um link visível`).toHaveCount(1);
      await expect(p.getByTestId(cartao).getByTestId("previa-tamanho-real-abrir"), `${passo}: no cartão`).toBeVisible();
      // Embaixo da foto (o bloco da foto é o irmão anterior) e acima do título do cartão.
      const ordem = await p.getByTestId(cartao).getByTestId("previa-tamanho-real-abrir").evaluate((b) => ({
        antesEhFoto: !!b.previousElementSibling?.querySelector("img, [data-testid='previa-sem-foto'], span"),
        depois: b.nextElementSibling?.getAttribute("data-testid") ?? null,
      }));
      expect(ordem.antesEhFoto, `${passo}: embaixo da foto`).toBe(true);
      expect(ordem.depois, `${passo}: antes do título do cartão`).toBe("previa-titulo");
      await expect(p.getByTestId("novo-resumo").getByTestId(cartao), `${passo}: o cartão é o da prévia lateral`).toBeVisible();
      if (["tipo", "preco", "revisao"].includes(passo)) await p.screenshot({ path: `${SAIDA}/t652-${passo}-1280.png` });
    }
    await p.context().close();
  });

  test("390 px: nos 10 passos, título logo depois do selo; o link na prévia da folha do \"Ver prévia\", no fim do passo", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    for (const passo of PASSOS) {
      await p.goto(`/dashboard/imoveis/novo?etapa=${passo}`, { waitUntil: "domcontentloaded" });
      await noPasso(p, passo, 30_000);
      expect((await depoisDoSelo(p)).testid, `${passo}: depois do selo`).toBe("passo-titulo");
      // E1328 (etapa C): nos Passos 1–9 (e, desde a etapa D, também no 10), o último bloco do passo é o "Ver prévia";
      // o link mora na prévia da folha.
      const ver = p.getByTestId("previa-ver-passo");
      await expect(ver.getByTestId("v2-ver-previa")).toBeVisible();
      expect(await ver.evaluate((e) => e.nextElementSibling === null), `${passo}: no fim do passo`).toBe(true);
      await ver.scrollIntoViewIfNeeded();
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const livre = await ver.getByTestId("v2-ver-previa").evaluate((b) => {
        const r = b.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!topo && b.contains(topo);
      });
      expect(livre, `${passo}: o rodapé não cobre o "Ver prévia"`).toBe(true);
      // Fechada a folha, nenhum link à vista no passo (nem o antigo do fim do Passo 10).
      await expect(p.locator('[data-testid="previa-tamanho-real-abrir"]:visible'), `${passo}: nenhum link fora da folha`).toHaveCount(0);
      await expect(p.getByTestId("previa-tamanho-real-passo")).toHaveCount(0);
      await ver.getByTestId("v2-ver-previa").click();
      const folha = p.getByTestId("v2-folha-previa");
      await expect(folha.getByTestId("previa-anuncio")).toBeVisible();
      await expect(folha.getByTestId("previa-tamanho-real-abrir"), `${passo}: o link na prévia da folha`).toBeVisible();
      await expect(p.locator('[data-testid="previa-tamanho-real-abrir"]:visible'), `${passo}: um link visível`).toHaveCount(1);
      if (["tipo", "preco", "revisao"].includes(passo)) await p.screenshot({ path: `${SAIDA}/t652-${passo}-390.png` });
      if (passo === "revisao") break;
      await p.keyboard.press("Escape");
      await expect(folha).toHaveCount(0);
    }
    // No Passo 10 (a folha aberta): o link abre o anúncio no tamanho real.
    await p.getByTestId("v2-folha-previa").getByTestId("previa-tamanho-real-abrir").click();
    await expect(p.getByTestId("previa-tamanho-real")).toBeVisible();
    await p.getByTestId("previa-tamanho-real-fechar").click();
    await p.context().close();
  });
});
