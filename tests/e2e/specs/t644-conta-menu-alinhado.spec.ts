import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T644 — conformidade da Conta com os mockups perfil-01..08 (29/10): no computador o título de cada seção fica na MESMA
  linha e coluna. Cura da casca da Conta (SEQ-1): o menu lateral "Conta" saiu (antes, esta spec prendia-o na linha do
  título e à vista ao rolar); agora prende a ausência dele e o título no lugar, em todas as seções.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t644.${sufixo}@lab.vivanomads.test`, nome: "Carla Menu", role: "owner" as const };
const ids: string[] = [];
const SECOES = ["avaliacoes", "dados", "privacidade", "notificacoes", "pagamentos", "ajuda", "seguranca", "papeis"] as const;

/**
 * Topo do título e a coluna da casca, relativos à área que rola (o <main> do painel). Asserção alterada (cura da casca da
 * Conta, SEQ-1): antes, o topo do menu lateral e o do título; o menu lateral saiu, mede-se o título e a casca.
 */
const medir = (p: Page) =>
  p.evaluate(() => {
    const main = document.querySelector("[data-painel-main]") as HTMLElement;
    const r = main.getBoundingClientRect();
    const casca = document.querySelector("[data-conta-casca]")!.getBoundingClientRect();
    const h1 = Array.from(document.querySelectorAll("[data-testid=conta-cabecalho], [data-testid=conta-cabecalho-lateral]"))
      .map((e) => e.getBoundingClientRect())
      .filter((x) => x.height > 0)[0];
    return { titulo: h1 ? Math.round(h1.top - r.top) : null, cascaEsq: Math.round(casca.left - r.left), tituloEsq: h1 ? Math.round(h1.left - casca.left) : null };
  });

test.describe("T644 — Conta: sem menu lateral, o título na mesma linha em todas as seções", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    await adm().from("profiles").update({ is_teste: true }).in("id", ids);
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  // Asserção alterada (cura da casca da Conta, SEQ-1, mockup aprovado e v3.1): antes, o menu lateral começava na linha do
  // título, à mesma altura em todas as seções, e ficava à vista ao rolar. O menu lateral saiu de toda a Conta: agora, em
  // todas as seções, nenhum menu lateral; o título à mesma altura (≤ 2 px) e na mesma coluna (≤ 2 px), e o título começa
  // no lado esquerdo da casca (nenhuma coluna vazia no lugar da lateral).
  test("1280 px: sem menu lateral; o título à mesma altura e na mesma coluna em todas as seções", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    const medidas: Record<string, { titulo: number | null; cascaEsq: number; tituloEsq: number | null }> = {};
    for (const s of SECOES) {
      await p.goto(`/dashboard/conta/${s}`, { waitUntil: "domcontentloaded" });
      await expect(p.locator("[data-conta-casca]")).toBeVisible({ timeout: 30_000 });
      await expect(p.getByTestId("conta-menu-lateral")).toHaveCount(0);
      await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const m = await medir(p);
      console.log(`t644|${s}|${JSON.stringify(m)}`);
      medidas[s] = m;
      expect(m.titulo, `${s}: título visível`).not.toBeNull();
      expect(Math.abs(m.tituloEsq ?? 999), `${s}: o título começa no lado esquerdo da casca`).toBeLessThanOrEqual(2);
      if (s === "dados" || s === "avaliacoes") await p.screenshot({ path: `${SAIDA}/t644-conta-${s}-1280.png` });
    }
    const alturas = Object.values(medidas).map((m) => m.titulo!);
    const colunas = Object.values(medidas).map((m) => m.cascaEsq);
    expect(Math.max(...alturas) - Math.min(...alturas), `alturas do título: ${JSON.stringify(medidas)}`).toBeLessThanOrEqual(2);
    expect(Math.max(...colunas) - Math.min(...colunas), `colunas da casca: ${JSON.stringify(medidas)}`).toBeLessThanOrEqual(2);
    await p.context().close();
  });

  test("390 px: sem menu lateral (o celular usa ‹ Conta) — nada muda", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard/conta/dados", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("conta-h1")).toBeVisible({ timeout: 30_000 });
    // Asserção alterada (cura da casca da Conta, SEQ-1): antes toBeHidden (existia, escondida); agora não existe.
    await expect(p.getByTestId("conta-menu-lateral")).toHaveCount(0);
    await p.screenshot({ path: `${SAIDA}/t644-conta-dados-390.png` });
    await p.context().close();
  });
});
