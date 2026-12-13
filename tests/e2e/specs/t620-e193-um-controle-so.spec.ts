import { test, expect, type Page } from "@playwright/test";
import { abrirGrupoRegras } from "../fixtures/cadastro";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T620 — E193 (auditoria de 28/10): um só estilo de controle no assistente de cadastro. Em cada etapa, inventaria os
  controles de escolha à vista e classifica: "pilula" (botão/rótulo arredondado de chip), "cartao" (botão-cartão de
  escolha), "caixa" (checkbox quadrado à vista), "lista" (select nativo), "chave" (switch). Dentro do assistente não
  pode haver "caixa" nem "lista" (exceção anotada: o Estado/UF da busca de CEP, que nem aparece sem abrir a busca).
  A 1280 e 390 px.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t620.${sufixo}@lab.vivanomads.test`, nome: "Cora Controle", role: "owner" as const };
const ids: Record<string, string> = {};
const ETAPAS = ["tipo", "fotos", "endereco", "detalhes", "comodidades", "regras", "descricao", "preco", "disponibilidade", "revisao"] as const;

/** Inventário dos controles de escolha visíveis dentro do conteúdo do assistente (fora do rodapé). */
const inventario = (p: Page) =>
  p.evaluate(() => {
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 9): as duas linhas de rádio aprovadas da Disponibilidade ("Já está livre" /
    // "Escolher a data") são o desenho; ficam fora das caixas — a t2297 compara-as com as capturas aprovadas.
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): na Revisão, as linhas aprovadas de quem opera o imóvel (rádio) e das
    // declarações (caixa) são o desenho — a t2298 compara-as com as capturas aprovadas.
    const radioAprovado = (el: Element) =>
      // Asserção alterada (E1436 fatia central, 13/12): o Passo 4 é uma tela só, e as linhas aprovadas dos extras e do
      // padrão mínimo (v2-extra-*, v2-padrao-*, desenho E1328) ficam à vista em ?etapa=detalhes/comodidades; são o desenho.
      // Asserção alterada (E1436 fatia central, 13/12): no Passo 8, as duas linhas de rádio do consumo são o desenho
      // aprovado do E2330 (a t2388 exige o rádio nativo em consumo-fixed e consumo-real).
      !!el.closest("[data-testid=v2-ja-livre], [data-testid=v2-escolher-data], [data-testid^=v2-operacao-], [data-testid^=v2-declaracao-], [data-testid^=v2-extra-], [data-testid^=v2-padrao-], [data-testid=consumo-fixed], [data-testid=consumo-real]");
    const visivel = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && cs.opacity !== "0";
    };
    const raiz = document.querySelector("main") ?? document.body;
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 6): o bloco aprovado do Passo 6 (v2-regras: interruptores e linhas de
    // rádio do desenho) fica fora do inventário — a t2302 compara-o com as capturas aprovadas.
    // Asserção alterada (E1436 fatia central, 13/12): as condições dos pets abrem logo abaixo da regra, dentro do
    // v2-regras (v2-junto-pets); seguem no inventário como seguiam no grupo fechado de antes.
    const fora = (el: Element) =>
      !!el.closest("[data-testid=assistente-rodape], header, nav, [role=dialog]") ||
      (!!el.closest("[data-testid=v2-regras]") && !el.closest("[data-testid^=v2-junto-]"));
    const achados: Record<string, string[]> = { caixa: [], lista: [], chave: [], pilula: [], cartao: [] };
    const rot = (el: Element) => (el.getAttribute("data-testid") || (el.textContent ?? "").trim().slice(0, 40) || el.getAttribute("aria-label") || "").replace(/\s+/g, " ");
    for (const el of Array.from(raiz.querySelectorAll("input[type=checkbox], input[type=radio]"))) {
      if (fora(el) || radioAprovado(el) || !visivel(el)) continue;
      achados.caixa.push(`${(el as HTMLInputElement).type}:${rot(el.closest("label") ?? el)}`);
    }
    for (const el of Array.from(raiz.querySelectorAll("select"))) if (!fora(el) && visivel(el)) achados.lista.push(rot(el.closest("label") ?? el));
    for (const el of Array.from(raiz.querySelectorAll("[role=switch]"))) if (!fora(el) && visivel(el)) achados.chave.push(rot(el.closest("label") ?? el));
    for (const el of Array.from(raiz.querySelectorAll("button[aria-pressed], button[role=radio], button[role=checkbox], [role=radio], [role=checkbox], label:has(> input.sr-only)"))) {
      if (fora(el) || !visivel(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const pilula = parseFloat(cs.borderTopLeftRadius) >= r.height / 2 - 1;
      achados[pilula ? "pilula" : "cartao"].push(rot(el));
    }
    return Object.fromEntries(Object.entries(achados).map(([k, v]) => [k, [...new Set(v)]]));
  });

/** E193 (reteste de 29/10): liga os blocos opcionais um de cada vez, para o inventário ver os controles de dentro deles (pets, festas, visitas). */
async function abrirBlocos(p: Page) {
  const desligados = p.locator('[data-testid^="bloco-"][data-testid$="-toggle"][aria-checked="false"]');
  for (let i = 0; i < 12 && (await desligados.count()) > 0; i++) {
    const id = (await desligados.first().getAttribute("data-testid"))!;
    await p.getByTestId(id).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await p.getByTestId(id).click({ timeout: 10_000 });
    await expect(p.getByTestId(id)).toHaveAttribute("aria-checked", "true", { timeout: 10_000 });
  }
  await p.waitForTimeout(400);
}

test.describe("T620 — E193: um só estilo de controle no cadastro", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  // Sem "serial": a 390 roda mesmo se a 1280 falhar (a rodada "antes" mostra as duas larguras).
  test.describe.configure({ timeout: 240_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    ids.rascunho = await criarImovelPronto(ids.dono, `Rascunho t620 ${sufixo}`);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — nenhuma caixa quadrada, lista suspensa nem pílula nas 10 etapas`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      const falhas: string[] = [];
      for (const etapa of ETAPAS) {
        await p.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=${etapa}`, { waitUntil: "domcontentloaded" });
        await expect(p.getByTestId("assistente-rodape")).toBeVisible({ timeout: 30_000 });
        await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        // E1328 (etapa D, Passo 6, W-1): os opcionais do real moram em grupos fechados; abrem-se para o inventário.
        if (etapa === "regras") for (const g of ["convivencia", "pedido"] as const) await abrirGrupoRegras(p, g);
        await abrirBlocos(p);
        const inv = await inventario(p);
        console.log(`t620 ${largura} ${etapa}`, JSON.stringify(inv));
        if (inv.caixa.length) falhas.push(`${etapa}: caixas ${inv.caixa.join(" | ")}`);
        if (inv.lista.length) falhas.push(`${etapa}: listas ${inv.lista.join(" | ")}`);
        if (inv.pilula.length) falhas.push(`${etapa}: pílulas ${inv.pilula.join(" | ")}`);
        if (["comodidades", "regras", "preco", "disponibilidade", "revisao"].includes(etapa)) await p.screenshot({ path: `${SAIDA}/t620-${etapa}-${largura}.png`, fullPage: true });
      }
      expect(falhas, falhas.join("\n")).toEqual([]);
      await p.context().close();
    });
  }
});
