import { abrirGrupoComodidades, naParteComodidades } from "../fixtures/cadastro";
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T680 — E193 (reteste de 30/10, ordem do Daniel de 25/10): o Passo 5 inteiro no padrão único de cartões grandes
  tocáveis da Qualificação. Com os blocos opcionais abertos, inventaria os controles de escolha à vista:
   - nenhuma pílula (botão arredondado de chip) e nenhuma caixa quadrada;
   - nenhum interruptor: o bloco opcional também é o cartão grande (E193, reprova de 06/11);
   - o Ruído sem pares Sim/Não (um cartão de marcar por pergunta).
  1280 e 390, com prints.
*/
const SAIDA = "tests/laboratorio/saida";

const inventario = (p: Page) =>
  p.evaluate(() => {
    const visivel = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && cs.opacity !== "0";
    };
    const raiz = document.querySelector("main") ?? document.body;
    // E1328 (etapa D): as listas de verificar aprovadas do protótipo (padrão mínimo, extras, escolha do tipo da cama).
    const fora = (el: Element) =>
      !!el.closest('[data-testid=assistente-rodape], header, nav, [role=dialog], [data-testid=conforto-checklist], [data-testid^="v2-extras-"], [data-testid^="v2-escolha-cama-"]');
    const rot = (el: Element) => (el.getAttribute("data-testid") || (el.textContent ?? "").trim().slice(0, 40) || el.getAttribute("aria-label") || "").replace(/\s+/g, " ");
    const r: Record<string, string[]> = { caixa: [], chave: [], pilula: [], cartao: [] };
    for (const el of Array.from(raiz.querySelectorAll("input[type=checkbox], input[type=radio]"))) if (!fora(el) && visivel(el)) r.caixa.push(rot(el.closest("label") ?? el));
    for (const el of Array.from(raiz.querySelectorAll("[role=switch]"))) {
      if (fora(el) || !visivel(el)) continue;
      // Cartão de "mostrar no anúncio" usa role=switch, mas é o cartão grande: conta como cartão.
      if (el.hasAttribute("data-cartao-assistente")) { r.cartao.push(rot(el)); continue; }
      r.chave.push(rot(el));
    }
    for (const el of Array.from(raiz.querySelectorAll("button[aria-pressed], button[role=radio], button[role=checkbox]"))) {
      if (fora(el) || !visivel(el)) continue;
      const cs = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      r[parseFloat(cs.borderTopLeftRadius) >= b.height / 2 - 1 ? "pilula" : "cartao"].push(rot(el));
    }
    return r;
  });

test.describe("T680 — E193: Passo 5 em cartões", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t680.${sufixo}@lab.vivanomads.test`, nome: "Tais Cartao", role: "owner" as const };
  const ids: Record<string, string> = {};

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    ids.rascunho = await criarImovelPronto(ids.dono, `Rascunho t680 ${sufixo}`);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — Passo 5 só com cartões (e o interruptor do bloco opcional)`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("assistente-rodape")).toBeVisible({ timeout: 30_000 });
      await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 do protótipo, E1325, e regra W-1): o padrão mínimo e os extras são as
      // listas de verificar aprovadas do protótipo (fora desta regra); os cartões do Passo 5 são os dos blocos opcionais,
      // agora em grupos fechados da 5.3 (o nível e a acessibilidade), abertos aqui para a conta.
      for (const g of ["nivel", "acessibilidade"] as const) await abrirGrupoComodidades(p, g);
      // Abre os blocos opcionais (ruído, extras, acessibilidade…) para ver o que há dentro.
      // Um de cada vez, relendo a tela: abrir um bloco pode remontar os outros.
      const desligados = p.locator('[data-testid^="bloco-"][data-testid$="-toggle"][aria-checked="false"]');
      for (let i = 0; i < 10 && (await desligados.count()) > 0; i++) {
        const id = await desligados.first().getAttribute("data-testid");
        // No meio da tela: o rodapé fixo do assistente não fica por cima do interruptor.
        await p.getByTestId(id!).evaluate((el) => el.scrollIntoView({ block: "center" }));
        await p.getByTestId(id!).click({ timeout: 10_000 });
        await expect(p.getByTestId(id!)).toHaveAttribute("aria-checked", "true", { timeout: 10_000 });
      }
      await p.waitForTimeout(500);
      const inv = await inventario(p);
      console.log(`t680 ${largura}`, JSON.stringify(inv));
      expect(inv.pilula, `pílulas: ${inv.pilula.join(" | ")}`).toEqual([]);
      expect(inv.caixa, `caixas: ${inv.caixa.join(" | ")}`).toEqual([]);
      expect(inv.chave, `interruptores (só cartão grande vale): ${inv.chave.join(" | ")}`).toEqual([]);
      // MUDANÇA DECLARADA (E1328, etapa D — decisão do coordenador no #4425): a ficha "O que tem dentro" (os cartões
      // Sim/Não) saiu do grupo fechado da 5.3 para a 5.2, aberta. A mesma regra vale lá: só cartões, e a conta soma as duas.
      await naParteComodidades(p, 2);
      await expect(p.getByTestId("v2-ficha")).toBeVisible({ timeout: 20_000 });
      const inv2 = await inventario(p);
      console.log(`t680 ${largura} 5.2`, JSON.stringify(inv2));
      expect(inv2.pilula, `5.2 pílulas: ${inv2.pilula.join(" | ")}`).toEqual([]);
      expect(inv2.caixa, `5.2 caixas: ${inv2.caixa.join(" | ")}`).toEqual([]);
      expect(inv2.chave, `5.2 interruptores: ${inv2.chave.join(" | ")}`).toEqual([]);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 do protótipo): sem a grade de cartões das comodidades (agora caixas dos
      // extras, fora da conta), os cartões que restam são os dos grupos abertos e os da ficha.
      expect(inv.cartao.length + inv2.cartao.length).toBeGreaterThan(5);
      await naParteComodidades(p, 3);
      // Ruído: um cartão de marcar por pergunta (4) + "Nenhum destes", todos de marcar, sem "Sim"/"Não".
      const ruido = p.getByTestId("ruido-form");
      if (await ruido.count()) {
        await expect(ruido.getByRole("checkbox")).toHaveCount(5);
        await expect(ruido.getByRole("radio")).toHaveCount(0);
      }
      await p.screenshot({ path: `${SAIDA}/t680-passo5-${largura}.png`, fullPage: true });
      await p.context().close();
    });
  }
});
