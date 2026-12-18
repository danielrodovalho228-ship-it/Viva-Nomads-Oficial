import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupo, abrirMenu, itemAtualNoMenu } from "../fixtures/menu-unico";
import { SECOES_CONTA, SUBTELAS_CONTA, itemDaSecao, type SecaoConta } from "../../../src/lib/conta/secoes";
import { TITULO_CONFIGURACOES } from "../../../src/lib/menu-unico/configuracoes";
import { VALORES_DO_MOCKUP } from "../../../src/lib/menu-unico/casca-estilo";

/*
  T2520 — cura da casca da Conta no computador (SEQ-1 a SEQ-11; MU-1, MU-4, MU-5; ordem do Gerente, 15/12).
  1. A 1280 e a 1024 px (e a 390), nenhuma tela da Conta tem o menu lateral "Conta"; a casca segue (o título é o H1).
  2. Um nome por destino: o título da tela 10, 11, 12 e 13 é o mesmo texto da folha do grupo Conta do menu único
     (ambos lidos de src/lib/conta/secoes.ts: Taxas e pagamentos, Notificações, Documentos e verificação, Dados fiscais).
  3. O "ativo" é do menu: aberto, o menu único marca (aria-current="page", #0B5136 a 800 — MU-7 alargado à casca, 16/12) o item da tela atual — as folhas
     da Conta, as Configurações e o cartão do Perfil; uma tela da Conta fora do menu não marca nada.
  4. Os endereços antigos (apelidos) continuam a abrir a tela certa.
  5. CC-2 e CC-2b (Pista 4): por forma, na página inteira (fora a faixa, o painel do menu e a barra de baixo) — nenhuma
     ligação para secções da Conta fora da casca, nem à esquerda da coluna da tela ou acima do título dentro dela.
  6. O menu aberto sem interativos aninhados.
  7. CC-4, CC-4b, CC-4c e SEQ-1 (seguimento, 16/12): a 390 e 1280, a faixa das telas da Conta leva o logótipo e nenhum
     título; o h1, o voltar (sub-telas: a Privacidade) e a folha do menu dizem o nome de secoes.ts (Dados incluída).
  A fidelidade de 0,5% contra os mockups a 390 e 1280: t2530 (seguimento da casca). Unitários: src/lib/conta/conta-sem-lateral.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2520.${sufixo}@lab.vivanomads.test`, nome: "Lia Casca", role: "owner" as const };
const ids: string[] = [];

/** Toda tela que a casca da Conta desenha (o título da casca, data-secao), pelo endereço de cada uma. */
const TELAS_DA_CONTA: readonly { rota: string; secao: string }[] = [
  { rota: "/dashboard/conta/perfil", secao: "perfil" },
  { rota: "/dashboard/conta/papeis", secao: "papeis" },
  { rota: "/dashboard/avaliacoes", secao: "avaliacoes" },
  { rota: "/dashboard/conta/dados", secao: "dados" },
  { rota: "/dashboard/conta/privacidade", secao: "privacidade" },
  { rota: "/dashboard/conta/seguranca", secao: "seguranca" },
  { rota: "/dashboard/notificacoes", secao: "notificacoes" },
  { rota: "/dashboard/conta/pagamentos", secao: "pagamentos" },
  { rota: "/dashboard/conta/ajuda", secao: "ajuda" },
  { rota: "/dashboard/conta/excluir", secao: "privacidade" },
  { rota: "/dashboard/conta/apagar", secao: "privacidade" },
  { rota: "/dashboard/conta/taxas-e-pagamentos", secao: "taxas-e-pagamentos" },
  { rota: "/dashboard/conta/documentos-e-verificacao", secao: "documentos-e-verificacao" },
  { rota: "/dashboard/conta/dados-fiscais", secao: "dados-fiscais" },
];

/** Telas do mapa do menu (10 a 13) e o endereço da folha do grupo Conta que as abre. */
const FOLHAS_DA_CONTA = [
  { tela: 10, rota: "/dashboard/conta/taxas-e-pagamentos", nome: "Taxas e pagamentos" },
  { tela: 11, rota: "/dashboard/notificacoes", nome: "Notificações" },
  { tela: 12, rota: "/dashboard/conta/documentos-e-verificacao", nome: "Documentos" }, // asserção alterada (§34, PR de textos, 17/12)
  { tela: 13, rota: "/dashboard/conta/dados-fiscais", nome: "Dados fiscais" },
] as const;

async function naLargura(p: Page, largura: number) {
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
}

test.describe("T2520 — Conta sem menu lateral; o nome de secoes.ts; o atual marcado no menu único", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    await adm().from("profiles").update({ is_teste: true }).in("id", ids);
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const largura of [1280, 1024, 390] as const) {
    test(`${largura} px: nenhuma tela da Conta tem o menu lateral; a casca e o título seguem`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      for (const t of TELAS_DA_CONTA) {
        await test.step(t.rota, async () => {
          await p.goto(t.rota, { waitUntil: "domcontentloaded" });
          await expect(p.locator("[data-conta-casca]"), t.rota).toHaveAttribute("data-secao", t.secao, { timeout: 30_000 });
          await expect(p.getByTestId("conta-menu-lateral"), t.rota).toHaveCount(0);
          await expect(p.locator('[data-conta-casca] nav[aria-label="Conta"]'), t.rota).toHaveCount(0);
          await expect(p.locator("h1:visible"), t.rota).toHaveCount(1);
        });
      }
      await p.context().close();
    });
  }

  // CC-2 (Pista 4, 15/12): a trava por forma, não por nome. Fora do painel do menu e do conteúdo da tela, nenhum elemento
  // visível da casca à esquerda da coluna da tela nem acima do h1 com ligações para outras secções de secoes.ts (o voltar
  // declarado da subtela, "← <secção>", é a exceção).
  for (const largura of [1280, 1024] as const) {
    test(`${largura} px: CC-2/CC-2b — na página inteira, nenhuma ligação para secções da Conta fora do conteúdo da tela`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      const hrefs = SECOES_CONTA.map((s) => s.href);
      for (const t of TELAS_DA_CONTA) {
        await test.step(t.rota, async () => {
          await p.goto(t.rota, { waitUntil: "domcontentloaded" });
          await expect(p.locator("[data-conta-casca]")).toHaveAttribute("data-secao", t.secao, { timeout: 30_000 });
          await p.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
          const fora = await p.evaluate((hs) => {
            const casca = document.querySelector("[data-conta-casca]")!;
            const coluna = casca.querySelector(":scope > div.min-w-0")!.getBoundingClientRect();
            const h1 = Array.from(document.querySelectorAll("h1")).map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.height > 0)!;
            const aqui = location.pathname;
            // CC-2b (Pista 4, remordida, MA6): a página inteira, não só a casca. Ficam de fora só a barra de cima (a
            // faixa), o painel do menu e a barra de baixo. Fora da casca, nenhuma ligação para secções da Conta; dentro
            // dela, nenhuma à esquerda da coluna da tela nem acima do título (o voltar declarado da subtela é a exceção).
            const FORA = 'header, [data-testid="mu-faixa"], [role="dialog"], [data-testid="mu-painel"], nav[data-testid="mu-barra"]';
            return Array.from(document.querySelectorAll("a[href]"))
              .filter((a) => !a.closest(FORA))
              .filter((a) => !a.closest('[data-testid="voltar-lista"]') && a.getAttribute("data-testid") !== "voltar-lista")
              .map((a) => ({ href: new URL((a as HTMLAnchorElement).href).pathname, r: a.getBoundingClientRect(), texto: (a as HTMLElement).innerText.trim(), naCasca: casca.contains(a) }))
              .filter((l) => l.r.width > 0 && l.r.height > 0 && hs.includes(l.href) && l.href !== aqui)
              .filter((l) => !l.naCasca || l.r.right <= coluna.left + 1 || l.r.bottom <= h1.top + 1)
              .map((l) => `${l.naCasca ? "casca" : "fora da casca"}: ${l.texto} → ${l.href} @(${Math.round(l.r.left)},${Math.round(l.r.top)})`);
          }, hrefs);
          expect(fora, `${t.rota}: ligações para secções fora do conteúdo da tela`).toEqual([]);
          // Nenhuma coluna à esquerda da tela: a coluna começa no lado esquerdo da casca.
          const desvio = await p.locator("[data-conta-casca]").evaluate((c) => Math.round(c.querySelector(":scope > div.min-w-0")!.getBoundingClientRect().left - c.getBoundingClientRect().left));
          expect(desvio, `${t.rota}: a coluna da tela começa no lado esquerdo da casca`).toBeLessThanOrEqual(1);
        });
      }
      await p.context().close();
    });
  }

  // O menu aberto não aninha elementos interativos (um <button> ou <a> dentro de outro, ou dentro de um menuitem).
  for (const largura of [1280, 390] as const) {
    test(`${largura} px: o menu aberto, na tela 13, sem interativos aninhados`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      await p.goto("/dashboard/conta/dados-fiscais", { waitUntil: "domcontentloaded" });
      await expect(p.getByTestId("conta-h1").filter({ visible: true })).toHaveText("Dados fiscais", { timeout: 30_000 });
      const painel = await abrirMenu(p);
      await abrirGrupo(p, "conta");
      const aninhados = await painel.evaluate((el) =>
        Array.from(el.querySelectorAll("a, button, [role=menuitem], [role=menuitemradio], [role=link], [role=button]"))
          .filter((x) => x.parentElement?.closest("a, button, [role=menuitem], [role=menuitemradio], [role=link], [role=button]"))
          .map((x) => `${x.tagName.toLowerCase()}[${x.getAttribute("data-testid") ?? x.textContent?.trim()}]`),
      );
      expect(aninhados).toEqual([]);
      await p.keyboard.press("Escape");
      await p.context().close();
    });
  }

  for (const largura of [1280, 390] as const) {
    test(`${largura} px: telas 10 a 13 — o título é o nome da folha do menu, e o menu aberto marca essa folha`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      for (const f of FOLHAS_DA_CONTA) {
        await test.step(`tela ${f.tela}: ${f.rota}`, async () => {
          await p.goto(f.rota, { waitUntil: "domcontentloaded" });
          await expect(p.getByTestId("conta-h1").filter({ visible: true })).toHaveText(f.nome, { timeout: 30_000 });
          await abrirMenu(p);
          const grupo = await abrirGrupo(p, "conta");
          const folha = grupo.locator(`[data-href="${f.rota}"]`);
          await expect(folha).toHaveCount(1);
          // Um nome por destino: o texto da folha (sem o contador) é o título da tela.
          expect((await folha.innerText()).split("\n")[0].trim(), `tela ${f.tela}: menu × título`).toBe(f.nome);
          // O atual: aria-current="page" só nesta folha, e a marca do mockup.
          // Asserção alterada (seguimento da casca, MU-7 alargado à casca por decisão do Gerente, 16/12): a marca é o .on
          // do mockup, #0B5136 a 800 (antes, peso 600 e o verde da casa). A mesma força: o peso calculado, exato, e agora
          // também a cor, ambos de VALORES_DO_MOCKUP.
          await expect(folha).toHaveAttribute("aria-current", "page");
          await expect(p.getByTestId("mu-painel").locator('[aria-current="page"]')).toHaveCount(1);
          await expect(folha).toHaveCSS("font-weight", VALORES_DO_MOCKUP.marcaDoAtual.peso);
          await expect(folha).toHaveCSS("color", VALORES_DO_MOCKUP.marcaDoAtual.cor);
          await expect(grupo.locator(':scope [data-href]:not([aria-current="page"])').first()).toHaveCSS("font-weight", "500");
          await p.keyboard.press("Escape");
        });
      }
      await p.context().close();
    });
  }

  test("1280 px: o atual no menu — o grupo da tela vem aberto; Perfil marca o cartão; Configurações e Início; fora do menu, nada", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await naLargura(p, 1280);
    // Ao abrir numa tela do grupo Conta, o grupo dela vem aberto (sem o tocar).
    await p.goto("/dashboard/conta/dados-fiscais", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("conta-h1")).toHaveText("Dados fiscais", { timeout: 30_000 });
    await abrirMenu(p);
    await expect(p.getByTestId("mu-grupo-conta")).toHaveAttribute("aria-expanded", "true");
    await expect(p.getByTestId("mu-filhos-conta").locator('[aria-current="page"]')).toHaveAttribute("data-href", "/dashboard/conta/dados-fiscais");
    await p.keyboard.press("Escape");

    const casos: { rota: string; atual: string | null }[] = [
      { rota: "/dashboard/conta/perfil", atual: "perfil" },
      { rota: "/dashboard/configuracoes", atual: "/dashboard/configuracoes" },
      { rota: "/dashboard", atual: "/dashboard" },
      // Telas da Conta que o menu único (v3.1) não tem: nenhum item a fingir de atual.
      { rota: "/dashboard/conta/dados", atual: null },
      { rota: "/dashboard/conta/privacidade", atual: null },
      { rota: "/dashboard/conta/seguranca", atual: null },
    ];
    for (const c of casos) {
      await test.step(c.rota, async () => {
        await p.goto(c.rota, { waitUntil: "domcontentloaded" });
        await expect(p.getByTestId("mu-faixa")).toBeVisible({ timeout: 30_000 });
        await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        expect(await itemAtualNoMenu(p), c.rota).toBe(c.atual);
      });
    }
    await p.context().close();
  });

  test("1280 px: os endereços antigos (apelidos) abrem a tela certa", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await naLargura(p, 1280);
    const apelidos = [
      { rota: "/dashboard/conta/plano", caminho: "/dashboard/conta/plano", h1: "Pagamentos", secao: "pagamentos" },
      { rota: "/dashboard/conta/excluir", caminho: "/dashboard/conta/excluir", h1: "Sair da Viva", secao: "privacidade" },
      { rota: "/dashboard/conta/notificacoes", caminho: "/dashboard/notificacoes", h1: "Notificações", secao: "notificacoes" },
      { rota: "/dashboard/conta/perfil-publico", caminho: "/dashboard/conta/perfil", h1: "Perfil", secao: "perfil" },
      { rota: "/dashboard/conta/avaliacoes", caminho: "/dashboard/avaliacoes", h1: "Avaliações", secao: "avaliacoes" },
    ];
    for (const a of apelidos) {
      await test.step(a.rota, async () => {
        await p.goto(a.rota, { waitUntil: "domcontentloaded" });
        await expect.poll(() => new URL(p.url()).pathname, { timeout: 30_000 }).toBe(a.caminho);
        await expect(p.locator("h1:visible")).toHaveText([a.h1], { timeout: 30_000 });
        await expect(p.locator("[data-conta-casca]")).toHaveAttribute("data-secao", a.secao);
        await expect(p.getByTestId("conta-menu-lateral")).toHaveCount(0);
      });
    }
    await p.context().close();
  });
  // CC-4 (Pista 4, remordida 7740019278), CC-4b, CC-4c e SEQ-1 (seguimento da casca, coordenador 16/12; decisões do
  // Gerente na mesma ronda). Asserção alterada: antes, a 390 o título da faixa (mu-titulo) era o nome da tela, e Dados
  // ficava de fora (CC-4b pendente). Agora, como no mockup aprovado, a faixa das telas da Conta (e das próprias do menu)
  // leva o logótipo e NENHUM título, a 390 e a 1280; o nome mora na cabeça da tela (o voltar e o h1), lido da mesma fonte
  // (secoes.ts: secções e sub-telas), e é o texto da folha do menu onde há folha. A mesma força: igualdade exata do nome,
  // agora contra a fonte importada, em mais telas (Dados e as duas sub-telas de Privacidade, com o voltar a Privacidade).
  const nome = (id: SecaoConta) => itemDaSecao(id).rotulo;
  const TELAS_CC4: readonly { rota: string; nome: string; noMenu: boolean; voltar?: { rotulo: string; href: string } }[] = [
    { rota: "/dashboard/conta/perfil", nome: nome("perfil"), noMenu: false },
    { rota: "/dashboard/conta/papeis", nome: nome("papeis"), noMenu: false },
    { rota: "/dashboard/avaliacoes", nome: nome("avaliacoes"), noMenu: false },
    { rota: "/dashboard/conta/dados", nome: nome("dados"), noMenu: false },
    { rota: "/dashboard/conta/privacidade", nome: nome("privacidade"), noMenu: false },
    { rota: "/dashboard/conta/seguranca", nome: nome("seguranca"), noMenu: false },
    { rota: "/dashboard/notificacoes", nome: nome("notificacoes"), noMenu: true },
    { rota: "/dashboard/conta/pagamentos", nome: nome("pagamentos"), noMenu: false },
    { rota: "/dashboard/conta/ajuda", nome: nome("ajuda"), noMenu: false },
    { rota: "/dashboard/conta/taxas-e-pagamentos", nome: nome("taxas-e-pagamentos"), noMenu: true },
    { rota: "/dashboard/conta/documentos-e-verificacao", nome: nome("documentos-e-verificacao"), noMenu: true },
    { rota: "/dashboard/conta/dados-fiscais", nome: nome("dados-fiscais"), noMenu: true },
    { rota: "/dashboard/configuracoes", nome: TITULO_CONFIGURACOES, noMenu: true },
    ...SUBTELAS_CONTA.map((s) => ({ rota: s.href, nome: s.rotulo, noMenu: false, voltar: { rotulo: nome(s.mae), href: itemDaSecao(s.mae).href } })),
  ];
  test("os nomes medidos são os decididos (CC-4b \"Dados\"; CC-4c \"Sair da Viva\" e \"Apagar minha conta\", mãe Privacidade)", () => {
    expect(nome("dados")).toBe("Dados");
    expect(SUBTELAS_CONTA.map((s) => [s.href, s.rotulo, s.mae])).toEqual([
      ["/dashboard/conta/excluir", "Sair da Viva", "privacidade"],
      ["/dashboard/conta/apagar", "Apagar minha conta", "privacidade"],
    ]);
  });
  for (const largura of [390, 1280] as const) {
    test(`${largura} px: CC-4, CC-4b, CC-4c e SEQ-1 — a faixa com o logótipo e sem título; o h1, o voltar e a folha do menu dizem o nome da fonte`, async ({ browser }) => {
      const p = await entrar(browser, dono.email, senha);
      await naLargura(p, largura);
      for (const t of TELAS_CC4) {
        await test.step(t.rota, async () => {
          await p.goto(t.rota, { waitUntil: "domcontentloaded" });
          const h1 = p.locator("h1:visible");
          await expect(h1, `${t.rota}: o h1`).toHaveText([t.nome], { timeout: 30_000 });
          await expect(p.getByTestId("mu-titulo"), `${t.rota}: a faixa sem título`).toHaveCount(0);
          await expect(p.getByTestId("mu-faixa").getByTestId("mu-logo"), `${t.rota}: o logótipo na faixa`).toBeVisible();
          await expect(p.getByTestId("conta-menu-lateral"), `${t.rota}: sem a barra lateral`).toHaveCount(0);
          if (t.voltar) {
            const voltar = p.getByTestId("voltar-lista");
            await expect(voltar, `${t.rota}: o voltar à secção mãe`).toHaveText(`← ${t.voltar.rotulo}`);
            await expect(voltar).toHaveAttribute("href", t.voltar.href);
          }
          if (t.noMenu) {
            await abrirMenu(p);
            const grupo = await abrirGrupo(p, "conta");
            const folha = grupo.locator(`[data-href="${t.rota}"]`);
            await expect(folha).toHaveCount(1);
            expect((await folha.innerText()).split("\n")[0].trim(), `${t.rota}: a folha do menu`).toBe(t.nome);
            await p.keyboard.press("Escape");
          }
        });
      }
      await p.context().close();
    });
  }
  // As duas sub-telas de Privacidade voltam a Privacidade, pelo voltar delas (o clique leva lá).
  test("390 px: CC-4c — o voltar das duas sub-telas de Privacidade leva a Privacidade", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await naLargura(p, 390);
    for (const s of SUBTELAS_CONTA) {
      await test.step(s.href, async () => {
        await p.goto(s.href, { waitUntil: "domcontentloaded" });
        await expect(p.locator("h1:visible")).toHaveText([s.rotulo], { timeout: 30_000 });
        await p.getByTestId("voltar-lista").click();
        await expect.poll(() => new URL(p.url()).pathname, { timeout: 30_000 }).toBe(itemDaSecao(s.mae).href);
        await expect(p.locator("h1:visible")).toHaveText([nome(s.mae)], { timeout: 30_000 });
      });
    }
    await p.context().close();
  });
});
