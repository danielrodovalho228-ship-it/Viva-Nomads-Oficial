import { test, expect, type Page, type Locator, type APIRequestContext } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { comPrecos } from "../fixtures/precos";

/*
  T245 — Regressão visual (adendo do Prompt 40): `toHaveScreenshot` em 20 telas (13 públicas e 7 logadas da
  matriz), a 390 e 1280 px. A linha de base fica versionada em tests/e2e/visual/t245-visual-regressao.spec.ts/
  (caminho estável, sem plataforma: ver snapshotPathTemplate no playwright.config.ts) e só muda no PR que muda
  aquela tela.

  Gerar / atualizar a linha de base (no mesmo ambiente do laboratório, com a base recém-semeada):
    npx playwright test t245 --update-snapshots          # todas
    npx playwright test t245 -g "home" --update-snapshots # só uma tela
  No laboratório do GitHub, quando falta a linha de base (ou ela mudou), o Playwright grava o print real em
  tests/e2e/.artifacts/<teste>/<nome>-actual.png, que vai no artefato "laboratorio-<run>": baixe, renomeie para
  <nome>.png e versione em tests/e2e/visual/t245-visual-regressao.spec.ts/.

  Estabilidade: fotos (img/vídeo/canvas), mapa, datas, contagens e avatares vão MASCARADOS; animações paradas;
  só a área visível (sem fullPage). Rode t245 ANTES do resto da suíte (ou isolado): outros specs criam imóveis
  e conversas no laboratório e mudariam as listas.
  Rodada L-33/L-4 (Pista C, 23/10 à noite): roda no lab-crítico do PR da vigia só para publicar o diff (esperado, obtido, diferença) para o QA do Muse; a linha de base só muda com o OK registrado.
*/
const LARGURAS = [390, 1280] as const;
const altura = (l: number) => (l === 390 ? 844 : 900);
/** ORDEM-DUET-2125: o imóvel 200 da semente do lab (idFixoDoImovel(200) em scripts/lab/seed-lab.mjs), data fixa 01/03/2028. */
const IMOVEL_DATA_FIXA = "0000c800-0000-4000-8000-000000000200";

/** O que muda sozinho entre rodadas: fotos, mapa, datas, contagens, nomes e códigos. */
function mascaras(page: Page): Locator[] {
  return [
    page.locator("img, video, canvas, svg image"),
    page.locator('[data-testid="busca-mapa"], [data-testid="mapa-busca"], .leaflet-container, .mapboxgl-map'),
    page.locator("time"),
    page.locator('[data-testid="titulo-busca"], [data-testid="cartao-disponivel"], [data-testid="cartao-nota"], [data-testid="atalho-total"]'),
    page.locator('[data-testid="marca-imovel"], [data-testid="aviso-testes"]'),
    page.locator('[data-visual="muda"]'),
  ];
}

async function pronta(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  // Rola até o fim e volta: carrega o que é preguiçoso e estabiliza o layout antes do print.
  await page.evaluate(async () => {
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((r) => setTimeout(r, 200));
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(300);
}

async function print(page: Page, nome: string, alvo?: Locator, tolerancia?: number, extras: Locator[] = []) {
  await pronta(page);
  const opcoes = { mask: [...mascaras(page), ...extras], ...(tolerancia ? { maxDiffPixelRatio: tolerancia } : {}) };
  if (alvo) {
    await alvo.scrollIntoViewIfNeeded();
    await expect(alvo).toHaveScreenshot(`${nome}.png`, opcoes);
  } else {
    await expect(page).toHaveScreenshot(`${nome}.png`, opcoes);
  }
}

async function idsNoAr(request: APIRequestContext): Promise<string[]> {
  const api = (await (await request.get("/api/properties")).json()) as unknown;
  const lista = (Array.isArray(api) ? api : ((api as { properties?: unknown[] }).properties ?? [])) as { id: string }[];
  return lista.map((p) => p.id).sort();
}

// ORDEM-DUET-1949 e 1961: a t245 INTEIRA corre no processo próprio do laboratório, antes do resto e com 1 worker. Outros
// specs mudam os dados que as capturas mostram: a t190 refaz a página da cidade (a 07) e a Etapa 2 da t2157 publica um
// anúncio que entra no destaque da home, na /buscar, nos parecidos e nos favoritos (a 02, 03, 04, 06 e 09 a 1280).
test.describe("T245 — Regressão visual (adendo do Prompt 40)", { tag: ["@processo-proprio"] }, () => {
  test.describe.configure({ timeout: 90_000 });

  for (const largura of LARGURAS) {
    test.describe(`públicas ${largura} px`, () => {
      test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: altura(largura) } });

      test("01 home (hero e busca)", async ({ page }) => {
        await page.goto("/", { waitUntil: "networkidle" });
        await print(page, `01-home-${largura}`);
      });

      test("02 home (cartões em destaque)", async ({ page }) => {
        await page.goto("/", { waitUntil: "networkidle" });
        const destaques = page.getByTestId("destaques-home");
        test.skip((await destaques.count()) === 0, "Home sem destaques nesta base.");
        await print(page, `02-home-cartoes-${largura}`, destaques);
      });

      test("03 /buscar", async ({ page }) => {
        await page.goto("/buscar", { waitUntil: "networkidle" });
        await print(page, `03-buscar-${largura}`);
      });

      test("04 /buscar com a folha de filtros aberta", async ({ page }) => {
        await page.goto("/buscar", { waitUntil: "networkidle" });
        // E82-A: a folha abre pela pílula "Mais filtros" da linha única (a mesma em toda largura).
        await page.getByTestId("pilula-mais").click();
        const folha = page.getByRole("dialog", { name: "Filtros" });
        await expect(folha).toBeVisible();
        // A contagem do botão muda com a base: o botão vai mascarado.
        await pronta(page);
        await expect(page).toHaveScreenshot(`04-buscar-folha-${largura}.png`, { mask: [...mascaras(page), folha.getByTestId("aplicar-filtros")] });
      });

      test("05 /favoritos vazio", async ({ page }) => {
        await page.goto("/favoritos", { waitUntil: "networkidle" });
        await pronta(page);
        // FALHA ESPERADA — E990 (julgamento do Gerente, 16/11/2026): a linha "Assistente Viva 24 h · resposta de uma pessoa
        // em até 24 h" sumiu do rodapé sem decisão. Com a lista vazia o rodapé aparece nesta tela, logo abaixo de
        // "Suporte:", por isso ela fica com a referência ANTIGA até o coordenador decidir restaurar ou remover a linha.
        // A 1280 px aparece também o E949 (o flutuante cobre o fim da frase do rodapé; correção no #3861).
        // A marca vem logo antes da comparação: o teste corre inteiro, e qualquer falha anterior continua reprovando. É
        // estrita: no dia em que a imagem voltar a bater, o teste acusa "esperava falhar, passou" — aí a referência se
        // atualiza e esta marca sai, no PR da correção.
        test.fail(
          true,
          largura === 1280
            ? "E990 e E949 (Gerente, 16/11/2026): rodapé sem a linha 'Assistente Viva 24 h' e flutuante sobre o fim da frase; referência antiga mantida até as correções"
            : "E990 (Gerente, 16/11/2026): rodapé sem a linha 'Assistente Viva 24 h'; referência antiga mantida até a decisão",
        );
        await print(page, `05-favoritos-vazio-${largura}`);
      });

      test("06 /favoritos com 2 imóveis", async ({ page, request }) => {
        const ids = (await idsNoAr(request)).slice(0, 2);
        test.skip(ids.length < 2, "Menos de 2 anúncios no ar nesta base.");
        await page.addInitScript((lista) => {
          localStorage.setItem("vivanomads-favorites", JSON.stringify({ state: { owner: null, ids: lista }, version: 0 }));
        }, ids);
        await page.goto("/favoritos", { waitUntil: "networkidle" });
        await expect(page.getByTestId("favoritos-grade")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
        await pronta(page);
        await print(page, `06-favoritos-${largura}`);
      });

      // ORDEM-DUET-1949: corre num processo próprio, ANTES do resto, no lab-crítico (a t190 refaz a página da cidade).
      test("07 /cidades/uberlandia", async ({ page }) => {
        await page.goto("/cidades/uberlandia", { waitUntil: "networkidle" });
        await print(page, `07-cidade-uberlandia-${largura}`);
      });

      test("08 página do imóvel (topo)", async ({ page }) => {
        // ASSERÇÃO ALTERADA (ORDEM-DUET-2125, caminho a): o alvo era o anúncio de exemplo ube-001, cuja data
        // "Disponível a partir de" o servidor calcula com o relógio real (emDias) — a base envelhecia a cada dia. Agora é
        // o imóvel 200 da semente do lab (scripts/lab/seed-lab.mjs), com available_from LITERAL 2028-03-01. Mesma
        // captura do topo, mesma tolerância. Perto de 2028, regenerar esta base é manutenção nomeada.
        await page.goto(`/imoveis/${IMOVEL_DATA_FIXA}`, { waitUntil: "networkidle" });
        await expect(page.getByText("01/03/2028").filter({ visible: true }).first(), "a linha da data fixa está no topo").toBeVisible();
        await print(page, `08-imovel-${largura}`);
      });

      // ORDEM-DUET-2009 §5 (fugitivos Y1b, Y3b, Y4, Y5 do 4404/H14): a 08 fotografa só o topo, e o bloco "Fora do total
      // mensal" (pagamentos únicos, pet, caução) fica abaixo da dobra — a trava de tela não o cobria. A 08b vai ao bloco:
      // lê o estilo CALCULADO (pega o que vem de CSS, estilo em linha ou herança, não só a classe escrita) do bloco, dos
      // antepassados até ao cartão do preço (exclusive) e dos filhos, e fotografa o bloco.
      test("08b página do imóvel — bloco 'Fora do total mensal' (abaixo da dobra)", async ({ page }) => {
        await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
        const bloco = page.getByTestId("taxas-itemizadas");
        await expect(bloco).toHaveCount(1);
        await bloco.scrollIntoViewIfNeeded();
        await expect(bloco).toBeVisible();
        const achados = await bloco.evaluate((ul) => {
          const cartao = ul.closest("#cartao-preco");
          const out: string[] = [];
          if (!cartao) return ["o bloco não está dentro do cartão do preço (#cartao-preco)"];
          const nome = (el: Element) => `${el.tagName.toLowerCase()}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}${el.getAttribute("data-taxa") ? `[taxa=${el.getAttribute("data-taxa")}]` : ""}`;
          const caixa = (el: Element, onde: string) => {
            const s = getComputedStyle(el);
            const px = (v: string) => parseFloat(v) || 0;
            if (s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent") out.push(`${onde} ${nome(el)}: fundo ${s.backgroundColor}`);
            if (s.backgroundImage !== "none") out.push(`${onde} ${nome(el)}: imagem de fundo`);
            for (const c of ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"] as const)
              if (px(s[c]) > 0) { out.push(`${onde} ${nome(el)}: raio ${s[c]}`); break; }
            const lados = [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(px);
            if (lados[1] > 0 || lados[2] > 0 || lados[3] > 0) out.push(`${onde} ${nome(el)}: borda além do traço de cima (${lados.join("/")})`);
            if (s.boxShadow !== "none") out.push(`${onde} ${nome(el)}: sombra/anel ${s.boxShadow}`);
            if (s.outlineStyle !== "none" && px(s.outlineWidth) > 0) out.push(`${onde} ${nome(el)}: contorno`);
            if (s.textTransform !== "none") out.push(`${onde} ${nome(el)}: text-transform ${s.textTransform}`);
            if (s.fontVariantCaps !== "normal") out.push(`${onde} ${nome(el)}: versaletes ${s.fontVariantCaps}`);
            if (s.letterSpacing !== "normal" && px(s.letterSpacing) > 0) out.push(`${onde} ${nome(el)}: espaçamento de letras ${s.letterSpacing}`);
          };
          caixa(ul, "bloco");
          for (const el of ul.querySelectorAll("*")) caixa(el, "dentro");
          for (let a = ul.parentElement; a && a !== cartao; a = a.parentElement) caixa(a, "à volta");
          // Caixa alta herdada do cartão também conta (o texto sai em maiúsculas).
          const sc = getComputedStyle(cartao);
          if (sc.textTransform !== "none") out.push(`cartão: text-transform ${sc.textTransform}`);
          if (sc.fontVariantCaps !== "normal") out.push(`cartão: versaletes ${sc.fontVariantCaps}`);
          // O traço de cima da secção (como o "Total por mês").
          const s = getComputedStyle(ul);
          if (!(parseFloat(s.borderTopWidth) > 0)) out.push("bloco: sem o traço de cima");
          return out;
        });
        expect(achados, "caixa ou caixa alta no bloco 'Fora do total mensal' (estilo calculado)").toEqual([]);
        // O título é lido como se vê (innerText aplica o text-transform): igual, sem maiúsculas.
        expect(await bloco.locator("li").first().innerText()).toBe("Fora do total mensal");
        await print(page, `08b-imovel-fora-do-total-${largura}`, bloco);
      });

      test("09 imóveis parecidos", async ({ page }) => {
        await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
        const bloco = page.getByTestId("imoveis-parecidos");
        test.skip((await bloco.count()) === 0, "Sem parecidos nesta base.");
        // Quais parecidos entram, quantos e em que ordem muda a cada base semeada (e com isso a altura do bloco).
        // Para ficar determinística, a tela compara só o PRIMEIRO cartão do bloco, com o conteúdo do anúncio
        // trocado por um texto fixo de mesma estrutura (bairro + nota, título, preço, síntese): o que se compara
        // é a FORMA do cartão (foto 4:3 com raio 12, coração, linhas, tipografia e espaçamento), não os dados.
        const cartao = bloco.getByTestId("cartao-imovel").first();
        await cartao.scrollIntoViewIfNeeded();
        await cartao.evaluate((el) => {
          const por = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
          const texto = (id: string, t: string) => {
            const n = por(id);
            if (n) n.textContent = t;
          };
          texto("cartao-local", "Centro, Uberlândia");
          const nota = por("cartao-local")?.nextElementSibling as HTMLElement | null;
          if (nota) nota.textContent = "Novo na plataforma";
          texto("cartao-titulo", "Imóvel mobiliado de exemplo");
          texto("cartao-preco-mes", "R$ 3.000");
          // E899: o total da estadia tem linha própria, fechada pelo aviso curto (antes: um trecho da linha do preço).
          por("cartao-total-linha")?.remove();
          const sintese = por("cartao-sintese");
          if (sintese) sintese.textContent = "1 quarto · 1 banheiro · 40 m² · mobiliado";
          por("cartao-disponivel")?.remove();
          el.querySelector('[data-testid="ideal-para"]')?.remove();
          const selos = por("selos-foto");
          if (selos) selos.innerHTML = "";
          por("cartao-pontos")?.remove();
          el.querySelector('[data-testid="marca-imovel"]')?.remove();
        });
        // Fixos que passariam por cima do cartão conforme a rolagem (barra do imóvel no celular, botão da Viva) saem do print.
        await page.addStyleTag({ content: '[data-testid="barra-fixa-imovel"], [data-testid="fale-com-a-viva-raiz"] { display: none !important; }' });
        await pronta(page);
        // ORDEM-DUET-2039: o topo do cartão herda a fração de pixel de tudo o que está acima dele na página do imóvel, e
        // com topo fracionário o MESMO cartão saía com 372 ou 373 px e o texto rasterizado noutra fase de subpixel (depois
        // do #4422, que só mexeu em blocos acima). Translação (transform) não basta: o texto continua na fase do layout.
        // Cura: o bloco ganha no padding de cima só o que falta para o cartão cair no pixel inteiro DO LAYOUT; nada dentro
        // do cartão muda (a forma comparada é a mesma). A posição final é conferida. Com o print determinístico (byte a byte
        // igual com e sem o #4422), a tolerância é ZERO pixel: com o 1 % do config, 1 px de uma linha só passava.
        const medida = await cartao.evaluate((el) => {
          const topo = () => el.getBoundingClientRect().top + window.scrollY;
          const antes = topo();
          const falta = (1 - (antes % 1)) % 1;
          const secao = el.closest<HTMLElement>('[data-testid="imoveis-parecidos"]');
          if (secao) secao.style.paddingTop = `${falta}px`;
          const r = el.getBoundingClientRect();
          return { antes, falta, x: r.left + window.scrollX, y: r.top + window.scrollY, largura: r.width, altura: r.height };
        });
        test.info().annotations.push({ type: "cartao-09", description: JSON.stringify(medida) });
        expect(Math.abs(medida.y - Math.round(medida.y)), `topo do cartão no pixel inteiro: ${JSON.stringify(medida)}`).toBeLessThan(0.002);
        expect(Math.abs(medida.x - Math.round(medida.x)), `esquerda do cartão no pixel inteiro: ${JSON.stringify(medida)}`).toBeLessThan(0.002);
        await expect(cartao).toHaveScreenshot(`09-imoveis-parecidos-${largura}.png`, { mask: mascaras(page), maxDiffPixels: 0 });
      });

      for (const [n, rota, nome] of [
        ["10", "/como-funciona", "como-funciona"],
        ...comPrecos(["11", "/precos", "precos"] as const),
        ["12", "/para-proprietarios", "para-proprietarios"],
        ["13", "/auth", "entrar"],
      ] as const) {
        test(`${n} ${rota}`, async ({ page }) => {
          await page.goto(rota, { waitUntil: "networkidle" });
          await print(page, `${n}-${nome}-${largura}`);
        });
      }

      // ORDEM-DUET-2078 (fugitivos Y6d, Y6e, Y6f, Y14b do 4402/H12): na 12 a lista das faixas da taxa fica DENTRO do banner
      // do topo, cujas fotos (next/image com `fill`) cobrem o banner inteiro — a máscara das imagens tapa a lista, e a tela
      // não a via. A 12b vai à lista: lê o estilo CALCULADO (pega CSS, estilo em linha e herança, não só a classe escrita) da
      // lista, das faixas e de tudo à volta até ao banner, e fotografa o bloco da taxa com as fotos do banner escondidas
      // (fica o fundo escuro do banner; o texto é o mesmo).
      test("12b /para-proprietarios — a lista das faixas da taxa (dentro do banner)", async ({ page }) => {
        await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
        const bloco = page.getByTestId("anunciar-taxa");
        const lista = bloco.getByTestId("anunciar-taxa-faixas");
        await expect(lista).toHaveCount(1);
        await lista.scrollIntoViewIfNeeded();
        await expect(lista).toBeVisible();
        const achados = await lista.evaluate((ul) => {
          const out: string[] = [];
          const banner = ul.closest("section");
          if (!banner) return ["a lista não está dentro do banner (section)"];
          const nome = (el: Element) => `${el.tagName.toLowerCase()}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}`;
          const px = (v: string) => parseFloat(v) || 0;
          const s = getComputedStyle(ul);
          if (s.display !== "block") out.push(`lista: display ${s.display}`);
          if (!["disc", "decimal", "circle", "square"].includes(s.listStyleType)) out.push(`lista: sem marcas (list-style-type ${s.listStyleType})`);
          if (s.listStylePosition !== "outside") out.push(`lista: marcas ${s.listStylePosition}`);
          if (!(px(s.paddingLeft) > 0 || px(s.paddingInlineStart) > 0)) out.push(`lista: sem recuo (padding-left ${s.paddingLeft})`);
          if (px(s.marginLeft) < 0) out.push(`lista: margem negativa ${s.marginLeft}`);
          const itens = [...ul.children];
          if (itens.length < 2) out.push(`lista: ${itens.length} faixa(s)`);
          for (const li of itens) {
            const t = getComputedStyle(li);
            if (li.tagName !== "LI") out.push(`dentro: ${nome(li)} no lugar de li`);
            if (t.display !== "list-item") out.push(`dentro ${nome(li)}: display ${t.display}`);
            if (!["disc", "decimal", "circle", "square"].includes(t.listStyleType)) out.push(`dentro ${nome(li)}: sem marca (${t.listStyleType})`);
            if (t.visibility !== "visible" || px(t.opacity) === 0 || (li as HTMLElement).offsetHeight === 0) out.push(`dentro ${nome(li)}: escondida`);
            if (px(t.paddingLeft) < 0 || px(t.marginLeft) < 0) out.push(`dentro ${nome(li)}: recuo negativo`);
          }
          // Estilo em linha na lista, nas faixas ou em qualquer antepassado até ao banner (Y14b).
          for (const el of [ul, ...itens]) if (el.hasAttribute("style")) out.push(`estilo em linha em ${nome(el)}`);
          for (let a = ul.parentElement; a && a !== banner; a = a.parentElement) {
            if (a.hasAttribute("style")) out.push(`estilo em linha à volta: ${nome(a)}`);
            const sa = getComputedStyle(a);
            if (sa.display === "none" || sa.visibility !== "visible" || px(sa.opacity) === 0) out.push(`à volta ${nome(a)}: escondido`);
          }
          return out;
        });
        expect(achados, "a lista das faixas da taxa (estilo calculado)").toEqual([]);
        // As faixas lidas como se veem: as mesmas linhas, na ordem.
        expect((await lista.locator("li").allInnerTexts()).length).toBeGreaterThanOrEqual(2);
        await bloco.evaluate((el) => el.closest("section")!.querySelectorAll("img").forEach((i) => ((i as HTMLElement).style.visibility = "hidden")));
        await pronta(page);
        await bloco.scrollIntoViewIfNeeded();
        await expect(bloco).toHaveScreenshot(`12b-para-proprietarios-taxa-${largura}.png`, { mask: [page.locator("time"), page.locator('[data-visual="muda"]')] });
      });
    });

    for (const [papel, telas] of [
      ["inquilino", [["14", "/dashboard", "painel-inquilino"], ["15", "/dashboard/favoritos", "favoritos-painel"], ["16", "/dashboard/buscas", "buscas-salvas"], ["17", "/dashboard/conta", "conta-inquilino"]]],
      ["proprietario", [["18", "/dashboard", "painel-proprietario"], ["19", "/dashboard/imoveis", "imoveis-proprietario"], ["20", "/dashboard/conta/seguranca", "seguranca-proprietario"]]],
    ] as const) {
      test.describe(`logadas (${papel}) ${largura} px`, () => {
        test.skip(!hasAccount(papel), `Sem a conta de teste ${papel}.`);
        test.use({ storageState: authFile(papel), viewport: { width: largura, height: altura(largura) } });
        for (const [n, rota, nome] of telas) {
          test(`${n} ${rota}`, async ({ page }) => {
            await page.goto(rota, { waitUntil: "networkidle" });
            // Telas logadas têm saudação, contagens e datas da conta: tolerância um pouco maior.
            await print(page, `${n}-${nome}-${largura}`, undefined, 0.02);
          });
        }
      });
    }
  }
});
