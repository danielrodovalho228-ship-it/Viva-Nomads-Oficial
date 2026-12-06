import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirPortaoDaIdentidade } from "../fixtures/fechamento-identidade";

/*
  T2270 — E1332 + E1334 (PR 4368, ORDEM-DUET-1899): o cartão da caução no Fechamento, MEDIDO no navegador a 390 px.
  E1332: a tabela de blocos cabia mal (largura mínima de 380 px numa caixa de ~290 px) e a coluna "Desembolso" ficava
  escondida atrás da rolagem lateral. A spec exige: a tabela não rola, a última coluna termina dentro da caixa, e a página
  não ganha rolagem lateral.
  E1334: a linha do cadeado ("O depósito vai para uma conta poupança…") era um parágrafo flex — o texto e cada <strong>
  viravam colunas estreitas. A spec exige um parágrafo normal em largura cheia: não flex, o <strong> corre na mesma
  linha do texto que o antecede, e a altura é a de um parágrafo, não a de quatro colunas.
  Também a 1280 px nada rola. Laboratório; não é prova ao vivo no site.
*/
const emDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2270.${sufixo}@lab.vivanomads.test`, nome: "Dora Tabela Sobrenome", role: "owner" as const };
const inq = { email: `inq.t2270.${sufixo}@lab.vivanomads.test`, nome: "Iris Tabela Sobrenome", role: "tenant" as const };
const ids: { dono?: string; inq?: string; imovel?: string; lead?: string } = {};
const continuar = (page: Page) => page.getByRole("button", { name: /continuar/i });

async function medirTabela(tabela: Locator) {
  return tabela.evaluate((t) => {
    const caixa = t.parentElement!;
    const ultima = [...t.querySelectorAll("th")].pop()!.getBoundingClientRect();
    const c = caixa.getBoundingClientRect();
    return {
      rolagem: caixa.scrollWidth - caixa.clientWidth,
      ultimaDireita: Math.round(ultima.right),
      caixaDireita: Math.round(c.right),
      pagina: document.documentElement.scrollWidth - innerWidth,
    };
  });
}

async function medirCadeado(linha: Locator) {
  return linha.evaluate((p) => {
    const forte = p.querySelector("strong")!;
    const r = p.getBoundingClientRect();
    const elPai = p.parentElement!;
    const st = getComputedStyle(elPai);
    const pai = { width: elPai.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) };
    // O primeiro pedaço de texto antes do <strong>: num parágrafo normal, o <strong> começa à direita dele na mesma
    // linha (ou na linha seguinte, junto da margem esquerda) — nunca numa coluna própria com o topo alinhado ao do texto.
    const faixa = document.createRange();
    faixa.setStart(p, 0);
    faixa.setEndBefore(forte);
    const antes = [...faixa.getClientRects()].filter((x) => x.width > 0);
    const fimDoTexto = antes.length ? antes[antes.length - 1] : null;
    const f = forte.getClientRects()[0];
    return {
      display: getComputedStyle(p).display,
      largura: Math.round(r.width),
      larguraDoPai: Math.round(pai.width),
      altura: Math.round(r.height),
      forteNaLinhaDoTexto: fimDoTexto ? Math.abs(f.top - fimDoTexto.top) < 4 || Math.round(f.left) <= Math.round(r.left) + 24 : false,
    };
  });
}

test.describe("T2270 — o cartão da caução cabe a 390 px (E1332 tabela, E1334 cadeado)", () => {
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq]);
    ids.imovel = await criarImovelPronto(ids.dono, `[TESTE QA] Studio t2270 ${sufixo}`, { ativo: true, preco: 2800 });
    await adm()
      .from("properties")
      .update({ condo_fee: 0, utilities_mode: "fixed", utilities_estimate: 250, prep_fee: 300, checkout_cleaning_enabled: false, checkout_cleaning_fee: 0, limpeza_estadia: null, min_period_days: 30, max_period_days: 180 })
      .eq("id", ids.imovel);
    const { data, error } = await adm()
      .from("leads")
      .insert({ owner_id: ids.dono, tenant_id: ids.inq, property_id: ids.imovel, status: "accepted", inicio_desejado: emDias(30), fim_desejado: emDias(150) })
      .select("id")
      .single();
    if (error) throw error;
    ids.lead = data.id as string;
  });

  test.afterAll(async () => {
    if (ids.lead) await adm().from("leads").delete().eq("id", ids.lead);
    await apagarContas([ids.dono, ids.inq]);
  });

  test("a 390 px a tabela não rola e o Desembolso fica à vista; a linha do cadeado é um parágrafo em largura cheia", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/dashboard/fechamento?c=${ids.lead}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Candidatura e verificação" })).toBeVisible({ timeout: 30_000 });
    await abrirPortaoDaIdentidade(page);
    await continuar(page).click();
    await page.getByRole("radio", { name: /caução/i }).and(page.locator(":not([disabled])")).first().click();

    const tabela = page.locator('[data-testid="garantia-bloco-1"]').locator("xpath=ancestor::table[1]");
    await tabela.waitFor({ timeout: 20_000 });
    await expect(tabela.locator("th").last()).toHaveText("Desembolso");
    const linha = page.locator("p", { has: page.locator("strong", { hasText: "conta poupança" }) });
    await linha.waitFor({ timeout: 10_000 });

    for (const w of [390, 1280]) {
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await tabela.scrollIntoViewIfNeeded();
      const t = await medirTabela(tabela);
      expect(t.rolagem, `${w} px: a tabela não rola de lado (${JSON.stringify(t)})`).toBeLessThanOrEqual(0);
      expect(t.ultimaDireita, `${w} px: a coluna Desembolso termina dentro da caixa`).toBeLessThanOrEqual(t.caixaDireita);
      expect(t.pagina, `${w} px: a página não rola de lado`).toBeLessThanOrEqual(0);
      await expect(tabela.locator('[data-testid="garantia-bloco-1"] td').last()).toBeInViewport();

      const c = await medirCadeado(linha);
      expect(c.display, `${w} px: a linha do cadeado não é flex (${JSON.stringify(c)})`).toBe("block");
      expect(c.largura, `${w} px: a linha ocupa a largura do cartão`).toBeGreaterThanOrEqual(c.larguraDoPai - 1);
      expect(c.forteNaLinhaDoTexto, `${w} px: o <strong> corre com o texto, não numa coluna própria`).toBe(true);
      if (w === 390) expect(c.altura, "390 px: altura de um parágrafo, não de colunas estreitas").toBeLessThan(220);
    }
  });
});
