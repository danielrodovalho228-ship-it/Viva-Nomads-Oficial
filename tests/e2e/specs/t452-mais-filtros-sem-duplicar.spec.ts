import { test, expect, type Page } from "@playwright/test";
import { abrirLocalEDatas, abrirSecao, abrirTodasAsSecoes } from "../fixtures/busca-folha";

/**
 * T452 — E105 (regra E50, cada conteúdo num lugar só), no print do Daniel no celular:
 *  1. As pílulas de cima são os filtros rápidos (Datas, Local, Tipo, Preço, Nível); o "Mais filtros" fica SÓ com o que
 *     não tem pílula — sem "Preço por mês", "Tipo de imóvel", "Nível a partir de" nem a data de entrada; e a pílula
 *     "Datas" com a duração da estadia (I1, opção (a) do coordenador: a duração saiu da folha e mora só na pílula Datas).
 *  2. Nenhuma opção de filtro se perdeu: preço, tipo e nível seguem nas pílulas, com a contagem.
 *  3. "Limpar tudo" é um BOTÃO de contorno, ao lado do "Mostrar N imóveis", e zera o rascunho.
 *  Em 390 e 1280 px, com prints.
 *  Reconferência pedida pelo Muse (31/10): rodada no lab-crítico sobre a main atual (capturas locais em docs/capturas/e105).
 */
const SAIDA = "tests/laboratorio/saida";
// Asserção alterada (E1390, 10/12): Preço, Tipo e Nível agora moram SÓ na folha (saíram da barra; a regra E50 de um lugar
// só segue — ver o teste 2). Fora da folha fica o que mora na barra: a entrada e a duração da estadia. "Do seu jeito"
// virou a seção "Só na Viva"; as seções abrem em sanfona.
// ASSERÇÃO ALTERADA (E1415 / M10, ORDEM-DUET-2376): a duração chama-se "Quanto tempo você quer ficar?".
const FORA_DA_FOLHA = ["Nível a partir de", "Entrada em", "Entrada a partir de", "Quanto tempo você quer ficar?"];
const NA_FOLHA = ["Quartos", "Só na Viva", "Contrato", "Comodidades"];
// E1193 (ORDEM-DUET-868): a entrada é sempre 30 dias à frente do agora — a data gravada (01/12/2026) deixava de ser
// futura e o caso "com uma data na URL" deixava de exercer a entrada futura.
const ENTRADA_FUTURA = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

async function abrirFolha(page: Page, url: string) {
  await expect(async () => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.getByTestId("pilula-mais").click({ timeout: 5_000 });
    await expect(page.getByTestId("painel-filtros")).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  return page.getByTestId("painel-filtros");
}

for (const [largura, altura] of [[390, 844], [1280, 800]] as const) {
  test.describe(`T452 — "Mais filtros" sem duplicar as pílulas, a ${largura}px`, () => {
    test.beforeEach(async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: largura, height: altura });
    });

    test("1 e 3. a folha só com o que não tem pílula; 'Limpar tudo' é botão ao lado do 'Mostrar N'", async ({ page }) => {
      // E1298 (ORDEM-DUET-1732): o "Limpar tudo" zera também a data, e desde o E1298 a data tira os imóveis ocupados na
      // janela — o total depois de limpar é o da MESMA busca sem a data, lido aqui antes.
      const semData = await abrirFolha(page, "/buscar?local=Uberl%C3%A2ndia");
      const totalSemData = Number(await semData.getByTestId("aplicar-filtros").getAttribute("data-total"));
      // Com uma data na URL: antes, a folha repetia a entrada ("Entrada em …") e a flexibilidade.
      const folha = await abrirFolha(page, `/buscar?local=Uberl%C3%A2ndia&entrada=${ENTRADA_FUTURA}`);
      // Asserção alterada (E1390, 10/12): as seções vêm fechadas — abre todas para ver a folha inteira, como antes.
      await abrirTodasAsSecoes(page);
      for (const t of NA_FOLHA) await expect(folha.getByText(t, { exact: true }).first(), t).toBeVisible();
      for (const t of FORA_DA_FOLHA) await expect(folha.getByText(t), t).toHaveCount(0);
      // Asserção alterada (E1390, 10/12): preço, tipo e nível passaram a morar na folha; a duplicata proibida agora é a
      // data/estadia (moram na barra) e qualquer pílula de preço/tipo/nível que tenha sobrado na barra.
      for (const id of ["filtro-nivel-conforto", "painel-datas", "painel-estadia", "faceta-estadia-120"]) {
        await expect(folha.getByTestId(id), id).toHaveCount(0);
      }
      for (const id of ["pilula-preco", "pilula-tipo", "pilula-nivel", "pilula-datas"]) await expect(page.getByTestId(id), id).toHaveCount(0);
      for (const id of ["faceta-preco-2500", "faceta-tipo-apartamento", "painel-tipo"]) await expect(page.getByTestId(id), `${id} uma vez só`).toHaveCount(1);
      // Fecha de novo as seções (o print e a régua do rodapé são da folha como abre).
      const abertas = folha.locator('[data-testid^="secao-"][data-testid$="-abrir"][aria-expanded="true"]');
      for (let n = await abertas.count(); n > 0; n = await abertas.count()) await abertas.first().click();

      const limpar = folha.getByTestId("limpar-tudo");
      const mostrar = folha.getByTestId("aplicar-filtros");
      await expect(limpar).toHaveText("Limpar tudo");
      // Botão de contorno: borda, fundo branco, sem sublinhado e da altura do "Mostrar N".
      expect(await limpar.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("solid");
      expect(await limpar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
      expect(await limpar.evaluate((el) => getComputedStyle(el).textDecorationLine)).not.toContain("underline");
      const l = (await limpar.boundingBox())!;
      const m = (await mostrar.boundingBox())!;
      expect(Math.abs(l.height - m.height), "mesma altura do primário").toBeLessThanOrEqual(2);
      // Asserção alterada (E1395, 11/12): o rodapé do mockup aprovado do E1390 empilha — "Mostrar N" por cima, "Limpar tudo" logo por
      // baixo, os dois com a mesma largura (antes: lado a lado, Limpar à esquerda).
      expect(m.y + m.height, "Mostrar N por cima").toBeLessThanOrEqual(l.y + 1);
      expect(l.y - (m.y + m.height), "logo por baixo").toBeLessThanOrEqual(24);
      expect(Math.abs(l.x - m.x), "alinhados").toBeLessThanOrEqual(1);
      expect(Math.abs(l.width - m.width), "mesma largura").toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${SAIDA}/t452-mais-filtros-${largura}.png`, fullPage: false });

      // Zera o rascunho: escolher Quartos e limpar volta o "Mostrar N" ao total da busca sem filtros (nem a data).
      // Uma faceta com imóvel (as de contagem 0 ficam desabilitadas).
      // Asserção alterada (E1390, 10/12): Quartos mora na seção em sanfona (barra segmentada); abre a seção e escolhe ali.
      await abrirSecao(page, "quartos");
      await folha.locator('button[data-testid^="faceta-quartos-"]:not([disabled])').first().click();
      await expect(folha.locator('button[data-testid^="faceta-quartos-"][aria-checked="true"]')).toHaveCount(1);
      await limpar.click();
      await expect(mostrar).toHaveAttribute("data-total", String(totalSemData));
    });

    // Asserção alterada (E1390, 10/12): preço, tipo e nível saíram das pílulas para as seções da folha "Filtros" (nenhuma
    // opção se perdeu, com a contagem); a duração da estadia segue no painel de datas da barra (barra-abrir).
    test("2. preço, tipo e nível seguem na folha Filtros (com contagem); o painel de datas com a duração da estadia", async ({ page }) => {
      await abrirFolha(page, "/buscar?local=Uberl%C3%A2ndia");
      const casos = [
        ["preco", "painel-preco", "faceta-preco-3500"],
        ["tipo", "painel-tipo", "faceta-tipo-apartamento"],
        ["so-na-viva", "painel-nivel", null],
      ] as const;
      for (const [secao, painel, opcao] of casos) {
        const corpo = await abrirSecao(page, secao);
        // E452: sem nível no resultado o grupo "Nível" não existe; com nível, abre com opções selecionáveis.
        if (secao === "so-na-viva" && (await corpo.getByTestId(painel).count()) === 0) continue;
        await expect(corpo.getByTestId(painel)).toBeVisible();
        if (opcao) await expect(corpo.getByTestId(opcao)).toHaveAttribute("data-n", /^\d+$/);
        else await expect(corpo.getByTestId(painel).locator('button[data-testid^="faceta-nivel-"]:not([disabled])').first()).toBeVisible();
        await page.screenshot({ path: `${SAIDA}/t452-${secao}-${largura}.png`, fullPage: false });
      }
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("painel-filtros")).toHaveCount(0);
      // Asserção alterada (E1390, 10/12): a pílula Datas virou a linha de resumo da barra, que abre o painel de local e datas.
      await abrirLocalEDatas(page);
      const datas = page.getByTestId("painel-pilula-datas");
      await expect(datas.getByTestId("pilula-datas-entrada")).toBeVisible();
      // I1: a duração mora aqui (e só aqui), com a contagem de cada opção.
      for (const v of [60, 120, 180]) await expect(datas.getByTestId(`pilula-datas-estadia-${v}`)).toHaveAttribute("data-n", /^\d+$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
  });
}
