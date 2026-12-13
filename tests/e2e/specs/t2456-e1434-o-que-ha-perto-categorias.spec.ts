import { abrirGrupoComodidades } from "../fixtures/cadastro";
import { test, expect, type Route } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2456 — E1434 (mockup aprovado pelo Daniel em 11/12/2026: e1434-o-que-ha-perto-categorias.html) @E1434. A 390 e 1280:
   1. Cadastro (Telas 1 e 2): "O que há perto" com as categorias do mockup, na ordem — Saúde, Educação, Mercado, Comer e
      beber, Corpo e bem-estar, Trabalho e serviços, Transporte, Lazer; cada lugar com a distância e o interruptor; o
      desligado diz "desligado, não aparece"; Lazer sem nada: "Nada achado nesta categoria." com "Adicionar um lugar";
      no fim, "Faltou algum lugar que você conhece?".
   2. Página do imóvel (Tela 3): a nota "O que há perto.", os filtros ("Tudo" + as categorias com lugar) e a frase das
      distâncias; o lugar desligado não aparece; o filtro mostra só a categoria escolhida.
  A busca do cadastro é simulada pela rota (como na t431); a página lê o que está gravado.
*/
const SAIDA = "tests/laboratorio/saida";
const L = (tipo: string, categoria: string, nome: string, distanciaM: number) => ({ tipo, categoria, nome, distanciaM, lat: -18.9, lng: -48.26 });
// Os lugares das Telas 1 e 2 do mockup.
const ACHADOS = [
  L("hospital", "saude", "HC-UFU (lab)", 1000),
  L("farmacia", "saude", "Farmácia São Paulo (lab)", 600),
  L("universidade", "educacao", "UFU, Campus Umuarama (lab)", 1400),
  L("mercado", "mercado", "Supermercado D'Ville (lab)", 900),
  L("padaria", "mercado", "Padaria Pão Dourado (lab)", 450),
  L("restaurante", "comer_beber", "Restaurante Sabor Mineiro (lab)", 700),
  L("cafe", "comer_beber", "Café Aroma (lab)", 1100),
  L("academia", "bem_estar", "Academia Corpo Livre (lab)", 800),
  L("salao", "bem_estar", "Salão Bella Praça (lab)", 500),
  L("salao", "bem_estar", "Barbearia do Zé (lab)", 1300),
  L("coworking", "trabalho", "Coworking Espaço Udi (lab)", 1600),
  L("banco", "trabalho", "Banco do Brasil (lab)", 1200),
  L("terminal", "transporte", "Terminal Central (lab)", 1800),
];
const ORDEM = ["saude", "educacao", "mercado", "comer_beber", "bem_estar", "trabalho", "transporte", "lazer"];
const ROTULOS = ["Saúde", "Educação", "Mercado", "Comer e beber", "Corpo e bem-estar", "Trabalho e serviços", "Transporte", "Lazer"];

test.describe("T2456 — E1434: O que há perto, mais categorias @E1434", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t2456.${sufixo}@lab.vivanomads.test`, nome: "Cida Perto", role: "owner" as const };
  const ids: { dono?: string; rascunho?: string; ativo?: string; longe390?: string; longe1280?: string } = {};

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await criarImovelPronto(ids.dono, `Casa perto ${sufixo}`);
    const { data } = await adm().from("properties").select("draft_data").eq("id", ids.rascunho).single();
    const d: Record<string, unknown> = { ...((data?.draft_data as Record<string, unknown>) ?? {}), cep: "38402-288", street: "Avenida Comendador Alexandrino Garcia", numero: "3441", city: "Uberlândia", uf: "MG" };
    delete d.proxOsm;
    await adm().from("properties").update({ draft_data: d }).eq("id", ids.rascunho);
    ids.ativo = await criarImovelPronto(ids.dono, `Casa com varanda ${sufixo}`, { ativo: true, preco: 2800 });
    // O caso da prova ao vivo (teste 3): um imóvel por largura — a página do anúncio é cacheada por 60 s (revalidate)
    // e o spec grava as proximidades direto no banco; reusar o "ativo" faria a página mostrar a lista do teste 2.
    ids.longe390 = await criarImovelPronto(ids.dono, `Casa afastada 390 ${sufixo}`, { ativo: true, preco: 2600 });
    ids.longe1280 = await criarImovelPronto(ids.dono, `Casa afastada 1280 ${sufixo}`, { ativo: true, preco: 2600 });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const w of [390, 1280]) {
    test(`1. a ${w} px: cadastro com as categorias do mockup`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await p.route("**/api/proximidades", (r: Route) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ itens: ACHADOS, fonte: "lab" }) }));
      await p.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
      await abrirGrupoComodidades(p, "perto");
      const bloco = p.getByTestId("proximidades-osm");
      await expect(bloco).toHaveAttribute("data-estado", "achou", { timeout: 30_000 });
      await expect(bloco).toContainText("O que há perto");
      await expect(p.getByTestId("proximidades-achamos")).toHaveText("Achamos pelo endereço, num raio de 2 km. Desligue o que não quiser mostrar no anúncio.");

      const ordem = await bloco.locator("[data-testid^='proximidades-cat-']").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
      expect(ordem).toEqual(ORDEM.map((c) => `proximidades-cat-${c}`));
      for (const [i, c] of ORDEM.entries()) await expect(p.getByTestId(`proximidades-cat-${c}`).locator("h4")).toHaveText(ROTULOS[i]);
      for (const [c, n] of [["saude", 2], ["educacao", 1], ["mercado", 2], ["comer_beber", 2], ["bem_estar", 3], ["trabalho", 2], ["transporte", 1], ["lazer", 0]] as const) {
        await expect(p.getByTestId(`proximidades-cat-${c}`), c).toHaveAttribute("data-qtd", String(n));
      }
      await expect(p.getByTestId("proximidades-cat-comer_beber")).toContainText("Restaurante Sabor Mineiro (lab)");
      await expect(p.getByTestId("proximidades-cat-transporte").getByTestId("proximidade-distancia")).toHaveText("a 1,8 km");

      // Desligar a Barbearia (Tela 2): pede confirmação e fica "desligado, não aparece".
      const barbearia = bloco.getByTestId("proximidade-item").filter({ hasText: "Barbearia do Zé" });
      await barbearia.getByTestId("proximidade-mostrar").click();
      await barbearia.getByTestId("proximidade-ocultar-confirmar").click();
      await expect(barbearia).toHaveAttribute("data-mostrar", "0");
      await expect(barbearia.getByTestId("proximidade-distancia")).toHaveText("a 1,3 km · desligado, não aparece");

      // Lazer sem nada: a frase e o "Adicionar um lugar" ali mesmo, que abre o formulário.
      const lazer = p.getByTestId("proximidades-cat-lazer");
      await expect(lazer).toContainText("Nada achado nesta categoria.");
      await expect(p.getByTestId("proximidades-faltou")).toContainText("Faltou algum lugar que você conhece?");
      await bloco.scrollIntoViewIfNeeded();
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await bloco.screenshot({ path: `${SAIDA}/t2456-cadastro-${w}.png` });
      await lazer.getByTestId("proximidades-adicionar-na-categoria").click();
      await expect(p.getByTestId("proximidade-manual-nome")).toBeVisible();
      await expect(p.getByTestId("proximidade-manual-categoria")).toContainText("Comer e beber");
      await p.context().close();
    });

    test(`2. a ${w} px: página do imóvel com a nota, os filtros e a frase das distâncias`, async ({ page }) => {
      await adm().from("property_proximities").delete().eq("property_id", ids.ativo!);
      const linha = (category: string, name: string, tipo: string, distancia_m: number, sort_order: number, oculto = false) => ({ property_id: ids.ativo, category, name, tipo, origem: "osm", distancia_m, oculto, sort_order });
      const { error } = await adm().from("property_proximities").insert([
        linha("saude", "HC-UFU (lab)", "hospital", 1000, 0),
        linha("comer_beber", "Restaurante Sabor Mineiro (lab)", "restaurante", 700, 1),
        linha("bem_estar", "Salão Bella Praça (lab)", "salao", 500, 2),
        linha("bem_estar", "Barbearia do Zé (lab)", "salao", 1300, 3, true),
      ]);
      expect(error).toBeNull();
      await page.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await page.goto(`/imoveis/${ids.ativo}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("perto-nota")).toHaveText("O que há perto. Quem fica de 30 a 180 dias vive o bairro. Estas são as referências a até 2 km do imóvel.", { timeout: 30_000 });
      const filtros = page.getByTestId("perto-filtros");
      await expect(filtros.getByRole("button")).toHaveText(["Tudo", "Saúde", "Comer e beber", "Corpo e bem-estar"]);
      const grupos = page.getByTestId("perto-categorias");
      await expect(grupos.locator("[data-testid^='perto-cat-']")).toHaveCount(3);
      await expect(grupos).not.toContainText("Barbearia do Zé");
      await expect(page.getByTestId("perto-distancias")).toHaveText("Distâncias medidas a partir do endereço do imóvel, conferidas pelo proprietário.");
      await page.getByTestId("perto-filtro-comer_beber").click();
      await expect(page.getByTestId("perto-filtro-comer_beber")).toHaveAttribute("aria-pressed", "true");
      await expect(grupos.locator("[data-testid^='perto-cat-']")).toHaveCount(1);
      await expect(grupos).toContainText("Restaurante Sabor Mineiro (lab)");
      await page.getByTestId("perto-filtro-tudo").click();
      await expect(grupos.locator("[data-testid^='perto-cat-']")).toHaveCount(3);
      await page.locator('section[aria-labelledby="localizacao-title"]').screenshot({ path: `${SAIDA}/t2456-pagina-${w}.png` });
    });

    // Defeito do Gerente (prova ao vivo de 14/12, E1454 fatia 3): "a até 2 km" com um hospital a 3,4 km em destaque.
    // A frase diz o raio real do que o bloco mostra; o lugar longe continua na lista (o mockup do anúncio mostra-os).
    test(`3. a ${w} px: lugar a 3,4 km → a nota diz 3,4 km, nunca 2 km`, async ({ page }) => {
      const id = w === 390 ? ids.longe390! : ids.longe1280!;
      await adm().from("property_proximities").delete().eq("property_id", id);
      const { error } = await adm().from("property_proximities").insert([
        { property_id: id, category: "saude", name: "Hospital Santa Mônica (lab)", tipo: "hospital", origem: "osm", distancia_m: 3400, oculto: false, sort_order: 0 },
        { property_id: id, category: "comer_beber", name: "Restaurante Sabor Mineiro (lab)", tipo: "restaurante", origem: "osm", distancia_m: 700, oculto: false, sort_order: 1 },
      ]);
      expect(error).toBeNull();
      await page.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("perto-nota")).toHaveText("O que há perto. Quem fica de 30 a 180 dias vive o bairro. Estas são as referências a até 3,4 km do imóvel.", { timeout: 30_000 });
      await expect(page.getByTestId("perto-categorias")).toContainText("Hospital Santa Mônica (lab)");
      await expect(page.getByTestId("perto-categorias")).toContainText("3,4 km");
      await page.locator('section[aria-labelledby="localizacao-title"]').screenshot({ path: `${SAIDA}/t2456-pagina-longe-${w}.png` });
    });
  }
});
