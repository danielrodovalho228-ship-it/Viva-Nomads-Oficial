import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T643 — E229 (L-74, bloco 60 da Pista C): a barra de baixo do MENUS-5 (5 colunas) a 360 e 390 px, no dono e no
  morador. Nenhum rótulo cortado (reticências), nenhum fora da própria coluna, colunas iguais.
  H2 (auditoria Hallmark, 05/12; decisão do Gerente): a regra antiga do E229 (10 px abaixo de 375 px) sai. A medição do H2
  (320 a 414 px, nenhum rótulo cortado a 11 px) substitui-a: o rótulo fica a 11 px em TODAS as larguras (regra 75) e
  nenhum rótulo é cortado. Entram 320 e 375 px: a 375 o rótulo "Interessados" era cortado antes do H2.
  E1427 (menu único): a barra é a das capturas aprovadas. Seguimento da casca (SEQ-11, 16/12): o rótulo a 11 px em todas
  as larguras (o mockup tem 10,5; regra 75: nunca menos de 11). A barra é o <nav data-testid="mu-barra">, cada aba um [data-testid=mu-aba] com o rótulo em
  [data-rotulo]. No computador a barra não aparece e o que fica em cima é a faixa do menu único.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t643.${sufixo}@lab.vivanomads.test`, nome: "Dora Barra", role: "owner" as const };
const morador = { email: `mor.t643.${sufixo}@lab.vivanomads.test`, nome: "Mel Barra", role: "tenant" as const };
const ids: Record<string, string> = {};

async function medir(page: Page) {
  const barra = page.locator('nav[data-testid="mu-barra"]:visible').last();
  await expect(barra).toBeVisible({ timeout: 20_000 });
  const m = await barra.evaluate((nav) =>
    Array.from(nav.querySelectorAll(':scope > [data-testid="mu-aba"]')).map((li) => {
      const r = li.getBoundingClientRect();
      const span = li.querySelector("[data-rotulo]") as HTMLElement | null;
      const s = span?.getBoundingClientRect();
      return {
        rotulo: (span?.textContent ?? "").trim(),
        largura: Math.round(r.width * 10) / 10,
        fonte: span ? getComputedStyle(span).fontSize : "",
        cortado: !!span && span.scrollWidth > span.clientWidth,
        foraDaColuna: !!s && (s.left < r.left - 0.5 || s.right > r.right + 0.5),
      };
    })
  );
  return { barra, m };
}

test.describe("T643 — E229/H2: barra de baixo sem rótulo cortado e a 11 px de 320 a 375 px (12 px a 390)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.morador]);
    await criarImovelPronto(ids.dono, `Studio da barra t643 ${sufixo}`, { ativo: true });
    await adm().from("profiles").update({ preferred_mode: "owner", papel_ativo: "proprietario" }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono, ids.morador]);
  });

  for (const quem of [
    // Asserção alterada (barra decidida — E1404, 11/12, e E1461, 12/12): com 6 abas a barra usava os nomes curtos.
    // Asserção alterada (E1427, menu único, Daniel 11/12): com sessão a barra tem só os 5 botões de trabalho e volta aos
    // nomes inteiros — "Interessados" e "Mensagens", os rótulos mais largos, que continuam a ter de caber.
    { nome: "dono", email: dono.email, papel: "proprietario", tem: "Interessados" },
    { nome: "morador", email: morador.email, papel: "inquilino", tem: "Mensagens" },
  ] as const) {
    for (const largura of [320, 360, 375, 390] as const) {
      test(`${quem.nome} a ${largura} px: rótulos inteiros (11 px; 12 a 390), dentro da coluna, colunas iguais`, async ({ browser }) => {
        const page = await entrar(browser, quem.email, senha);
        await page.setViewportSize({ width: largura, height: 780 });
        await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
        const { barra, m } = await medir(page);
        console.log(`t643|${quem.papel}|${largura}|${JSON.stringify(m)}`);
        expect(m.map((i) => i.rotulo)).toContain(quem.tem);
        expect(m.length).toBe(5); // Asserção alterada (E1427): as 5 de trabalho, sem Conta (E1404: até 6)
        expect(m.filter((i) => i.cortado).map((i) => i.rotulo), "rótulos cortados").toEqual([]);
        expect(m.filter((i) => i.foraDaColuna).map((i) => i.rotulo), "rótulos fora da coluna").toEqual([]);
        const larguras = m.map((i) => i.largura);
        expect(Math.max(...larguras) - Math.min(...larguras), "colunas iguais").toBeLessThanOrEqual(1);
        // H2: nunca abaixo de 11 px (antes, E229: 10 px abaixo de 375).
        // Asserção alterada (seguimento da casca, SEQ-11, 16/12; decisão do Gerente: regra 75 mantida): os rótulos a 11 px
        // em TODAS as larguras (antes, E1427: 12 px a 390). O mockup aprovado tem 10,5 px; 11 é o chão da regra 75. A mesma
        // força: igualdade exata do tamanho calculado, em todas as larguras medidas.
        expect(new Set(m.map((i) => i.fonte)), "rótulos a 11 px").toEqual(new Set(["11px"]));
        await barra.screenshot({ path: `${SAIDA}/t643-barra-${quem.papel}-${largura}.png` });
        await page.context().close();
      });
    }
  }

  test("computador (1280 px): a barra de baixo não aparece (nada muda no desktop)", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("mu-faixa")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeHidden();
    await page.context().close();
  });
});
