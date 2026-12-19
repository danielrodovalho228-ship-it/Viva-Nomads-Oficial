import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t2564 — item 54 da lista master (Gerente, 18/12/2026): o espelho do perfil do #4826 e as ligações partidas em produção.
  Cada ligação interna das telas do perfil abre uma página que existe (sem 404 nem erro), e uma ligação com âncora (#…)
  cai num elemento com esse id na página de destino. As telas medidas, para um dono com imóvel (dois papéis) e um morador:
  - /dashboard/conta/perfil (o perfil, com o espelho "Como os outros veem você" e os passos que faltam);
  - /dashboard/verificacoes (Selos do perfil);
  - a página pública do proprietário (/proprietario/<id>).
  A ronda de prova das 03h do Gerente (19/12, conta do Paulo) fechou o item com quatro achados e um risco, e a cura tem
  as suas provas aqui:
  (a)+(b) o espelho concorda consigo próprio e com o público: no modo proprietário, o desde, os imóveis e a resposta
      (data-fato) têm o MESMO texto no topo do espelho, no cartão inferior e na página pública;
  (c) a tela Selos do perfil não mostra a linha da identidade (chave §34 desligada), que o perfil não mostra como selo;
  (d) o cartão inferior abre a página pública pela mesma href do topo, e /proprietarios/<id> (plural) cai em
      /proprietario/<id>;
  (tel) com a leitura do estado do telefone a falhar, o painel #celular existe e a ligação cai nele.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2564.${sufixo}@lab.vivanomads.test`, nome: "Dora Dona", role: "owner" as const };
const morador = { email: `morador.t2564.${sufixo}@lab.vivanomads.test`, nome: "Rui Morador", role: "tenant" as const };
const ids: string[] = [];

async function entrar(browser: Browser, email: string): Promise<Page> {
  const p = await (await browser.newContext()).newPage();
  await p.setViewportSize({ width: 390, height: 844 });
  await entrarNaPagina(p, email, senha);
  return p;
}

/** As ligações internas visíveis do conteúdo da tela (o menu e a faixa ficam de fora: têm specs próprias). */
async function ligacoesDaTela(p: Page, rota: string): Promise<string[]> {
  await p.goto(rota, { waitUntil: "domcontentloaded" });
  await p.waitForLoadState("networkidle").catch(() => {});
  const hrefs = await p.locator("main a[href]").evaluateAll((els) =>
    els
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !e.closest('[data-testid="mu-painel"], [data-testid="mu-faixa"], nav[data-testid="mu-barra"]');
      })
      .map((e) => e.getAttribute("href")!)
      .filter((h) => h.startsWith("/") && !h.startsWith("//")),
  );
  return [...new Set(hrefs)];
}

/** Abre cada ligação: a página existe e, com âncora, o elemento da âncora está lá. Devolve as partidas, com o motivo. */
async function partidas(p: Page, origem: string, hrefs: string[]): Promise<string[]> {
  const mal: string[] = [];
  for (const h of hrefs) {
    const [caminho, ancora] = h.split("#");
    const r = await p.goto(caminho || origem, { waitUntil: "domcontentloaded" });
    const estado = r?.status() ?? 0;
    if (estado >= 400) {
      mal.push(`${origem} → ${h}: ${estado}`);
      continue;
    }
    if (await p.locator('[data-testid="painel-nao-encontrado"], [data-testid="nao-encontrada-anunciar"]').count()) {
      mal.push(`${origem} → ${h}: página não encontrada`);
      continue;
    }
    if (ancora) {
      // A secção da âncora pode chegar depois de a página carregar (lê o estado no cliente): espera-se até 15 s por ela.
      const existe = await p
        .waitForFunction((id) => !!document.getElementById(id), decodeURIComponent(ancora), { timeout: 15_000 })
        .then(() => true, () => false);
      if (!existe) mal.push(`${origem} → ${h}: a âncora #${ancora} não existe no destino`);
    }
  }
  return mal;
}

test.describe("t2564 — item 54: nenhuma ligação partida nas telas do perfil", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas reais com sessão).");
  test.describe.configure({ mode: "serial", timeout: 300_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    await criarImovelPronto(ids[0], `Studio T2564 ${sufixo}`, { ativo: true });
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => apagarContas(ids));

  for (const quem of ["dono", "morador"] as const) {
    test(`${quem}: as ligações do perfil, dos Selos do perfil e da página pública abrem páginas que existem`, async ({ browser }) => {
      const p = await entrar(browser, quem === "dono" ? dono.email : morador.email);
      // Item 54: o cartão inferior do dono (e a sua ligação) só aparece no modo proprietário.
      if (quem === "dono") {
        await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await trocarPapelPeloMenu(p, "proprietario");
      }
      const telas = ["/dashboard/conta/perfil", "/dashboard/verificacoes", ...(quem === "dono" ? [`/proprietario/${ids[0]}`] : [])];
      const mal: string[] = [];
      const vistas: string[] = [];
      for (const t of telas) {
        const hrefs = await ligacoesDaTela(p, t);
        vistas.push(`${t}: ${hrefs.length}`);
        mal.push(...(await partidas(p, t, hrefs)));
      }
      console.log(`[t2564] ${quem} — ligações vistas: ${vistas.join(" · ")}`);
      expect(mal, "ligações partidas").toEqual([]);
      await p.context().close();
    });
  }

  test("(a)+(b)+(d) dono no modo proprietário: o topo, o cartão inferior e a página pública dizem o mesmo", async ({ browser }) => {
    const p = await entrar(browser, dono.email);
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await trocarPapelPeloMenu(p, "proprietario");
    const lerFatos = (raiz: ReturnType<Page["locator"]>) =>
      raiz.locator("[data-fato]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-fato") ?? "", (e.textContent ?? "").replace(/\s+/g, " ").trim()]));

    await p.goto(`/proprietario/${ids[0]}`);
    const publico = p.getByTestId("proprietario-fatos");
    await expect(publico.locator('[data-fato="resposta"]')).toBeVisible({ timeout: 20_000 });
    const noPublico = await lerFatos(publico);

    await p.goto("/dashboard/conta/perfil");
    const topo = p.getByTestId("seu-perfil-publico");
    await expect(topo.locator('[data-fato="resposta"]')).toBeVisible({ timeout: 30_000 });
    const noTopo = await lerFatos(topo);
    const inferior = p.locator('[data-testid="espelho-papel"][data-papel="proprietario"]').filter({ visible: true }).first();
    await expect(inferior.locator('[data-fato="resposta"]')).toBeVisible({ timeout: 30_000 });
    const noInferior = await lerFatos(inferior);
    console.log(`[t2564] público ${JSON.stringify(noPublico)} · topo ${JSON.stringify(noTopo)} · inferior ${JSON.stringify(noInferior)}`);

    expect(noTopo.map(([c]) => c)).toEqual(["desde", "imoveis", "resposta"]);
    expect(noInferior, "o espelho concorda consigo próprio").toEqual(noTopo);
    for (const [chave, texto] of noTopo) expect(noPublico.find(([c]) => c === chave)?.[1], `${chave} igual ao público`).toBe(texto);
    // (a): o mês por extenso, nunca só o ano.
    expect(noTopo[0][1]).toMatch(/^Na Viva desde [a-zç]+ de \d{4}$/);

    // (d): o cartão inferior abre a página pública pela mesma href do topo, e ela abre.
    const href = `/proprietario/${ids[0]}`;
    await expect(inferior.getByTestId("espelho-abrir-pagina")).toHaveAttribute("href", href);
    await expect(topo.getByRole("link", { name: "Abrir a sua página pública" })).toHaveAttribute("href", href);
    await inferior.getByTestId("espelho-abrir-pagina").click();
    await expect(p).toHaveURL(new RegExp(`${href}$`), { timeout: 20_000 });
    await expect(p.getByTestId("pagina-proprietario")).toBeVisible();
    // (d): uma ligação antiga no plural cai na página certa.
    const r = await p.goto(`/proprietarios/${ids[0]}`);
    expect(r?.status()).toBe(200);
    await expect(p).toHaveURL(new RegExp(`${href}$`));
    await expect(p.getByTestId("pagina-proprietario")).toBeVisible();
    await p.context().close();
  });

  test("(c) a tela Selos do perfil não mostra a linha da identidade que o perfil não mostra como selo", async ({ browser }) => {
    const p = await entrar(browser, dono.email);
    await p.goto("/dashboard/verificacoes");
    await expect(p.getByTestId("verificacoes-email")).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("verificacoes-identidade")).toHaveCount(0);
    await expect(p.getByTestId("verificacoes-validade")).toHaveCount(0);
    await expect(p.getByTestId("verificacoes-para-que")).not.toContainText("identidade");
    await p.context().close();
  });

  test("(tel) com a leitura do estado do telefone a falhar, «Verificar telefone» cai no painel #celular", async ({ browser }) => {
    const p = await entrar(browser, morador.email);
    // As leituras do cliente (ações do servidor, POST com Next-Action) desta tela falham: o painel tem de existir.
    await p.route("**/dashboard/conta/dados**", (route) =>
      route.request().method() === "POST" && route.request().headers()["next-action"] ? route.abort() : route.continue(),
    );
    await p.goto("/dashboard/conta/dados#celular");
    await expect(p.locator("#celular")).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("telefone-sem-leitura")).toHaveText("Não foi possível ler o estado do celular agora. Recarregue a página.", { timeout: 20_000 });
    // A âncora pôs o painel na vista (não ficou no topo da tela).
    await expect(p.locator("#celular")).toBeInViewport({ timeout: 10_000 });
    await p.context().close();
  });
});
