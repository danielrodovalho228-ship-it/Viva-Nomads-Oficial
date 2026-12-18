import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  t2564 — item 54 da lista master (Gerente, 18/12/2026): o espelho do perfil do #4826 e as ligações partidas em produção.
  Cada ligação interna das telas do perfil abre uma página que existe (sem 404 nem erro), e uma ligação com âncora (#…)
  cai num elemento com esse id na página de destino. As telas medidas, para um dono com imóvel (dois papéis) e um morador:
  - /dashboard/conta/perfil (o perfil, com o espelho "Como os outros veem você" e os passos que faltam);
  - /dashboard/verificacoes (Selos do perfil);
  - a página pública do proprietário (/proprietario/<id>).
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
});
