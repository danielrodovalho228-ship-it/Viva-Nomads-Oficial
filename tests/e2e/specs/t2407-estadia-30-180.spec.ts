import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPasso } from "../fixtures/rascunho-cadastro";
import { ERRO_MAXIMA_ACIMA, ERRO_MINIMA_ABAIXO, ROTULO_MAXIMA, ROTULO_MINIMA, TEXTO_LIMITES_ESTADIA } from "../../../src/lib/anuncio/estadia-limites";

/*
  t2407 — Estadia de 30 a 180 dias, trava da plataforma (decisão do Daniel, 11/12), no ecrã real, a 390 e a 1280:
  1. Editor (Disponibilidade): os campos dizem os limites, com min 30 / max 180; 29 na mínima e 181 na máxima são
     recusados e nada se grava; 45 e 180 gravam.
  2. Assistente (Disponibilidade → Duração da estadia): o texto dos limites, em dias corridos (fevereiro também).
  Só no laboratório.
*/
const SAIDA = "tests/laboratorio/saida/t2407";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2407.${sufixo}@lab.vivanomads.test`, nome: "Estadia Trinta Cento Oitenta", role: "owner" as const };
const ids: string[] = [];
let imovel = "";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  if (!NO_LABORATORIO) return;
  ids.push(await criarConta(dono, senha));
  imovel = await criarImovelPronto(ids[0], "Studio dos prazos");
});
test.afterAll(async () => apagarContas(ids));

const prazos = async () => {
  const { data } = await adm().from("properties").select("min_period_days, max_period_days").eq("id", imovel).single();
  return data as { min_period_days: number; max_period_days: number | null };
};

for (const largura of [390, 1280] as const) {
  test(`${largura}: o editor recusa 29 e 181, grava 30–180; o assistente diz os limites`, async ({ browser }) => {
    test.skip(!NO_LABORATORIO, "só no laboratório");
    await adm().from("properties").update({ min_period_days: 30, max_period_days: 180 }).eq("id", imovel);
    const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    await page.goto(`/dashboard/imoveis/${imovel}/editar#calendario`, { waitUntil: "domcontentloaded" });
    const secao = page.locator("section#calendario");
    if ((await secao.getAttribute("data-aberta")) !== "true") await secao.getByRole("button").first().click();
    const min = page.getByTestId("editor-estadia-minima");
    const max = page.getByTestId("editor-estadia-maxima");
    await expect(min).toBeVisible({ timeout: 20_000 });
    await expect(secao).toContainText(ROTULO_MINIMA);
    await expect(secao).toContainText(ROTULO_MAXIMA);
    await expect(min).toHaveAttribute("min", "30");
    await expect(min).toHaveAttribute("max", "180");
    await expect(max).toHaveAttribute("max", "180");
    await expect(page.getByTestId("editor-limites-estadia")).toHaveText(TEXTO_LIMITES_ESTADIA);
    const salvar = secao.getByRole("button", { name: "Salvar seção" });

    // A mínima não aceita menos de 30.
    await min.fill("29");
    await salvar.click();
    await expect(page.getByText(ERRO_MINIMA_ABAIXO)).toBeVisible();
    expect((await prazos()).min_period_days).toBe(30);
    mkdirSync(SAIDA, { recursive: true });
    await min.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SAIDA}/editor-29-${largura}.png` });

    // A máxima não aceita mais de 180.
    await min.fill("30");
    await max.fill("181");
    await salvar.click();
    await expect(page.getByText(ERRO_MAXIMA_ACIMA)).toBeVisible();
    expect((await prazos()).max_period_days).toBe(180);

    // Dentro dos limites, grava.
    await min.fill("45");
    await max.fill("180");
    await salvar.click();
    await expect(secao.getByText("Alterações salvas.")).toBeVisible({ timeout: 20_000 });
    expect(await prazos()).toEqual({ min_period_days: 45, max_period_days: 180 });
    await ctx.close();

    // O assistente: o texto dos limites na Duração da estadia.
    const p = await abrirPasso(browser, { email: dono.email, senha }, imovel, "disponibilidade", largura);
    const grupo = p.getByTestId("v2-grupo-prazo");
    await grupo.locator("summary").click();
    await expect(p.getByTestId("limites-estadia")).toHaveText(TEXTO_LIMITES_ESTADIA);
    await p.getByTestId("limites-estadia").scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${SAIDA}/assistente-limites-${largura}.png` });
    await p.context().close();
  });
}
