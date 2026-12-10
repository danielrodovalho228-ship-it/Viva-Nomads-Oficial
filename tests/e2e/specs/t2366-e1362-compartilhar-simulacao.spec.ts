import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2366 — E1362, perna do compartilhamento: a simulação vira um link só de leitura, com o PDF e o WhatsApp. Só no
  laboratório (precisa do banco e de sessão).
    • o dono, no /dashboard/simulador (o exemplo já preenchido), clica em "Compartilhar simulação": aparece o link, o
      "Copiar link" e o "Enviar pelo WhatsApp" (wa.me com o link, sem telefone);
    • um VISITANTE sem sessão abre o link a 390 e 1280: a marca da Viva, o retrato (a receita líquida é a mesma do
      simulador), o PDF, o "Enviar pelo WhatsApp" com o link desta página (E1392), o convite para simular também; nada da conta de quem simulou; sem rolagem lateral;
    • a rota: sem sessão → 401; uma "folha" mandada pelo navegador é ignorada (o servidor recalcula);
    • decisão do Gerente (10/12, ponto 5): com um rendimento digitado, o retrato leva a mesma linha "Contra a aplicação a
      X% ao ano" que o dono viu no ecrã;
    • decisão do Gerente (10/12, ponto 2): o dono revoga um link já enviado na lista "Seus links compartilhados"; o link
      revogado dá 404 e o outro continua a abrir;
    • conta apagada → o link deixa de abrir (404); token inválido → 404.
  A forma da folha, a entrada e a tabela fechada são cobradas pela trava src/lib/e1362-compartilhar-simulacao.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.sim.${sufixo}@lab.vivanomads.test`, nome: "Otília Simulação", role: "owner" as const };
const ids: { dono?: string } = {};
let link = "";
let liquidaNoSimulador = "";

test.describe("T2366 — E1362: compartilhar a simulação", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
  });
  test.afterAll(async () => {
    if (ids.dono) {
      await adm().from("simulacoes_compartilhadas").delete().eq("autor_id", ids.dono);
      await adm().from("profiles").update({ apagada_em: null }).eq("id", ids.dono);
    }
    await apagarContas([ids.dono]);
  });

  test("o dono cria o link no simulador: link, copiar e WhatsApp", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await entrarNaPagina(page, dono.email, senha);
    await page.goto("/dashboard/simulador", { waitUntil: "networkidle" });
    liquidaNoSimulador = (await page.getByTestId("sim-liquida").locator("p").nth(1).innerText()).trim();
    expect(liquidaNoSimulador).toMatch(/^R\$/);
    await page.getByTestId("sim-compartilhar").click();
    const l = page.getByTestId("sim-compartilhar-link");
    await expect(l).toBeVisible({ timeout: 20_000 });
    link = (await l.innerText()).trim();
    expect(link).toMatch(/\/simulacoes\/[A-Za-z0-9_-]{22}$/);
    await expect(page.getByTestId("sim-compartilhar-copiar")).toBeVisible();
    const wa = await page.getByTestId("sim-compartilhar-whatsapp").getAttribute("href");
    expect(wa).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(wa!.split("text=")[1])).toContain(link);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o visitante sem sessão vê o retrato com a marca, o PDF e o convite`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: 900 } });
      const page = await ctx.newPage();
      try {
        const r = await page.goto(link, { waitUntil: "networkidle" });
        expect(r?.status()).toBe(200);
        expect(new URL(page.url()).pathname, "não manda para o login").toBe(new URL(link).pathname);
        await expect(page.getByTestId("simulacao-compartilhada")).toBeVisible();
        await expect(page.getByTestId("simulacao-marca")).toContainText("Viva Nomads");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Simulação de exemplo");
        const liquida = page.getByTestId("simulacao-resultados").locator("div", { hasText: "Receita líquida / ano" }).locator("dd");
        await expect(liquida).toHaveText(liquidaNoSimulador);
        await expect(page.getByTestId("simulacao-cenarios")).toBeVisible();
        await expect(page.getByTestId("simulacao-pdf")).toBeVisible();
        // E1392 (ORDEM-DUET-2290): o visitante SEM sessão também tem o "Enviar pelo WhatsApp", com o link desta página.
        const waVisitante = page.getByTestId("simulacao-whatsapp");
        await expect(waVisitante).toBeVisible();
        await expect(waVisitante).toHaveText(/Enviar pelo WhatsApp/);
        const hrefWa = (await waVisitante.getAttribute("href"))!;
        expect(hrefWa).toMatch(/^https:\/\/wa\.me\/\?text=/);
        const textoWa = decodeURIComponent(hrefWa.split("text=")[1]);
        expect(new URL(textoWa.slice(textoWa.indexOf("http"))).pathname, "o link desta página").toBe(new URL(link).pathname);
        expect(textoWa).not.toContain("meu imóvel");
        await expect(page.getByTestId("simulacao-convite").getByRole("link")).toHaveAttribute("href", "/dashboard/simulador");
        const corpo = await page.locator("body").innerText();
        expect(corpo, "nada da conta").not.toContain(dono.nome);
        expect(corpo, "nada da conta").not.toContain(dono.email);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
        await page.screenshot({ path: `tests/laboratorio/saida/t2366-simulacao-${largura}.png`, fullPage: true });
      } finally {
        await ctx.close();
      }
    });
  }

  test("a rota: sem sessão → 401; a folha do navegador é ignorada (o servidor recalcula)", async ({ browser, page }) => {
    const anon = await browser.newContext();
    try {
      const r = await anon.request.post("/api/simulacoes/compartilhar", { data: { entrada: {}, imoveisAtivos: 1 } });
      expect(r.status()).toBe(401);
    } finally {
      await anon.close();
    }
    await entrarNaPagina(page, dono.email, senha);
    const entrada = {
      valorMensal: 4000, condoIptu: 0, condoCobranca: "aparte", contas: 0, contasCobranca: "aparte", mesesOcupados: 10, prazoMedioMeses: 0,
      valorImovel: 0, investimentoMobilia: 0, reposicaoPct: 0, rendimentoPct: 0, variacaoValorPct: 0,
      tradicional: { valorMensal: 0, mesesVazios: 0, taxaAdmPct: 0, intermediacaoACadaMeses: 0 },
    };
    const forjada = { titulo: "Rendimento garantido", entradas: [], resultados: [{ label: "Receita líquida / ano", valor: "R$ 9.999.999,00" }] };
    const r = await page.request.post("/api/simulacoes/compartilhar", { data: { entrada, imoveisAtivos: 1, exemplo: false, folha: forjada } });
    expect(r.status()).toBe(200);
    const { href } = (await r.json()) as { href: string };
    const token = href.split("/").pop()!;
    const { data } = await adm().from("simulacoes_compartilhadas").select("folha").eq("token", token).single();
    const folha = data!.folha as { titulo: string; resultados: { label: string; valor: string }[] };
    expect(folha.titulo).toBe("Simulação do imóvel");
    expect(JSON.stringify(folha)).not.toContain("9.999.999");
    expect(folha.resultados.find((x) => x.label === "Receita bruta / ano")?.valor).toMatch(/^R\$\s40\.000$/); // formatBRL: reais inteiros
    const ruim = await page.request.post("/api/simulacoes/compartilhar", { data: { entrada: { ...entrada, valorMensal: -1 }, imoveisAtivos: 1 } });
    expect(ruim.status()).toBe(400);
  });

  test("a linha da comparação vai no retrato como no ecrã; revogar um link → 404, o outro segue", async ({ browser, page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await entrarNaPagina(page, dono.email, senha);
    await page.goto("/dashboard/simulador", { waitUntil: "networkidle" });
    await page.getByTestId("roi-rendimento").fill("10");
    const naTela = page.getByTestId("roi-aplicacao");
    await expect(naTela).toContainText("Contra a aplicação a 10,0% ao ano");
    const valorNaTela = (await naTela.locator("strong").innerText()).replace(/\s+/g, " ").trim();
    const fimNaTela = (await naTela.innerText()).replace(/\s+/g, " ").trim().split(valorNaTela)[1].trim();
    await page.getByTestId("sim-compartilhar").click();
    const l = page.getByTestId("sim-compartilhar-link");
    await expect(l).toBeVisible({ timeout: 20_000 });
    const link2 = (await l.innerText()).trim();
    expect(link2).not.toBe(link);

    const anon = await browser.newContext({ viewport: { width: 390, height: 900 } });
    try {
      const v = await anon.newPage();
      expect((await v.goto(link2, { waitUntil: "networkidle" }))?.status()).toBe(200);
      const linha = v.getByTestId("simulacao-resultados").locator("div", { hasText: "Contra a aplicação a 10,0% ao ano" });
      await expect(linha).toHaveCount(1);
      expect((await linha.locator("dd").innerText()).replace(/\s+/g, " ").trim()).toBe(`${valorNaTela} ${fimNaTela}`);

      const lista = page.getByTestId("sim-links-lista");
      await expect(lista).toBeVisible();
      const path2 = new URL(link2).pathname;
      const item = lista.locator(`[data-testid="sim-link-item"][data-href="${path2}"]`);
      await expect(item).toHaveCount(1);
      await expect(lista.locator(`[data-testid="sim-link-item"][data-href="${new URL(link).pathname}"]`)).toHaveCount(1);
      await item.getByTestId("sim-link-revogar").click();
      await expect(item).toHaveCount(0, { timeout: 20_000 });
      expect((await v.goto(link2))?.status(), "o revogado responde como inexistente").toBe(404);
      expect((await v.goto(link))?.status(), "o outro link continua").toBe(200);
      const deOutro = await anon.request.delete("/api/simulacoes/compartilhar", { data: { token: new URL(link).pathname.split("/").pop() } });
      expect(deOutro.status(), "sem sessão não revoga").toBe(401);
    } finally {
      await anon.close();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test("conta apagada → o link deixa de abrir; token inválido → 404", async ({ page }) => {
    expect((await page.goto("/simulacoes/token-que-nao-existe"))?.status()).toBe(404);
    expect((await page.goto("/simulacoes/AAAAAAAAAAAAAAAAAAAAAA"))?.status()).toBe(404);
    const { error } = await adm().from("profiles").update({ apagada_em: new Date().toISOString() }).eq("id", ids.dono!);
    if (error) throw error;
    expect((await page.goto(link))?.status()).toBe(404);
  });
});
