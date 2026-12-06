// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";

/*
  T520 — E134 (#1375), guarda permanente da Pista C: os contadores do Passo 4 numa ÚNICA coluna também com os números
  preenchidos e grandes (a t469 confere o passo vazio). Quartos 12, Banheiros 10, Área 1250 m², Pessoas 16, Vagas 10:
  as 5 caixas com a mesma borda direita, a mesma largura e a mesma altura; o número inteiro cabe na caixa; sem rolagem
  lateral. A 390 e 1280 px.
  MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o cartão de uma coluna do E134 deu lugar à grelha do desenho aprovado
  (t2301). A guarda dos números grandes fica com a mesma força na grelha: as caixas da mesma linha com a mesma altura, os
  botões de cada contador no mesmo lugar da caixa (o número grande não os empurra) e dentro dela, o número inteiro à
  vista (nada cortado), sem rolagem lateral.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t520.${sufixo}@lab.vivanomads.test`, nome: "Dino Contador", role: "owner" as const };
const ids: Record<string, string> = {};
const VALORES: [string, string][] = [
  ["cadastro-quartos", "12"],
  ["cadastro-banheiros", "10"],
  ["cadastro-area", "1250"],
  ["cadastro-capacidade", "16"],
  ["cadastro-vagas", "10"],
];

/** As caixas da grelha (y, altura) e, por contador, onde ficam os botões dentro da caixa. */
async function caixas(p: Page) {
  return p.getByTestId("v2-detalhes").evaluate((g) => ({
    caixas: Array.from(g.children).map((e) => {
      const r = e.getBoundingClientRect();
      return { y: Math.round(r.top), h: Math.round(r.height) };
    }),
    botoes: ["quartos", "banheiros", "pessoas", "vagas"].map((id) => {
      const caixa = g.querySelector(`[data-testid="v2-contador-${id}"]`)!.getBoundingClientRect();
      const [menos, mais] = Array.from(g.querySelectorAll(`[data-testid="v2-contador-${id}"] button`)).map((b) => b.getBoundingClientRect());
      return { lugar: `${Math.round(menos.left - caixa.left)}|${Math.round(caixa.right - mais.right)}`, dentro: menos.left >= caixa.left && mais.right <= caixa.right };
    }),
  }));
}

test.describe("T520 — E134: contadores numa coluna com valores grandes", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 1280] as const) {
    test(`a ${w} px: 12 / 10 / 1250 m² / 16 / 10 na grelha, nada cortado nem empurrado`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await p.goto("/dashboard/imoveis/novo?etapa=detalhes", { waitUntil: "domcontentloaded" });
      await noPasso(p, "detalhes", 30_000);
      await expect(p.getByTestId("v2-detalhes")).toBeVisible();
      for (const [id, v] of VALORES) await p.getByTestId(id).fill(v);
      for (const [id, v] of VALORES) await expect(p.getByTestId(id), id).toHaveValue(v);

      const c = await caixas(p);
      const porLinha = new Map<number, number[]>();
      for (const x of c.caixas) porLinha.set(x.y, [...(porLinha.get(x.y) ?? []), x.h]);
      for (const [y, hs] of porLinha) expect(Math.max(...hs) - Math.min(...hs), `caixas da linha ${y} da mesma altura: ${JSON.stringify(c)}`).toBeLessThanOrEqual(1);
      expect(new Set(c.botoes.map((b) => b.lugar)).size, `botões no mesmo lugar: ${JSON.stringify(c.botoes)}`).toBe(1);
      expect(c.botoes.every((b) => b.dentro), `botões dentro da caixa: ${JSON.stringify(c.botoes)}`).toBe(true);
      // O número digitado cabe no campo (nada cortado).
      for (const [id] of VALORES) {
        const corta = await p.getByTestId(id).evaluate((e) => (e as HTMLInputElement).scrollWidth > (e as HTMLInputElement).clientWidth + 1);
        expect(corta, `${id}: número cortado`).toBe(false);
      }
      expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await p.getByTestId("v2-detalhes").scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t520-contadores-${w}.png`, fullPage: true });
      await p.context().close();
    });
  }
});
