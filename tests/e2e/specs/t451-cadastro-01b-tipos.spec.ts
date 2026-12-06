// Portão pós-#1500 (Pista C, 29/10): o E193 (#1496) trocou listas e caixas por pílulas e cartões no assistente e no editor; roda no lab-crítico deste PR.
import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { TITULO_PASSO } from "../fixtures/cadastro";

/*
  T451 — Cadastro 01-b (E87) + E102-A. Só no laboratório.
   1. Passo 1, a 390 e 1280 px (E1328, etapa D — o desenho aprovado): os 9 tipos à vista, em linhas a toda a largura, cada
      uma com a foto à esquerda e o nome; nada cortado; nenhum chip nem "Outros tipos". A linha marcada leva o contorno e o
      visto. (Antes, E607: grade de 3 com "Ver mais tipos".)
   2. E102-A: na Revisão, o bloco "Dados da chácara/sítio" mostra os valores preenchidos; o subtítulo do Passo 9 sem
      "aluguel".
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.tipos.${sufixo}@lab.vivanomads.test`, nome: "Tina Tipos", role: "owner" as const };
const ids: { dono?: string; chacara?: string } = {};
const SAIDA = "tests/laboratorio/saida";
// E1328 (etapa D — Passo 1): a ordem e os rótulos do desenho aprovado (TIPOS_ASSISTENTE).
const ROTULOS = ["Apartamento", "Casa", "Studio / kitnet", "Casa de condomínio", "Cobertura", "Loft", "Flat / apart-hotel", "Quarto privativo", "Chácara/Sítio"];

test.describe("T451 — Cadastro 01-b: 9 tipos em cartões-foto; E102-A", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.chacara = await criarImovelPronto(ids.dono, `Chácara Revisão ${sufixo}`);
    const { error } = await adm()
      .from("properties")
      // O rascunho retomado (?draft=) lê o que a tela gravou em draft_data: tipo e os dados da chácara com o ponto.
      .update({
        property_type: "chacara",
        draft_data: { propertyType: "chacara", chacara: { acesso: "asfalto", internet: "fibra", ponto: { lat: -18.95, lng: -48.4 } } },
      })
      .eq("id", ids.chacara);
    expect(error).toBeNull();
  });

  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 1280] as const) {
    test(`1. a ${w} px (E1328, etapa D): os 9 tipos à vista em linhas, foto à esquerda, nada cortado; sem chips`, async ({ browser }) => {
      const page = await entrar(browser, dono.email, senha);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await page.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
      // E1328 (etapa D — Passo 1): o grupo é o <fieldset> com a legenda "Tipo do imóvel" dentro de v2-conteudo (antes, o
      // radiogroup da grade); cada tipo é a linha v2-tipo-{valor}, uma label com o rádio nativo.
      const grupo = page.getByTestId("v2-conteudo").getByRole("group", { name: "Tipo do imóvel" });
      await expect(grupo).toBeVisible({ timeout: 30_000 });
      const linhas = grupo.locator('label[data-testid^="v2-tipo-"]');
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): os NOVE tipos à vista de saída, na ordem do desenho aprovado (antes,
      // E607: Casa, Apartamento e Quarto à vista e "Ver mais tipos" abria os outros; o botão saiu). Nenhuma seta nem carrossel.
      await expect(linhas).toHaveCount(9);
      expect((await linhas.allTextContents()).map((t) => t.trim())).toEqual(ROTULOS);
      await expect(grupo.getByRole("radio")).toHaveCount(9);
      await expect(page.getByTestId("tipos-seta-direita")).toHaveCount(0);
      await expect(page.getByTestId("tipos-ver-mais")).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t451-tipos-${w}.png` });

      // Todos com foto, sem selo por cima (E265); nenhum chip nem "Outros tipos".
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): a foto da linha é decorativa (alt="", o nome do tipo é o texto da
      // label que dá nome ao rádio); antes, cada cartão tinha o alt "Foto de …".
      const fotos = grupo.locator("img");
      await expect(fotos).toHaveCount(9);
      for (const f of await fotos.evaluateAll((els) => els.map((e) => ({ alt: e.getAttribute("alt"), src: e.getAttribute("src") ?? "" })))) {
        expect(f.alt).toBe("");
        expect(f.src).not.toBe("");
      }
      for (const rotulo of ROTULOS) await expect(grupo.getByRole("radio", { name: rotulo, exact: true })).toHaveCount(1);
      await expect(grupo.getByTestId("selo-ilustrativa")).toHaveCount(0);
      await expect(page.getByText("Outros tipos")).toHaveCount(0);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o desenho novo são linhas a toda a largura, uma por linha nas duas
      // larguras, com a foto à esquerda do nome (antes, E607: 3 cartões por linha no computador e 1 no celular). Nenhuma
      // linha nem rótulo cortado; a página não rola de lado.
      const m = await grupo.evaluate((g) => {
        const gr = g.getBoundingClientRect();
        const ls = [...g.querySelectorAll('label[data-testid^="v2-tipo-"]')];
        const tops = [...new Set(ls.map((c) => Math.round(c.getBoundingClientRect().top)))];
        return {
          porLinha: [...new Set(tops.map((t) => ls.filter((c) => Math.round(c.getBoundingClientRect().top) === t).length))],
          todaALargura: ls.every((c) => Math.abs(c.getBoundingClientRect().width - gr.width) <= 1),
          fotoAEsquerda: ls.every((c) => {
            const img = c.querySelector("img")!.getBoundingClientRect();
            const rot = c.querySelector("span")!.getBoundingClientRect();
            return img.right <= rot.left + 1;
          }),
          cortados: ls.filter((c) => {
            const r = c.getBoundingClientRect();
            const rot = c.querySelector("span") as HTMLElement | null;
            return r.right > gr.right + 1 || r.left < gr.left - 1 || (!!rot && rot.scrollWidth > rot.clientWidth + 1);
          }).length,
        };
      });
      expect(m).toEqual({ porLinha: [1], todaALargura: true, fotoAEsquerda: true, cortados: 0 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.screenshot({ path: `${SAIDA}/t451-tipos-todos-${w}.png`, fullPage: true });

      // Marcar um tipo: o contorno verde e o visto na linha marcada (antes, o selo tipo-marcado do cartão).
      const chacara = grupo.getByTestId("v2-tipo-chacara");
      await chacara.click();
      await expect(chacara.locator("input")).toBeChecked();
      await expect(chacara).toHaveClass(/\bborder-forest\b/);
      await expect(chacara).toHaveClass(/\boutline\b/);
      await expect(chacara.locator("svg")).toBeVisible();
      await expect(grupo.getByTestId("v2-tipo-apartamento").locator("svg")).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t451-tipos-chacara-${w}.png` });
      await page.context().close();
    });
  }

  test("3. Chácara/Sítio abre o bloco rural do Passo 4 (linha fixa e os 3 campos)", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.goto(`/dashboard/imoveis/novo?draft=${ids.chacara}&etapa=detalhes`, { waitUntil: "domcontentloaded" });
    const campos = page.getByTestId("campos-chacara");
    await expect(campos.getByTestId("chacara-linha-fixa")).toHaveText(
      "Anuncie só a casa para morar. Uso da terra para plantio ou criação não entra no anúncio.",
      { timeout: 30_000 },
    );
    await expect(campos.getByTestId("chacara-acesso-asfalto")).toBeChecked();
    await expect(campos.getByTestId("chacara-internet-fibra")).toBeChecked();
    await page.context().close();
  });

  test("2. E102-A: a Revisão mostra os dados da chácara/sítio preenchidos; Passo 9 sem 'aluguel'", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.goto(`/dashboard/imoveis/novo?draft=${ids.chacara}&etapa=revisao`, { waitUntil: "domcontentloaded" });
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, W-1): os dados da chácara/sítio moram no grupo fechado "Dados da
    // chácara" da Revisão (opcional, não trava a publicação); abre-se pelo título antes de conferir as linhas.
    const grupo = page.getByTestId("v2-grupo-chacara");
    await expect(grupo).toBeVisible({ timeout: 30_000 });
    await expect(grupo).not.toHaveAttribute("open", /.*/);
    await grupo.locator(":scope > summary").click();
    const bloco = grupo.getByTestId("revisao-chacara");
    await expect(bloco).toBeVisible({ timeout: 30_000 });
    await expect(bloco).toContainText("Dados da chácara/sítio");
    await expect(bloco.getByTestId("revisao-chacara-acesso")).toHaveText("Acesso: Asfalto");
    await expect(bloco.getByTestId("revisao-chacara-internet")).toHaveText("Internet: Fibra");
    await expect(bloco.getByTestId("revisao-chacara-ponto")).toHaveText("Ponto marcado no mapa");
    await expect(bloco.getByTestId("revisao-chacara-ponto").getByLabel("feito")).toBeVisible();
    await bloco.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SAIDA}/t451-revisao-chacara.png` });

    await page.goto(`/dashboard/imoveis/novo?draft=${ids.chacara}&etapa=disponibilidade`, { waitUntil: "domcontentloaded" });
    // MUDANÇA DECLARADA (E1328, etapa D — Passo 9): o Passo 9 tem o cabeçalho do desenho aprovado (a pergunta, sem o
    // subtítulo antigo "Escolha a partir de quando…"); espera-se o título dele antes de ler a página.
    await expect(page.getByTestId("passo-titulo")).toHaveText(TITULO_PASSO.disponibilidade, { timeout: 30_000 });
    expect(await page.locator("main").innerText()).not.toMatch(/alugu/i);
    await page.context().close();
  });
});
