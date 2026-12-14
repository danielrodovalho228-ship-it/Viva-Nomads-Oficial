import { test, expect, type Page, type Browser } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo, tornarContratoVigente, cnpjAleatorio } from "../fixtures/laboratorio";
import { abrirConta, painelDoMenu } from "../fixtures/menu-unico";
import { SERVICOS_ESCONDIDOS, comServicos } from "../fixtures/servicos-publicos";

/*
  T262 — Prompt 41 (funcional, a 390 e 1280 px):
   1. página do imóvel: galeria em tela cheia no celular ("1/N", coração e compartilhar como ícones) e mosaico de 5
      com "Ver todas as fotos" no computador; a ordem título → síntese → anfitrião → mapa → comodidades → avaliações (E1355);
      sem "Onde você vai dormir" (as fotos ainda não têm o cômodo); rodapé fixo / cartão lateral com
      "R$ X/mês · R$ Y em N meses" (N = 1 → só "/mês"), "A Viva não segura dinheiro", UM primário "Solicitar"
      (abre a candidatura de sempre) e "Agendar visita" em texto terciário;
   2. barra inferior por papel: morador, proprietário e parceiro aprovado com 5 itens; admin sem barra; cabeçalho com
      a foto pequena e o papel ativo; troca de papel no Perfil (app);
   3. um primário por tela: varredura de [data-cta="primary"] visível, no máximo 1 por rota logada (lista abaixo);
   4. cogumelo (adendo da estadia): só na página da estadia (/dashboard/estadia/[id]), para o morador e o proprietário
      dela; a folha "Ações desta estadia" com os itens exatos de cada papel, antes e depois da liberação das
      instruções de chegada; sem a fileira de ações; um primário só ("Mensagem"); "Encerrar contrato" em texto vermelho
      no fim da página; sombra única; não cobre o "Fale com a Viva" nem o "Encerrar".
  A regressão visual das mesmas telas fica no t263.
*/

const LARGURAS = [390, 1280] as const;
const SOMBRA_FLUTUANTE = "rgba(0, 0, 0, 0.12) 0px 6px 16px 0px";
/** O Tailwind v4 compõe a sombra com as camadas vazias de anel ("rgba(0, 0, 0, 0) 0px 0px 0px 0px"); só a visível conta. */
const sombraVisivel = (s: string) =>
  s.split(/,\s*(?![^(]*\))/).filter((c) => !/^rgba\(0, 0, 0, 0\) 0px 0px 0px 0px$/.test(c.trim())).join(", ");
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Primários visíveis da tela (fora do cabeçalho público, das barras de navegação e de janelas abertas). */
async function primarios(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-cta="primary"]'))
      .filter((el) => {
        const b = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        // O cabeçalho do SITE (o que tem o logo) é navegação global, não ação da tela; o título da página (PageTitle) conta.
        const cabecalhoDoSite = el.closest("header")?.querySelector('a[data-logo]');
        // Asserção alterada (#4699, junção de 13/12): sem a Qualificação, /dashboard/imoveis/novo abre no Passo 1, cujos atalhos
        // moram em grupos FECHADOS (<details>). O Chromium dá caixa ao conteúdo de um <details> fechado (content-visibility),
        // mas não o desenha: o checkVisibility() diz o que a pessoa vê. Um primário dentro de um grupo aberto continua a contar.
        return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && el.checkVisibility() && !cabecalhoDoSite && !el.closest("nav, [role=dialog], [data-folha]");
      })
      .map((el) => (el.textContent ?? "").trim().slice(0, 40)),
  );
}

/** Botões com cara de primário (fundo verde-marca e texto branco) que não usam o <Button>: só anotação, para o inventário. */
async function primariosSemMarca(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("a, button"))
      .filter((el) => {
        if (el.matches('[data-cta="primary"]') || el.closest("header")?.querySelector('a[data-logo]')) return false;
        if (el.closest("nav, aside, [role=dialog], [data-folha], [data-testid='fale-com-a-viva-raiz']")) return false;
        const b = el.getBoundingClientRect();
        if (b.width < 60 || b.height < 32) return false;
        const cs = getComputedStyle(el);
        return cs.backgroundColor === "rgb(28, 107, 58)" && cs.color === "rgb(255, 255, 255)";
      })
      .map((el) => (el.textContent ?? "").trim().slice(0, 40)),
  );
}

// ─────────────────────────── 1. Página do imóvel ───────────────────────────

for (const largura of LARGURAS) {
  test.describe(`T262 — página do imóvel a ${largura} px`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("galeria: tela cheia + '1/N' + ícones (celular) · mosaico de 5 + 'Ver todas as fotos' (computador)", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      if (largura === 390) {
        const g = page.getByTestId("galeria-celular");
        await expect(g).toBeVisible();
        const caixa = (await g.boundingBox())!;
        expect(Math.round(caixa.x), "de borda a borda").toBe(0);
        expect(Math.round(caixa.width)).toBe(390);
        await expect(page.getByTestId("galeria-indicador")).toHaveText(/^1\/\d+$/);
        const acoes = page.getByTestId("galeria-acoes");
        await expect(acoes.getByTestId("coracao")).toBeVisible();
        await expect(acoes.getByRole("button", { name: "Compartilhar" })).toBeVisible();
        // Ícones, nunca botão com texto.
        expect((await acoes.innerText()).trim()).toBe("");
        await expect(page.getByTestId("galeria-mosaico")).toBeHidden();
      } else {
        const m = page.getByTestId("galeria-mosaico");
        await expect(m).toBeVisible();
        expect(await m.locator('[data-testid^="galeria-tile-"]').count()).toBeLessThanOrEqual(5);
        await expect(page.getByTestId("galeria-ver-todas")).toHaveText("Ver todas as fotos");
        await page.getByTestId("galeria-ver-todas").click();
        await expect(page.getByTestId("galeria-lightbox")).toBeVisible();
        await page.keyboard.press("Escape");
        // Asserção alterada (E1454 fatia 1, 12/12): no computador, partilhar e coração ficam POR CIMA da galeria (mockup aprovado),
        // como no celular; o topo do título já não os repete.
        await expect(page.getByTestId("titulo-icones")).toHaveCount(0);
        const icones = m.getByTestId("galeria-acoes-mosaico");
        await expect(icones.getByTestId("coracao")).toBeVisible();
        await expect(icones.getByRole("button", { name: "Compartilhar" })).toBeVisible();
      }
      expect(await semRolagem(page)).toBeLessThanOrEqual(0);
    });

    // Asserção alterada (E1355, ORDEM-DUET-2167): o mapa sobe para logo a seguir à Visão geral, antes das comodidades.
    test("ordem: título → síntese → anfitrião → mapa → comodidades → avaliações; sem 'Onde você vai dormir'", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      // Desde o Prompt 48 a página abre no esqueleto (loading.tsx): mede só depois que o conteúdo real chegou.
      await expect(page.getByTestId("imovel-sintese")).toBeVisible({ timeout: 20_000 });
      await expect(page.locator("#avaliacoes")).toBeAttached({ timeout: 20_000 });
      const ys: number[] = [];
      for (const l of [
        page.locator("h1").first(),
        page.getByTestId("imovel-sintese"),
        page.getByTestId("faixa-proprietario"),
        page.locator("#localizacao"),
        page.locator("#comodidades"),
        page.locator("#avaliacoes"),
      ]) {
        await expect(l).toBeAttached();
        ys.push((await l.boundingBox())!.y);
      }
      for (let i = 1; i < ys.length; i++) expect(ys[i], `item ${i} abaixo do anterior`).toBeGreaterThan(ys[i - 1]);
      // Síntese: pessoas · quartos · banheiros.
      await expect(page.getByTestId("imovel-sintese")).toHaveText(/quartos? · \d+ banheiros?/);
      await expect(page.getByTestId("ideal-para").first()).toBeVisible();
      await expect(page.getByText("Onde você vai dormir")).toHaveCount(0);
      await expect(page.getByText(/Tempo até/)).toHaveCount(0);
    });

    // E920 (Gerente, 14/11): o total da página fica no período de referência (a estadia mínima, como o cartão). Antes este teste
    // guardava "meses: 3" na última busca do aparelho e esperava "R$ Y em 3 meses": a página trocava de período sozinha depois
    // de carregar. Agora, com a busca de 3 meses guardada, o ube-001 mostra "R$ Y em 1 mês" (a estadia mínima dele).
    test("valor: 'R$ X/mês · R$ Y em N meses' pelo período de referência (não pela última busca guardada); 'a Viva não segura dinheiro'", async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("vn:ultima-busca", JSON.stringify({ inicio: "", meses: 3, pessoas: 0 })));
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const num = (t: string) => Number(t.replace(/[^\d,]/g, "").replace(",", "."));
      // Asserção alterada (I3 regra final, ORDEM-DUET-2004): o total da página e da barra é o "Total por N meses" do cartão
      // (mensal × N, sem as limpezas únicas, que vão numa linha à parte). Antes: "R$ Y em 1 mês" com os pagamentos únicos somados.
      const TOTAL_1_MES = /Total por 1 mês \(estadia mínima\): R\$\s?[\d.]+(,\d{2})?/;
      const valorDoTotal = (t: string) => num(t.slice(t.indexOf(": ") + 2));
      if (largura === 390) {
        const barra = page.getByTestId("barra-fixa-imovel");
        await expect(barra).toBeVisible();
        const mes = num(await barra.getByTestId("barra-preco-mes").innerText());
        await expect(barra.getByTestId("barra-total-estadia")).toHaveText(TOTAL_1_MES);
        // O total da barra é o do cartão de preço (a mesma função, totalDaPagina): 1 × o total do mês.
        const totalBarra = valorDoTotal(await barra.getByTestId("barra-total-estadia").innerText());
        expect(totalBarra).toBe(mes);
        expect(totalBarra).toBe(valorDoTotal(await page.locator("#cartao-preco").getByTestId("cartao-lateral-estadia").innerText()));
        // Decisão do Muse (31/10): a barra não repete "A Viva não segura dinheiro"; a frase oficial sob o botão diz que o
        // pagamento vai direto ao proprietário. E694: no EXEMPLO não há botão de pedir, então nem a frase sob ele (a frase vale
        // no anúncio real: t75/t398).
        await expect(barra.getByTestId("barra-nao-segura")).toHaveCount(0);
        await expect(barra.getByTestId("barra-cta-frase")).toHaveCount(0);
        // O mesmo número do cartão de preço.
        expect(num(await page.getByTestId("total-por-mes").innerText())).toBe(mes);
      } else {
        const cartao = page.locator("#cartao-preco");
        const mes = num(await cartao.getByTestId("cartao-lateral-mes").innerText());
        await expect(cartao.getByTestId("cartao-lateral-estadia")).toHaveText(TOTAL_1_MES);
        // O total = 1 × o total do mês, com a conta aberta; as limpezas únicas, numa linha à parte e fora do total.
        expect(valorDoTotal(await cartao.getByTestId("cartao-lateral-estadia").innerText())).toBe(mes);
        expect((await cartao.getByTestId("cartao-lateral-estadia-conta").innerText()).trim()).toMatch(/^1 × R\$\s?[\d.]+(,\d{2})?$/);
        await expect(cartao.getByTestId("linha-limpezas-unicas")).toHaveText(/^Limpezas de entrada e saída \(uma vez\): R\$\s?700$/);
        await expect(cartao.getByTestId("cartao-nao-segura")).toContainText("A Viva não segura dinheiro");
      }
      // Com outra busca guardada (1 mês) e a página recarregada, o total é o mesmo (o período de referência).
      await page.evaluate(() => localStorage.setItem("vn:ultima-busca", JSON.stringify({ inicio: "", meses: 1, pessoas: 0 })));
      await page.reload({ waitUntil: "domcontentloaded" });
      const estadia = largura === 390 ? page.getByTestId("barra-total-estadia") : page.getByTestId("cartao-lateral-estadia");
      await expect(estadia).toHaveText(TOTAL_1_MES);
    });

    test("exemplo (E694): nenhum primário de ação — a explicação e a saída para os imóveis reais; sem visita nem candidatura", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      // E1294: a saída "Ver imóveis reais" só existe com imóvel real publicado — o estado do laboratório (provado na T1837).
      const saida = largura === 390 ? page.getByTestId("barra-ver-reais") : page.locator("#cartao-preco").getByTestId("exemplo-ver-reais");
      await expect(saida).toBeVisible();
      // Sem "Pedir para morar", "Agendar visita", "Visita por vídeo" nem "Enviar mensagem": o exemplo explica (o anúncio real tem os 4).
      await expect.poll(() => primarios(page), { timeout: 10_000 }).toEqual([]);
      await expect(page.getByTestId("exemplo-sem-acoes")).toBeAttached();
      await expect(page.getByTestId(largura === 390 ? "barra-agendar-visita" : "agendar-visita")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Pedir para morar", exact: true })).toHaveCount(0);
    });
  });
}

// ─────────────────────────── 2. Barra inferior por papel ───────────────────────────

// MENUS-5 (#1392): as abas saem de src/config/abas-painel.ts (fonte única; o teste tests/laboratorio/t262-abas-fonte-unica
// confere estas listas com ela). O Perfil saiu da barra: a Conta abre no avatar do topo (conta-<papel>-celular).
const NOMES_MORADOR = ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"]; // E176 (D1): "Estadia" sempre, com ou sem contrato
// Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
const NOMES_PROPRIETARIO = ["Início", "Meus imóveis", "Interessados", "Contratos", "Mensagens"];
const NOMES_PARCEIRO = ["Início", "Pedidos", "Agenda", "Ganhos", "Mensagens"];
// Asserção alterada (E1404, 11/12): no site, a barra de baixo ganhou a 6ª aba (Conta, no lugar do avatar do topo, que
// saiu no celular) e, com mais de cinco abas, os nomes curtos ("Chat", "Interesse"). A barra do app segue com as 5 de sempre.
// Asserção alterada (E1427, menu único, Daniel 11/12): com sessão, a barra de baixo fica SÓ com os 5 botões de trabalho, com
// os nomes inteiros (sem a 6.ª aba Conta nem os curtos "Chat"/"Interesse"); a Conta mora no ≡ da faixa (grupo "Conta").
const WEB_MORADOR = NOMES_MORADOR;
const WEB_PROPRIETARIO = NOMES_PROPRIETARIO;
const abaConta = (page: Page) => page.locator('nav[aria-label="Navegação principal"]').getByRole("link", { name: /Conta$/ });
/** E1427: sem aba Conta na barra; a Conta (com o Perfil) está no ≡. */
async function contaNoMenu(page: Page) {
  await expect(abaConta(page)).toHaveCount(0);
  // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, o Perfil
  // era uma folha do grupo Conta; agora é o cartão do perfil no topo do ≡ ("Ver perfil"), com o mesmo endereço, e o
  // grupo Conta continua no ≡.
  await abrirConta(page);
  await expect(painelDoMenu(page).getByTestId("mu-cartao-perfil")).toBeVisible();
  // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Ver perfil" cai na tela 1 do mapa, o perfil
  // público (/dashboard/conta/perfil-publico); a foto da faixa segue no Perfil da Conta.
  await expect(painelDoMenu(page).getByTestId("mu-cartao-perfil")).toHaveAttribute("href", "/dashboard/conta/perfil-publico");
  await page.keyboard.press("Escape");
}

async function abas(page: Page): Promise<{ nome: string; href: string | null }[]> {
  const barra = page.locator('nav[aria-label="Navegação principal"]');
  await expect(barra).toBeVisible();
  // E1404: a aba Conta pode trazer a contagem de avisos (um número) junto ao nome — fica de fora do nome.
  return barra.getByRole("link").evaluateAll((els) => els.map((e) => ({ nome: (e.textContent ?? "").replace(/\d+\+?/g, "").trim(), href: e.getAttribute("href") })));
}

test.describe("T262 — barra inferior por papel (390 px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.describe("morador", () => {
    test.skip(!hasAccount("inquilino"), "sem a conta do inquilino");
    test.use({ storageState: authFile("inquilino") });
    test("Início · Buscar · Pedidos · Mensagens · Estadia (sempre, E176); a Conta no avatar do topo", async ({ page }) => {
      // Rota só do morador: a casca acerta o modo (outra spec pode ter trocado o modo da conta).
      await page.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      await expect(async () => {
        const lista = await abas(page);
        // E176 (D1): as 5 abas do morador sempre — "Estadia" aparece mesmo sem contrato (estado vazio com caminho para buscar).
        expect(lista).toEqual([
          { nome: "Início", href: "/dashboard" },
          { nome: "Buscar", href: "/buscar" },
          { nome: "Pedidos", href: "/dashboard/pedidos" },
          // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) "Chat" e a 6.ª aba Conta; agora 5 abas,
          // com o nome inteiro "Mensagens", e a Conta no ≡.
          { nome: "Mensagens", href: "/dashboard/mensagens" },
          { nome: "Estadia", href: "/dashboard/locacoes" },
        ]);
      }).toPass({ timeout: 20_000 });
      // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) a Conta era a 6.ª aba; agora mora no ≡ da faixa.
      await contaNoMenu(page);
      // Asserção alterada (E1427, menu único, Daniel 11/12): a barra tem o desenho do mockup aprovado
      // (docs/capturas/e1427-menu-unico; o protótipo aprovado: "border-t border-line bg-white", sem sombra). Antes: a sombra
      // flutuante (adendo ao Prompt 40). Afirma-se o fio de cima de 1 px, o fundo branco e a ausência de sombra.
      const estilo = await page.locator('nav[aria-label="Navegação principal"]').evaluate((el) => {
        const c = getComputedStyle(el);
        return { sombra: c.boxShadow, fio: `${c.borderTopWidth} ${c.borderTopStyle}`, fundo: c.backgroundColor };
      });
      expect(estilo).toEqual({ sombra: "none", fio: "1px solid", fundo: "rgb(255, 255, 255)" });
      expect(await semRolagem(page)).toBeLessThanOrEqual(0);
    });
  });

  test.describe("proprietário", () => {
    test.skip(!hasAccount("proprietario"), "sem a conta do proprietário");
    test.use({ storageState: authFile("proprietario") });
    test("Início · Meus imóveis · Interessados · Contratos · Mensagens; a Conta no avatar do topo", async ({ page }) => {
      await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
      await expect(async () => {
        expect((await abas(page)).map((a) => a.nome)).toEqual(WEB_PROPRIETARIO); // Asserção alterada (E1404, 11/12; E1427: as 5 abas, sem Conta)
      }).toPass({ timeout: 20_000 });
      const contratos = page.locator('nav[aria-label="Navegação principal"]').getByRole("link", { name: "Contratos" });
      await expect(contratos).toHaveAttribute("href", "/dashboard/contratos");
      // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) a Conta era a 6.ª aba; agora mora no ≡ da faixa.
      await contaNoMenu(page);
    });
  });

  test.describe("admin", () => {
    test.skip(!hasAccount("admin"), "sem a conta do admin");
    test.use({ storageState: authFile("admin") });
    test("admin: sem barra nas telas /admin; no painel, a barra do modo ativo (D-V)", async ({ page }) => {
      await page.goto("/admin", { waitUntil: "domcontentloaded" });
      await expect(page.locator("main").first()).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('nav[aria-label="Navegação principal"]')).toHaveCount(0);
      await expect(page.locator('nav[aria-label="Abas do app"]')).toHaveCount(0);
      // No painel o Daniel (admin) usa a conta como proprietário: a barra de 5 itens aparece (print de 22/10).
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const barra = page.locator('nav[aria-label="Navegação principal"]');
      await expect(barra).toBeVisible({ timeout: 20_000 });
      // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) 5 abas + a Conta; agora só as 5 do modo, e a
      // Conta no ≡ da faixa.
      await expect(barra.getByRole("link")).toHaveCount(5);
      await contaNoMenu(page);
    });
  });

  test.describe("parceiro aprovado e troca de papel no Perfil (laboratório)", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (cria a conta e a parceria aprovada).");
    test.describe.configure({ mode: "serial" });
    const senha = novaSenha();
    const sufixo = novoSufixo();
    const conta = { email: `parceiro.t259.${sufixo}@lab.vivanomads.test`, nome: "Paula Parceira", role: "tenant" as const };
    const pedido = { email: `pedido.t259.${sufixo}@lab.vivanomads.test`, nome: "Pedro Pedido", role: "tenant" as const };
    const ids: { conta?: string; pedido?: string } = {};
    test.beforeAll(async () => {
      ids.conta = await criarConta(conta, senha);
      ids.pedido = await criarConta(pedido, senha);
      // A linha em `parceiros` nasce na aprovação: é ela que faz a parceria contar como aprovada.
      const { error } = await adm()
        .from("parceiros")
        .insert({ user_id: ids.conta, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: "Paula Parceira", slug: `paula-t259-${sufixo}`.toLowerCase().replace(/[^a-z0-9-]/g, "") });
      if (error) throw error;
    });
    test.afterAll(async () => {
      if (ids.conta) await adm().from("parceiros").delete().eq("user_id", ids.conta);
      await apagarContas([ids.conta, ids.pedido]);
    });

    test("no painel do parceiro: Início · Pedidos · Agenda · Ganhos · Perfil (âncoras do painel)", async ({ browser }) => {
      test.setTimeout(120_000);
      const page = await entrar(browser, conta.email, senha);
      await page.goto("/dashboard/parceiro", { waitUntil: "domcontentloaded" });
      await expect(async () => {
        expect(await abas(page)).toEqual([
          // E459: o Início do parceiro é o topo do painel dele.
          { nome: "Início", href: "/dashboard/parceiro#inicio" },
          { nome: "Pedidos", href: "/dashboard/parceiro#pedidos" },
          { nome: "Agenda", href: "/dashboard/parceiro#agenda" },
          { nome: "Ganhos", href: "/dashboard/parceiro#ganhos" },
          // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) "Chat" e a 6.ª aba Conta; agora 5 abas.
          { nome: "Mensagens", href: "/dashboard/mensagens" },
        ]);
      }).toPass({ timeout: 25_000 });
      for (const id of ["inicio", "pedidos", "agenda", "ganhos"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
      // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1404) a Conta era a 6.ª aba; agora mora no ≡ da faixa.
      await contaNoMenu(page);
      // Fora do painel do parceiro (sem a preferência ligada no Perfil), a barra volta ao modo da conta.
      await page.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      await expect(async () => expect((await abas(page)).map((a) => a.nome)).toEqual(WEB_MORADOR)).toPass({ timeout: 20_000 }); // Asserção alterada (E1404, 11/12; E1427: as 5 abas, sem Conta)
      await page.context().close();
    });

    test("pedido de parceria sem aprovação: nunca a barra do parceiro", async ({ browser }) => {
      test.setTimeout(120_000);
      await adm().from("parceiro_solicitacoes").insert({ user_id: ids.pedido, email: pedido.email, nome: pedido.nome }).then(() => undefined, () => undefined);
      const page = await entrar(browser, pedido.email, senha);
      await page.goto("/dashboard/parceiro", { waitUntil: "domcontentloaded" });
      await expect(async () => expect((await abas(page)).map((a) => a.nome)).toEqual(WEB_MORADOR)).toPass({ timeout: 20_000 }); // Asserção alterada (E1404, 11/12; E1427: as 5 abas, sem Conta)
      await page.context().close();
    });

    test("app: sem troca de papel — o contexto da tela decide a barra (parceiro, proprietário, morador)", async ({ browser }) => {
      test.setTimeout(150_000);
      const page = await entrarNoApp(browser, conta.email, senha);
      const barra = page.locator('nav[aria-label="Abas do app"]');
      const nomes = () => barra.getByRole("link").evaluateAll((els) => els.map((e) => (e.textContent ?? "").trim()));
      // Prompt 43 (conta única): o Perfil não tem mais seletor nem "usar como parceiro"; mostra "Seus papéis".
      await page.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
      // A Conta monta o bloco do app e o do site (app-only / web-only, escolhidos pelo CSS): "Seus papéis" existe nos
      // dois e só um aparece. Confere o visível (o strict mode acusava 2 elementos no laboratório de 3db2cd8).
      await expect(page.getByTestId("seus-papeis").filter({ visible: true })).toHaveCount(1, { timeout: 20_000 });
      await expect(page.getByTestId("usar-como-parceiro")).toHaveCount(0);
      await expect(page.getByRole("radio", { name: /Propriet|Inquilino/ })).toHaveCount(0);
      await page.goto("/dashboard/parceiro", { waitUntil: "domcontentloaded" });
      await expect.poll(nomes, { timeout: 20_000 }).toEqual(NOMES_PARCEIRO);
      await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
      await expect.poll(nomes, { timeout: 20_000 }).toEqual(NOMES_PROPRIETARIO);
      await page.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
      await expect.poll(nomes, { timeout: 20_000 }).toEqual(NOMES_MORADOR);
      await page.context().close();
    });
  });
});

/** Login num contexto de APP (user-agent do app Expo), 390 px. */
async function entrarNoApp(browser: Browser, email: string, senha: string): Promise<Page> {
  await liberarLimiteLogin(email);
  await liberarLimiteLoginIp();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) VivaNomadsApp/1.0 (expo)" });
  const page = await ctx.newPage();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  // Clique antes da hidratação vira envio nativo do formulário e recarrega /auth vazio: preenche e clica de novo.
  const logado = /\/(dashboard|buscar|app)/;
  await expect(async () => {
    if (!logado.test(new URL(page.url()).pathname)) {
      await page.locator('input[name="email"], input[type="email"]').first().fill(email, { timeout: 5_000 });
      await page.locator('input[name="password"], input[type="password"]').first().fill(senha, { timeout: 5_000 });
      await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    }
    await page.waitForURL(logado, { timeout: 12_000 });
  }).toPass({ timeout: 50_000 });
  await page.evaluate(() => localStorage.setItem("vivanomads-role-asked", "1"));
  return page;
}

// ─────────────────────────── 3. Um primário por tela ───────────────────────────

/**
 * Rotas logadas varridas (no máximo 1 primário visível por rota renderizada). A página da estadia
 * (/dashboard/estadia/[id]) precisa de um contrato da conta: ela é varrida na seção 4, com o contrato do laboratório
 * (exatamente um primário, "Mensagem"), a 390 e 1280 px, como morador e como proprietário.
 */
const ROTAS_PRIMARIO: Record<"inquilino" | "proprietario" | "admin", string[]> = {
  inquilino: [
    "/dashboard",
    "/dashboard/candidaturas",
    "/dashboard/favoritos",
    "/dashboard/buscas",
    "/dashboard/comparar",
    "/dashboard/locacoes",
    "/dashboard/contratos",
    "/dashboard/propostas",
    "/dashboard/pedidos",
    "/dashboard/visitas",
    "/dashboard/solicitacoes",
    "/dashboard/servicos",
    "/dashboard/mensagens",
    "/dashboard/notificacoes",
    "/dashboard/verificacao",
    "/dashboard/avaliacoes",
    "/dashboard/indicacoes",
    "/dashboard/parceiro",
    "/dashboard/conta",
    "/dashboard/conta/seguranca",
  ],
  proprietario: [
    "/dashboard",
    "/dashboard/imoveis",
    "/dashboard/leads",
    "/dashboard/pedidos-cidade",
    "/dashboard/fechamento",
    "/dashboard/contratos",
    "/dashboard/garantias",
    "/dashboard/agenda",
    "/dashboard/carteira",
    "/dashboard/orcamentos",
    "/dashboard/reembolsos",
    "/dashboard/ferramentas",
    "/dashboard/simulador",
    "/dashboard/roi-imovel",
    "/dashboard/tributacao",
    "/dashboard/viabilidade",
    "/dashboard/assinatura",
    "/dashboard/solicitacoes",
    "/dashboard/imoveis/novo",
    // Dúvida 10 do #4699 (13/12): o Passo 1 com o grupo "Pedir ajuda para publicar" aberto (de /para-proprietarios).
    "/dashboard/imoveis/novo?etapa=tipo&ajuda=1",
    "/qualificar",
    "/dashboard/conta",
  ],
  admin: [
    "/admin",
    "/admin/atendimento",
    "/admin/avaliacoes",
    "/admin/cidades",
    "/admin/contratos",
    "/admin/dados-de-teste",
    "/admin/documentos",
    "/admin/imoveis",
    "/admin/marketing",
    "/admin/parceiros",
    "/admin/pedidos",
    "/admin/servicos",
    "/admin/socios",
    "/admin/usuarios",
  ],
};

for (const largura of LARGURAS) {
  for (const papel of ["inquilino", "proprietario", "admin"] as const) {
    test.describe(`T262 — um primário por tela (${papel}, ${largura} px)`, () => {
      test.skip(!hasAccount(papel), `sem a conta ${papel}`);
      test.use({ storageState: authFile(papel), viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      test.describe.configure({ timeout: 300_000 });
      test("no máximo 1 [data-cta=primary] visível por rota; destrutivo nunca é primário", async ({ page }) => {
        const excessos: string[] = [];
        for (const rota of ROTAS_PRIMARIO[papel]) {
          await page.goto(rota, { waitUntil: "domcontentloaded", timeout: 60_000 });
          await page.locator("main, #main, body").first().waitFor({ state: "visible" });
          await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
          const lista = await primarios(page);
          if (lista.length > 1) excessos.push(`${rota} → ${page.url().replace(/^https?:\/\/[^/]+/, "")}: ${lista.join(" | ")}`);
          for (const t of lista) if (/excluir|apagar|remover|cancelar contrato/i.test(t)) excessos.push(`${rota}: destrutivo como primário ("${t}")`);
          const semMarca = await primariosSemMarca(page);
          if (semMarca.length) test.info().annotations.push({ type: "primario-sem-marca", description: `${rota}: ${semMarca.join(" | ")}` });
        }
        expect(excessos, "rotas com mais de um primário").toEqual([]);
      });
    });
  }
}

// ─────────────────────────── 4. Cogumelo na página da estadia (adendo do 41) ───────────────────────────

/** Dia (AAAA-MM-DD) daqui a `n` dias no calendário de Brasília (o mesmo cálculo do t256). */
const diaBrasilia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

/** Entrada em `n` dias: o bloco 1 anda inteiro (o mesmo mecanismo do t256 para simular o D-7 das instruções). */
async function entradaEm(contratoId: string, n: number) {
  const { error } = await adm().from("contrato_blocos").update({ inicio: diaBrasilia(n), fim: diaBrasilia(n + 59) }).eq("contrato_id", contratoId).eq("numero_bloco", 1);
  if (error) throw error;
}

/** Ações clicáveis da página (fora do cogumelo, que é flutuante, e de janelas abertas), na ordem do documento. */
async function acoesDaPagina(page: Page): Promise<string[]> {
  return page.getByTestId("pagina-estadia").evaluate((raiz) =>
    Array.from(raiz.querySelectorAll<HTMLElement>("a, button"))
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return b.width > 0 && b.height > 0 && !el.closest('[role=dialog], [data-folha], [data-testid="cogumelo"]') && el.dataset.testid !== "cogumelo";
      })
      .map((el) => el.dataset.testid || (el.textContent ?? "").trim().slice(0, 40)),
  );
}

test.describe("T262 — cogumelo na página da estadia (laboratório)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (cria dono, morador, imóvel e um contrato vigente).");
  test.describe.configure({ mode: "serial" });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const dono = { email: `dono.t259.${sufixo}@lab.vivanomads.test`, nome: "Dalva Cogumelo", role: "owner" as const };
  const inq = { email: `inq.t259.${sufixo}@lab.vivanomads.test`, nome: "Igor Cogumelo", role: "tenant" as const };
  const ids: { dono?: string; inq?: string; imovel?: string; contrato?: string } = {};

  const ITENS = {
    // E539 (iv): "Falar com…" (o "Mensagem" do cartão) e "Ver instruções de chegada" (painel da página) saíram da folha.
    // E1368 (portas internas): as portas para os serviços seguem a flag (fixtures/servicos-publicos.ts); escondidas, saem daqui.
    moradorAntes: ["Ver o contrato", "Propor alteração de datas", ...comServicos("Pedir limpeza", "Pedir manutenção")],
    moradorDepois: ["Ver o contrato", "Propor alteração de datas", ...comServicos("Pedir limpeza", "Pedir manutenção")],
    proprietario: ["Ver o contrato", "Propor alteração de datas", ...comServicos("Pedir limpeza", "Pedir manutenção"), "Ver no calendário"],
  };

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Cogumelo t259 ${sufixo}`, { ativo: true });
    const { data, error } = await adm()
      .from("contratos")
      .insert({
        property_id: ids.imovel,
        tenant_id: ids.inq,
        owner_plan: "essential",
        faixa: "temporada",
        prazo_total_dias: 60,
        aluguel_mensal: 3200,
        tamanho_bloco_meses: 2,
        comissao_percent: 0.08,
        comissao_valor: 256,
        qtd_ocupantes: 1,
        status: "ativo",
        garantia: "caucao",
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = data.id as string;
    // Assinado pelas duas partes e com o 1º pagamento confirmado: as instruções só dependem do D-7.
    await tornarContratoVigente(ids.contrato, ids.dono);
  });
  test.afterAll(async () => {
    if (ids.contrato) await adm().from("contratos").delete().eq("id", ids.contrato);
    await apagarContas([ids.dono, ids.inq]);
  });

  // Antes (entrada em 20 dias: liberação no D-7, ainda longe) e depois (entrada em 5 dias: já liberadas).
  for (const [quem, fase, entrada, esperado] of [
    ["morador", "antes", 20, ITENS.moradorAntes],
    ["morador", "depois", 5, ITENS.moradorDepois],
    ["proprietário", "depois", 5, ITENS.proprietario],
  ] as const) {
    for (const largura of LARGURAS) {
      test(`${quem} (${fase} da liberação) a ${largura} px: folha com os itens exatos; um primário 'Mensagem'; 'Encerrar' em texto vermelho no fim`, async ({ browser }) => {
        test.setTimeout(150_000);
        await entradaEm(ids.contrato!, entrada);
        const page = await entrar(browser, quem === "morador" ? inq.email : dono.email, senha);
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        page.on("dialog", (d) => {
          throw new Error(`diálogo do navegador não permitido: ${d.type()} ${d.message()}`);
        });
        // Fora da estadia, nada de cogumelo (nem no detalhe do contrato: ele só aponta para a estadia).
        await page.goto(quem === "morador" ? `/dashboard/locacoes/${ids.contrato}` : `/dashboard/contratos/${ids.contrato}`, { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("contrato-abrir-estadia")).toBeVisible({ timeout: 25_000 });
        // E539 (i): o endereço antigo do morador redireciona para o contrato dentro da URL da estadia.
        if (quem === "morador") await expect(page).toHaveURL(new RegExp(`/dashboard/estadia/${ids.contrato}/contrato$`));
        await expect(page.getByTestId("cogumelo")).toHaveCount(0);

        await page.goto(`/dashboard/estadia/${ids.contrato}`, { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("pagina-estadia")).toHaveAttribute("data-papel", quem === "morador" ? "inquilino" : "proprietario", { timeout: 25_000 });
        await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
        // A fileira fixa sob o cartão de status não existe mais.
        await expect(page.getByTestId("estadia-acoes")).toHaveCount(0);
        // Exatamente um primário visível: "Mensagem", para a conversa do contrato.
        await expect.poll(() => primarios(page), { timeout: 10_000 }).toEqual(["Mensagem"]);
        await expect(page.getByTestId("estadia-acao-mensagem")).toHaveAttribute("href", /\/dashboard\/mensagens\?conversa=/);
        // "Encerrar contrato": texto vermelho, nunca primário, a última ação da página.
        const encerrar = page.getByTestId("estadia-acao-encerrar");
        await expect(encerrar).toHaveText("Encerrar contrato");
        await expect(encerrar).toHaveAttribute("href", `/dashboard/estadia/${ids.contrato}/encerrar`);
        expect(await encerrar.getAttribute("data-cta")).not.toBe("primary");
        await expect(encerrar).toHaveClass(/text-red-600/);
        expect(await encerrar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
        expect((await acoesDaPagina(page)).at(-1)).toBe("estadia-acao-encerrar");
        expect(await semRolagem(page)).toBeLessThanOrEqual(0);

        // O cogumelo: sombra única e fora do "Fale com a Viva".
        const cog = page.getByTestId("cogumelo");
        await expect(cog).toBeVisible();
        expect(sombraVisivel(await cog.evaluate((el) => getComputedStyle(el).boxShadow))).toBe(SOMBRA_FLUTUANTE);
        const viva = page.getByTestId("fale-com-a-viva");
        if (await viva.isVisible()) {
          const a = (await cog.boundingBox())!;
          const b = (await viva.boundingBox())!;
          const cruza = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
          expect(cruza, "cogumelo e Fale com a Viva se sobrepõem").toBe(false);
        }
        // O cogumelo não cobre o "Encerrar contrato" no fim da página.
        await encerrar.scrollIntoViewIfNeeded();
        {
          const a = (await cog.boundingBox())!;
          const b = (await encerrar.boundingBox())!;
          const cruza = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
          expect(cruza, "cogumelo cobre o Encerrar contrato").toBe(false);
        }

        await cog.click();
        const folha = page.getByRole("dialog", { name: "Ações desta estadia" });
        await expect(folha).toBeVisible();
        const lista = folha.getByTestId("acoes-estadia-lista");
        expect((await lista.locator("li").allInnerTexts()).map((t) => t.trim())).toEqual([...esperado]);
        for (const t of esperado) expect(t).not.toMatch(/cancelar|encerrar|avaliar|pagar/i);
        // Cada item leva a uma rota que existe, com o contexto da estadia.
        const href = (rotulo: string) => folha.getByRole("link", { name: rotulo, exact: true }).getAttribute("href");
        expect(await href("Ver o contrato")).toBe(quem === "morador" ? `/dashboard/estadia/${ids.contrato}/contrato` : `/dashboard/contratos/${ids.contrato}`);
        expect(await href("Propor alteração de datas")).toBe(`/dashboard/estadia/${ids.contrato}/alteracao`);
        if (!SERVICOS_ESCONDIDOS) {
          expect(await href("Pedir limpeza")).toBe(`/parceiros/buscar?categoria=limpeza&cidade=Uberl%C3%A2ndia&imovel=${ids.imovel}`);
          expect(await href("Pedir manutenção")).toBe(`/parceiros/buscar?categoria=manutencao&cidade=Uberl%C3%A2ndia&imovel=${ids.imovel}`);
        }
        if (quem === "proprietário") expect(await href("Ver no calendário")).toBe("/dashboard/agenda");
        // E539 (iv): nada da folha repete o que a página já mostra.
        await expect(folha.getByRole("link", { name: /^Falar com o|^Ver instruções de chegada$/ })).toHaveCount(0);
        if (quem === "proprietário" || fase === "depois") {
          await page.keyboard.press("Escape");
          await expect(folha).toHaveCount(0);
          await expect(page.locator("#instrucoes")).toBeVisible();
          // Liberadas: some o "Liberadas em…" (se o dono ainda não publicou, o aviso diz só isso).
          if (quem === "morador") expect((await page.getByTestId("instrucoes-bloqueadas").allTextContents()).join(" ")).not.toMatch(/Liberadas em/);
        } else {
          // Antes da liberação o morador vê só o aviso na página, e o item não aparece no cogumelo.
          await expect(page.getByTestId("instrucoes-bloqueadas")).toContainText(/^Liberadas em \d{2}\/\d{2}\/\d{4}\.$/);
          // "Pedir limpeza" abre a busca de parceiros na categoria, levando o imóvel até o "Solicitar orçamento".
          // E1368 (i): a busca de parceiros segue a flag (fixtures/servicos-publicos.ts); escondida, o clique levaria ao 404.
          if (!SERVICOS_ESCONDIDOS) {
            await folha.getByRole("link", { name: "Pedir limpeza", exact: true }).click();
            await expect(page).toHaveURL(/\/parceiros\/buscar\?categoria=limpeza/);
            await expect(page.locator("#bp-categoria")).toHaveValue("limpeza");
            await expect(page.locator('input[type="hidden"][name="imovel"]')).toHaveValue(ids.imovel!);
          }
        }
        await page.screenshot({ path: `tests/laboratorio/saida/t259-cogumelo-estadia-${quem === "morador" ? `morador-${fase}` : "dono"}-${largura}.png` });
        await page.context().close();
      });
    }
  }
});
