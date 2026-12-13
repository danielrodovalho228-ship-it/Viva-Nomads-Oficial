import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gerarCodigoTotp } from "../fixtures/totp";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, cnpjAleatorio, criarAdmin, criarConta, criarImovelPronto, entrarNaPagina, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2390 — E1404 (Pista 3, mordida do #4548): o que a t2389 não cobria, a 390 px. Sem isto sobreviviam três mutantes da casca:
  o "Sair" antes dos atalhos, a Conta sem o selo na linha Notificações e a aba Conta sem o selo dos avisos.
  (a) o aviso preto de testes fica no Início e na Busca sem o topo; (b) admin: o /admin MANTÉM a barra do topo e a Conta
  tem "Painel admin"; (c) morador: o número de avisos por ler na aba Conta e na linha Notificações, sem "Painel admin",
  título "Mensagens" atrás da aba "Chat"; (d) dono: 6 abas, "Interesse" leva ao título "Interessados", "Modo morador" na
  Conta; (e) parceiro: o painel sem topo e "Parceiro" na Conta. Em todos, "Sair" é o último item da Conta.
*/
const senha = novaSenha();
const sx = novoSufixo();
const P = {
  admin: { email: `equipe.t2390.${sx}@lab.vivanomads.test`, nome: "[TESTE QA] Eva Equipe" },
  morador: { email: `mor.t2390.${sx}@lab.vivanomads.test`, nome: "[TESTE QA] Mia Morador", role: "tenant" as const },
  dono: { email: `dono.t2390.${sx}@lab.vivanomads.test`, nome: "[TESTE QA] Dan Dono", role: "owner" as const },
  parc: { email: `parc.t2390.${sx}@lab.vivanomads.test`, nome: "[TESTE QA] Pia Parceira", role: "owner" as const },
};
const ids: Record<string, string> = {};
let segredo = "";
const barra = (page: Page) => page.locator("nav[aria-label='Navegação principal']");
const M = { width: 390, height: 844 };

async function entrarAdmin(page: Page) {
  await liberarLimiteLogin(P.admin.email);
  await liberarLimiteLoginIp();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  const e = page.locator('input[name="email"], input[type="email"]').first();
  const s = page.locator('input[name="password"], input[type="password"]').first();
  await expect(async () => {
    if (/verificar-codigo|\/dashboard|\/admin/.test(page.url())) return;
    if ((await e.inputValue({ timeout: 5_000 })) !== P.admin.email) await e.fill(P.admin.email, { timeout: 5_000 });
    if ((await s.inputValue({ timeout: 5_000 })) !== senha) await s.fill(senha, { timeout: 5_000 });
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    await page.waitForURL(/verificar-codigo|\/dashboard|\/admin/, { timeout: 15_000 });
  }).toPass({ timeout: 50_000 });
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredo));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(/\/admin(?!.*verificar)/, { timeout: 30_000 });
  }
}

async function contaItens(page: Page) {
  await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
  const menu = page.getByTestId("conta-menu");
  await expect(menu).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  const atalhos = await menu.locator("section[aria-label='Atalhos'] a, section[aria-label='Atalhos'] button").allInnerTexts();
  const todos = await menu.locator("section a, section button").allInnerTexts();
  return { menu, atalhos: atalhos.map((t) => t.split("\n")[0].trim()), todos: todos.map((t) => t.split("\n")[0].trim()) };
}

test.describe("T2390 — E1404: a Conta, o selo e o /admin no celular", () => {
  test.describe.configure({ mode: "serial", timeout: 200_000 });

  test("visitante 390: o aviso preto de testes fica no Início e na Busca, sem o topo", async ({ page }) => {
    await page.setViewportSize(M);
    for (const r of ["/", "/buscar"]) {
      await page.goto(r);
      await expect(page.getByTestId("topo-publico"), r).toBeHidden();
      await expect(page.getByTestId("aviso-testes"), r).toBeVisible();
      await expect(page.getByTestId("aviso-testes"), r).toHaveText(/fase de testes/);
    }
  });

  test.describe("com sessão (laboratório)", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório.");
    test.beforeAll(async () => {
      ids.admin = await criarAdmin(P.admin.email, P.admin.nome, senha);
      const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
      const { error: el } = await c.auth.signInWithPassword({ email: P.admin.email, password: senha });
      if (el) throw el;
      const { data: f, error: ee } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2390" });
      if (ee) throw ee;
      segredo = f!.totp.secret;
      const { data: d } = await c.auth.mfa.challenge({ factorId: f!.id });
      const { error: ev } = await c.auth.mfa.verify({ factorId: f!.id, challengeId: d!.id, code: gerarCodigoTotp(segredo) });
      if (ev) throw ev;
      ids.morador = await criarConta(P.morador, senha);
      ids.dono = await criarConta(P.dono, senha);
      await criarImovelPronto(ids.dono, `Studio T2390 ${sx}`, { ativo: true });
      ids.parc = await criarConta(P.parc, senha);
      await criarImovelPronto(ids.parc, `Loft T2390 ${sx}`, { ativo: true });
      const { data, error } = await adm().from("parceiros").insert({ user_id: ids.parc, tipo_pessoa: "pj", documento: cnpjAleatorio(), nome_publico: `Pia Reparos ${sx}`, slug: `pia-t2390-${sx}`, categorias: ["limpeza"], cidades: ["Uberlândia"], descricao_curta: "Parceiro de laboratório.", status: "publicado", publicado_em: new Date().toISOString() }).select("id").single();
      if (error) throw error;
      ids.parceiro = data.id as string;
      for (let n = 0; n < 3; n++) {
        const { error: ea } = await adm().from("avisos").insert({ usuario_id: ids.morador, evento: "contract_status", prioridade: "critico", titulo: `Aviso T2390 ${n} ${sx}`, url: "/dashboard/notificacoes", ref_id: null, resolvido_em: null });
        if (ea) throw ea;
      }
    });
    test.afterAll(async () => {
      if (ids.parceiro) await adm().from("parceiros").delete().eq("id", ids.parceiro);
      if (ids.morador) await adm().from("avisos").delete().eq("usuario_id", ids.morador);
      await apagarContas([ids.admin, ids.morador, ids.dono, ids.parc]);
    });

    test("ADMIN 390: o /admin MANTÉM a barra do topo; a Conta tem Painel admin; Sair no fim", async ({ page }) => {
      await page.setViewportSize(M);
      await entrarAdmin(page);
      await expect(page).toHaveURL(/\/admin/);
      await page.waitForTimeout(1500);
      await expect(page.getByTestId("topo-celular"), "topo no /admin").toBeVisible();
      await expect(barra(page), "sem barra de baixo no /admin").toHaveCount(0);
      await page.screenshot({ path: "test-results/t2390-admin-390.png" });
      const { atalhos, todos } = await contaItens(page);
      console.log("ADMIN atalhos:", atalhos.join(" · "), "| todos:", todos.join(" · "));
      expect(atalhos).toContain("Painel admin");
      expect(todos[todos.length - 1]).toBe("Sair");
      // Asserção alterada (E1467, 12/12): a Conta é uma tela com sessão — o cabeçalho voltou.
      await expect(page.getByTestId("topo-celular"), "topo na Conta do admin").toBeVisible();
    });

    test("MORADOR 390: selo de avisos na aba Conta e na linha Notificações; sem Painel admin; Sair no fim; título Mensagens", async ({ page }) => {
      await page.setViewportSize(M);
      await entrarNaPagina(page, P.morador.email, senha);
      await page.goto("/dashboard");
      // Asserção alterada (E1467 / E1461, 12/12): o cabeçalho com logótipo, sino e foto voltou às telas com sessão.
      await expect(page.getByTestId("topo-celular")).toBeVisible();
      const selo = barra(page).getByTestId("aba-conta-contagem");
      await expect(selo).toBeVisible({ timeout: 20_000 });
      await expect(selo).toHaveText("3");
      await expect(barra(page).getByText("Chat", { exact: true })).toBeVisible();
      await expect(barra(page).getByText("Mensagens", { exact: true })).toHaveCount(0);
      await page.screenshot({ path: "test-results/t2390-morador-390.png" });
      const { menu, atalhos, todos } = await contaItens(page);
      console.log("MORADOR atalhos:", atalhos.join(" · "), "| todos:", todos.join(" · "));
      await expect(menu.getByTestId("conta-notificacoes-contagem")).toHaveText("3");
      expect(atalhos).not.toContain("Painel admin");
      expect(atalhos).toContain("Ajuda");
      expect(todos[todos.length - 1]).toBe("Sair");
      await barra(page).getByText("Chat", { exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/mensagens/);
      await expect(page.locator("h1").first()).toHaveText(/Mensagens/);
    });

    test("DONO 390: 6 abas com Interesse e Chat; título Interessados; Modo morador na Conta", async ({ page }) => {
      await page.setViewportSize(M);
      await entrarNaPagina(page, P.dono.email, senha);
      await page.goto("/dashboard");
      // Asserção alterada (E1467 / E1461, 12/12): o cabeçalho com logótipo, sino e foto voltou às telas com sessão.
      await expect(page.getByTestId("topo-celular")).toBeVisible();
      await expect(barra(page).locator("li")).toHaveCount(6);
      await expect(barra(page).getByText("Interesse", { exact: true })).toBeVisible();
      await expect(barra(page).getByText("Chat", { exact: true })).toBeVisible();
      const cortados = await barra(page).locator("a > span:last-child").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      expect(cortados).toEqual([]);
      await page.screenshot({ path: "test-results/t2390-dono-390.png" });
      await barra(page).getByText("Interesse", { exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard\/leads/);
      await expect(page.locator("h1").first()).toHaveText(/Interessados/);
      const { atalhos, todos } = await contaItens(page);
      console.log("DONO atalhos:", atalhos.join(" · "), "| todos:", todos.join(" · "));
      expect(atalhos).toContain("Modo morador");
      expect(todos[todos.length - 1]).toBe("Sair");
    });

    test("PARCEIRO 390: o painel do parceiro com o topo (E1467); a Conta tem Parceiro → /dashboard/parceiro", async ({ page }) => {
      await page.setViewportSize(M);
      await entrarNaPagina(page, P.parc.email, senha);
      await page.goto("/dashboard/parceiro");
      await expect(page).toHaveURL(/\/dashboard\/parceiro/);
      await page.waitForTimeout(1500);
      // Asserção alterada (E1467 / E1461, 12/12): o cabeçalho com logótipo, sino e foto voltou às telas com sessão.
      await expect(page.getByTestId("topo-celular")).toBeVisible();
      await expect(barra(page)).toBeVisible();
      await page.screenshot({ path: "test-results/t2390-parceiro-390.png" });
      const { menu, atalhos, todos } = await contaItens(page);
      console.log("PARCEIRO atalhos:", atalhos.join(" · "), "| todos:", todos.join(" · "));
      expect(atalhos).toContain("Parceiro");
      await expect(menu.locator("section[aria-label='Atalhos']").getByRole("link", { name: /^Parceiro/ })).toHaveAttribute("href", "/dashboard/parceiro");
      expect(todos[todos.length - 1]).toBe("Sair");
    });
  });
});
