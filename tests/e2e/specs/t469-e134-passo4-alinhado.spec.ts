// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TITULO_PASSO, noPasso, type PassoCadastro } from "../fixtures/cadastro";

/*
  T469 — E134: Passo 4 ("Detalhes do imóvel") alinhado, como o mockup cadastro-imovel-04. A 390 e a 1280:
   1. (MUDANÇA DECLARADA, E1328 etapa D — Passo 4) A grelha do desenho aprovado: as caixas da mesma linha com a mesma
      altura, os botões de cada contador no mesmo lugar da caixa; sem rolagem lateral.
   2. "−" e "+" mudam o número e o campo continua digitável.
   3. Varredura "corrigir tudo": os 10 passos a 390 e 1280 sem rolagem lateral e sem botão vazando (prints para a régua).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t469.${sufixo}@lab.vivanomads.test`, nome: "Dora Detalhes", role: "owner" as const };
const ids: Record<string, string> = {};

test.describe("T469 — E134: Passo 4 alinhado", () => {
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
    test(`1–2. a ${w} px: contadores na mesma coluna, linhas iguais, − e + funcionam`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await p.goto("/dashboard/imoveis/novo?etapa=detalhes", { waitUntil: "domcontentloaded" });
      const aviso = p.getByTestId("rascunho-aviso");
      await expect(p.getByTestId("passo-titulo").or(aviso).first()).toBeVisible({ timeout: 30_000 });
      await noPasso(p, "detalhes", 30_000);

      // MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o cartão de linhas do E134 deu lugar ao desenho aprovado do
      // protótipo (DetalhesVista): uma grelha de caixas (2 colunas no celular, 3 no computador) — Quartos | Banheiros |
      // Área, Pessoas | Vagas —, cada contador "− N +" na sua caixa. O que a trava guarda: as caixas da mesma linha com a
      // mesma altura, os quatro contadores com os botões no mesmo lugar da caixa, sem rolagem lateral; "−" e "+" mudam o
      // número e o campo continua digitável. A fidelidade ao desenho é a t2301.
      const grelha = p.getByTestId("v2-detalhes");
      await expect(grelha).toBeVisible();
      const ids = ["quartos", "banheiros", "pessoas", "vagas"];
      for (const id of ids) await expect(grelha.getByTestId(`v2-contador-${id}`)).toBeVisible();
      await expect(grelha.getByTestId("v2-contador-area")).toBeVisible();
      const caixas = await grelha.evaluate((g) =>
        Array.from(g.children).map((e) => {
          const r = e.getBoundingClientRect();
          return { y: Math.round(r.top), h: Math.round(r.height) };
        }),
      );
      expect(caixas).toHaveLength(5);
      const porLinha = new Map<number, number[]>();
      for (const c of caixas) porLinha.set(c.y, [...(porLinha.get(c.y) ?? []), c.h]);
      for (const [y, hs] of porLinha) expect(Math.max(...hs) - Math.min(...hs), `caixas da linha ${y} da mesma altura`).toBeLessThanOrEqual(1);
      // Os botões "−" e "+" no mesmo lugar dentro de cada caixa (nenhum número desloca o contador).
      const botoes = await grelha.evaluate((g, lista) =>
        lista.map((id) => {
          const caixa = g.querySelector(`[data-testid="v2-contador-${id}"]`)!.getBoundingClientRect();
          const [menos, mais] = Array.from(g.querySelectorAll(`[data-testid="v2-contador-${id}"] button`)).map((b) => b.getBoundingClientRect());
          return `${Math.round(menos.left - caixa.left)}|${Math.round(caixa.right - mais.right)}`;
        }),
        ids,
      );
      expect(new Set(botoes).size, `botões no mesmo lugar: ${botoes.join(", ")}`).toBe(1);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await grelha.scrollIntoViewIfNeeded();
      await p.screenshot({ path: `${SAIDA}/t469-passo4-${w}.png`, fullPage: true });

      // − e + mudam o número; o campo continua digitável.
      const quartos = p.getByTestId("cadastro-quartos");
      await quartos.fill("2");
      await p.getByRole("button", { name: "Mais quartos" }).click();
      await expect(quartos).toHaveValue("3");
      await p.getByRole("button", { name: "Menos quartos" }).click();
      await expect(quartos).toHaveValue("2");
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 4): o desenho aprovado conta do 0 em todos os contadores (o "Pessoas"
      // vazio mostra 0); o "−" fica desligado no 0. "Pessoas" abaixo de 1 segue recusado pelo "Continuar".
      const pessoas = p.getByTestId("cadastro-capacidade");
      await pessoas.fill("0");
      await expect(p.getByRole("button", { name: "Menos pessoas" })).toBeDisabled();
      await p.context().close();
    });
  }

  for (const w of [390, 1280] as const) {
    test(`3. a ${w} px: os 10 passos sem rolagem lateral (prints)`, async ({ browser }) => {
      test.setTimeout(240_000);
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      for (const passo of Object.keys(TITULO_PASSO) as PassoCadastro[]) {
        await p.goto(`/dashboard/imoveis/novo?etapa=${passo}`, { waitUntil: "domcontentloaded" });
        await noPasso(p, passo, 30_000);
        await p.waitForTimeout(500);
        expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), passo).toBeLessThanOrEqual(1);
        // Régua: nenhum TEXTO de botão sai da caixa do botão nem da tela (imagem cortada de propósito, como nos cartões
        // de tipo do Passo 1, não conta).
        const vazados = await p.locator("main button:visible").evaluateAll((els) =>
          els
            .filter((b) => {
              // Carrossel com rolagem horizontal (os cartões de tipo do Passo 1): o que passa da tela é continuação.
              let pai = b.parentElement;
              let emCarrossel = false;
              while (pai && !emCarrossel) {
                const ox = getComputedStyle(pai).overflowX;
                emCarrossel = (ox === "auto" || ox === "scroll") && pai.scrollWidth > pai.clientWidth + 1;
                pai = pai.parentElement;
              }
              const caixa = b.getBoundingClientRect();
              const andar = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
              for (let n = andar.nextNode(); n; n = andar.nextNode()) {
                if (!n.textContent?.trim()) continue;
                // E744 (tabela da Fable #3832): texto dentro de `sr-only` (recortado em 1 px) não aparece na tela — a régua
                // o pula; a regra para o texto visível fica igual.
                if (n.parentElement?.closest(".sr-only")) continue;
                // E744 (além da tabela, ver o PR): linha com reticências de propósito (`truncate`: overflow escondido +
                // text-overflow: ellipsis, como o resumo das seções do Passo 10) — o que passa da caixa não é pintado.
                const corta = n.parentElement && getComputedStyle(n.parentElement);
                if (corta && corta.textOverflow === "ellipsis" && corta.overflowX === "hidden") continue;
                const r = document.createRange();
                r.selectNodeContents(n);
                const t = r.getBoundingClientRect();
                if (t.width && (t.right > caixa.right + 1 || t.left < caixa.left - 1 || (!emCarrossel && t.right > window.innerWidth + 1))) return true;
              }
              return false;
            })
            .map((b) => (b.textContent ?? "").trim().slice(0, 60)),
        );
        expect(vazados, `${passo}: botões vazando`).toEqual([]);
        await p.screenshot({ path: `${SAIDA}/t469-varredura-${passo}-${w}.png`, fullPage: true });
      }
      await p.context().close();
    });
  }
});
