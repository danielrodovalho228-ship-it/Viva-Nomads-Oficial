import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { COMISSAO_POR_PLANO, PLANOS, REGRAS_CONTRATO, textoComissao, CARTEIRAS_MINIMO_IMOVEIS } from "../../../src/config/planos";
import { resumoContrato } from "../../../src/lib/contrato-blocos";
import { simularRentabilidade } from "../../../src/lib/simulador";
import { formatBRL } from "../../../src/lib/utils";
import { FAIXAS_COMISSAO_PADRAO, comissaoSobreContrato, taxaPublicaTexto } from "../../../src/lib/cobranca/regra";
import { GESTOR_ESTACIONADO, MOTIVO_PRECOS_SUSPENSA, PRECOS_SUSPENSA } from "../fixtures/precos";

/**
 * T37 — SIMULADORES E NÚMEROS (laboratório e preview). Tudo o que a tela mostra
 * de dinheiro tem de bater com a fonte única `config/planos.ts`:
 *  1. Comissão 12 / 8 / 4 / 0 % por plano (Gratuito, Essencial, Profissional, Gestor).
 *  2. Preços históricos R$ 0 / 49 / 129 (o limite de anúncios saiu no E233-A: não é mais lido por ninguém).
 *  3. Caução: 50% de cada bloco, soma limitada a 3 aluguéis (cálculo puro).
 *  4. /precos: tabela de faixas (12 / 10 / 8 / 6% do valor total do contrato, a última "16–19", ORDEM-DUET-534) e o contato das
 *     carteiras a partir de CARTEIRAS_MINIMO_IMOVEIS (20) no formulário,
 *     sem mensalidade; a marca ("imóveis mobiliados", "Caução") e a Viva sem tocar em dinheiro.
 *  5. Simulador do painel: a taxa de serviço de cada faixa é a da regra única (sem planos).
 * Asserções alteradas pelo prompt 078 (Daniel, 16/11/2026): o formulário de /precos não traz mais "Plano Gestor:
 * {GESTOR_TEXTO}" — é o contato das carteiras (20 imóveis ou administradora), sem Plano Gestor. Os números históricos
 * de PLANOS (o "gestor" com comissão 0,04, só para ler contrato antigo) não mudaram.
 */
const limpo = (t: string) => t.replace(/ /g, " ").replace(/\s+/g, " ");

test.describe("T37 — Números do código (fonte única)", () => {
  test("comissão 12 / 8 / 4 / 4 % (Gestor = faixa de 4%, #2519) e preços históricos", () => {
    expect(COMISSAO_POR_PLANO).toEqual({ free: 0.12, essential: 0.08, pro: 0.04, gestor: 0.04 });
    expect(PLANOS.map((p) => p.precoMensal)).toEqual([0, 49, 129, null]);
    expect(PLANOS.map((p) => p.assinaturaAnual)).toEqual([0, 588, 1548, null]);
  });

  test("comissão em reais = taxa da faixa × valor TOTAL do contrato (aluguel × meses), uma vez", () => {
    for (const aluguel of [1800, 2400, 3200, 7500]) {
      for (const p of PLANOS) {
        const r = resumoContrato(4, aluguel, p.comissao);
        expect(r.comissaoValor).toBe(Math.round(aluguel * 4 * p.comissao));
        expect(r.comissaoValor).toBeLessThanOrEqual(Math.round(aluguel * 4 * 0.12));
      }
    }
    // Exemplo: R$ 2.400 × 4 meses = R$ 9.600 → R$ 1.152 / 768 / 384 / 384 (o Gestor paga a faixa de 4%, #2519).
    expect(PLANOS.map((p) => resumoContrato(4, 2400, p.comissao).comissaoValor)).toEqual([1152, 768, 384, 384]);
    expect(textoComissao(0.12, 2400)).toContain("12% do valor total do contrato");
    // E564: não existe mais "taxa de serviço zero" (o Gestor paga 4%).
    expect(textoComissao(0)).not.toContain("Taxa de serviço zero");
  });

  test("Caução: 50% de cada bloco e, no total, no máximo 3 aluguéis", () => {
    const aluguel = 3200;
    const dois = resumoContrato(2, aluguel, 0.08);
    expect(dois.caucaoTotal).toBe(aluguel * 2 * REGRAS_CONTRATO.caucaoFracaoBloco); // 3.200
    const quatro = resumoContrato(4, aluguel, 0.08);
    expect(quatro.blocos).toHaveLength(2);
    expect(quatro.caucaoTotal).toBe(6400);
    const seis = resumoContrato(6, aluguel, 0.08);
    expect(seis.caucaoTotal).toBeLessThanOrEqual(aluguel * REGRAS_CONTRATO.caucaoMaxAlugueis);
    for (const b of seis.blocos) expect(b.meses * 30).toBeLessThanOrEqual(REGRAS_CONTRATO.maxDiasBloco);
    // O desembolso do 1º bloco é aluguel do bloco + caução do bloco (a Viva não recebe nada disso).
    expect(quatro.desembolsoPrimeiroBloco).toBe(6400 + 3200);
  });
});

test.describe("T37 — /precos (visitante)", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });

  // Regra vigente (ordens 75553f0a / 5df28a7b): sem cartões de plano com mensalidade; uma tabela de faixas
  // 12 / 10 / 8 / 6% sobre o valor TOTAL do contrato (a última faixa publicada é "16–19", ORDEM-DUET-534; 078: sem a do Plano Gestor) e o
  // contato das carteiras a partir de CARTEIRAS_MINIMO_IMOVEIS (20), só no formulário.
  // A 390 px a tabela some (hidden sm:table) e as mesmas faixas aparecem em cartões (t185).
  test("390 px: os cartões de faixa mostram a taxa e o exemplo em reais de cada faixa; sem mensalidade", async ({ page }) => {
    test.skip(PRECOS_SUSPENSA, MOTIVO_PRECOS_SUSPENSA);
    await page.goto("/precos", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("faixas-taxa")).toBeHidden();
    const cartoes = page.getByTestId("faixas-taxa-cartoes");
    await expect(cartoes).toBeVisible();
    const linhas = cartoes.locator(":scope > li");
    await expect(linhas).toHaveCount(FAIXAS_COMISSAO_PADRAO.length);
    for (const [i, f] of FAIXAS_COMISSAO_PADRAO.entries()) {
      const texto = limpo(await linhas.nth(i).innerText());
      expect(texto).toContain(limpo(taxaPublicaTexto(f)));
      // E564/078: toda faixa (são 4, até "16–19" a 6%; a do Plano Gestor saiu) mostra o exemplo em reais; a "taxa negociável" saiu.
      expect(texto).toContain(limpo(formatBRL(comissaoSobreContrato(3000, 3, f.taxa))));
    }
    // O contato das carteiras é um botão que abre a janela (t185); não há bloco de formulário fixo na página.
    // O clique antes da hidratação não abre a janela: repete o toque até o formulário aparecer.
    // E1375: com o formulário das carteiras estacionado, o botão não existe.
    if (GESTOR_ESTACIONADO) await expect(page.getByTestId("plano-gestor-botao")).toHaveCount(0);
    else {
    await expect(async () => {
      await page.getByTestId("plano-gestor-botao").click();
      await expect(page.getByTestId("plano-gestor-form")).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    // 078 (Daniel, 16/11/2026): antes `toContainText("Plano Gestor: " + GESTOR_TEXTO)` (E564, parte A); agora o
    // formulário é o contato das carteiras, com o 20 da constante, e não cita o Plano Gestor nem percentual.
    await expect(page.getByTestId("plano-gestor-form")).toContainText(`Para carteira a partir de ${CARTEIRAS_MINIMO_IMOVEIS} imóveis ou administradora de imóveis. Conte sobre a sua carteira e o time da Viva fala com você.`);
    await expect(page.getByTestId("plano-gestor-form")).not.toContainText(/Plano Gestor|\d\s?%/i);
    await page.keyboard.press("Escape");
    }
    const corpo = limpo(await page.locator("body").innerText());
    expect(corpo).toContain("Sem mensalidade");
    expect(corpo).toMatch(/Caução/);
    expect(corpo).not.toMatch(/Grátis\s+R\$\s*0|Assinar Essencial|Assinar Profissional/);
    expect(corpo).not.toMatch(/apartamentos mobiliados/i);
    expect(corpo).not.toMatch(/aceito onde o Airbnb não é/i);
    await page.screenshot({ path: "tests/laboratorio/saida/t37-1-precos.png", fullPage: true });
  });
});

test.describe("T37 — /precos (visitante, 1280 px)", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1280, height: 800 } });

  test("a tabela de faixas mostra a taxa e o exemplo em reais de cada faixa", async ({ page }) => {
    test.skip(PRECOS_SUSPENSA, MOTIVO_PRECOS_SUSPENSA);
    await page.goto("/precos", { waitUntil: "domcontentloaded" });
    const tabela = page.getByTestId("faixas-taxa");
    await expect(tabela).toBeVisible();
    await expect(page.getByTestId("faixas-taxa-cartoes")).toBeHidden();
    const linhas = tabela.locator("tbody tr");
    await expect(linhas).toHaveCount(FAIXAS_COMISSAO_PADRAO.length);
    for (const [i, f] of FAIXAS_COMISSAO_PADRAO.entries()) {
      const texto = limpo(await linhas.nth(i).innerText());
      expect(texto).toContain(limpo(taxaPublicaTexto(f)));
      // E564/078: toda faixa (são 4, até "16–19" a 6%; a do Plano Gestor saiu) mostra o exemplo em reais; a "taxa negociável" saiu.
      expect(texto).toContain(limpo(formatBRL(comissaoSobreContrato(3000, 3, f.taxa))));
    }
  });
});

test.describe("T37 — Simulador do painel (proprietário)", () => {
  test.use({ storageState: authFile("proprietario"), viewport: { width: 390, height: 844 } });

  test("a taxa de serviço de cada faixa é a da regra única (aluguel R$ 3.000, 10 meses, 4 por contrato), sem planos", async ({ page }) => {
    await page.goto("/dashboard/simulador", { waitUntil: "networkidle" });
    const corpo = limpo(await page.locator("body").innerText());
    expect(corpo).not.toMatch(/Gratuito|Essencial|Profissional|Simular no plano|Assinatura \/ ano/);
    const entrada = { aluguelMensal: 3000, condoIptu: 550, contas: 350, mesesOcupados: 10, prazoMedioMeses: 4 };
    // Asserção alterada (E1361, perna de desenho — Gerente 09/12/2026): o simulador abre com o exemplo; "Limpar" esvazia
    // e o dono digita os números (antes: começava vazio).
    await page.getByTestId("sim-limpar").click();
    await expect(page.getByTestId("sim-vazio")).toBeVisible();
    await page.getByTestId("sim-valor-mensal").fill("3000");
    await page.getByRole("textbox", { name: /^Condomínio \+ IPTU \(mês\)/ }).fill("550");
    await page.getByRole("textbox", { name: /^Contas de consumo/ }).fill("350");
    await page.getByTestId("sim-meses").fill("10");
    await page.getByTestId("sim-prazo").getByRole("button", { name: "4 meses" }).click();
    for (const f of FAIXAS_COMISSAO_PADRAO) {
      await page.locator("#imoveis-ativos").fill(String(f.minImoveis));
      await expect(page.getByTestId("imoveis-ativos")).toHaveText(String(f.minImoveis));
      await expect(page.getByTestId("taxa-faixa")).toHaveText(limpo(taxaPublicaTexto(f)));
      const esperado = simularRentabilidade(entrada, f.taxa, 0);
      const cartao = page.getByText(/^Taxa de serviço \(/).first().locator("xpath=..");
      await expect(cartao).toContainText(limpo(`− ${formatBRL(esperado.comissaoAnual)}`));
    }
    // Valores de referência: 12% de (3.000 × 4 meses) × 2,5 contratos = R$ 3.600; 6% = R$ 1.800.
    expect(simularRentabilidade(entrada, 0.12, 0).comissaoAnual).toBe(3600);
    expect(simularRentabilidade(entrada, 0.06, 0).comissaoAnual).toBe(1800);
    await page.screenshot({ path: "tests/laboratorio/saida/t37-2-simulador.png", fullPage: true });
  });
});
