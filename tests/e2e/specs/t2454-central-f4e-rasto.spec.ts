import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";

/*
  T2454 — Central da equipe, fatia 4e (mockup central-equipe-sequencia-completa, tela 15 "Investigações e rasto",
  aprovado pelo Daniel em 12/12/2026) @central-f4e. "Ver também é um acto."
   1. O banco (0405): o registo aceita "caso consultado" e "caso exportado" sobre um contrato, sem motivo; uma acção
      que não existe continua recusada.
   2. A 390 px, pelo Início: procurar um contrato pelo número abre a linha do tempo dele; abrir fica no registo (uma
      linha a mais, com quem); a linha mostra "Caso aberto pela equipe"; exportar dá o CSV do caso e fica no registo;
      um número que não existe diz que não há.
  O observador (sem abrir casos) está no T604: a tela some da barra dele e mostra só o aviso.
*/

const ref = (id: string) => `VN-CT-${id.slice(0, 8).toUpperCase()}`;
const contar = async (acao: string, contratoId: string) =>
  (await adm().from("registo_acoes_equipe").select("id", { count: "exact", head: true }).eq("acao", acao).eq("alvo_tipo", "contrato").eq("alvo_id", contratoId)).count ?? 0;

test.describe("T2454 — Central, fatia 4e: investigações e rasto @central-f4e", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  let contratoId = "";
  test.beforeAll(async () => {
    const { data } = await adm().from("contratos").select("id").order("created_at", { ascending: false }).limit(1).single();
    contratoId = (data as { id: string }).id;
  });

  test("1. o banco: caso consultado e exportado entram no registo, sem motivo; acção que não existe, não", async () => {
    const { data: a } = await adm().from("profiles").select("id").eq("role", "admin").is("anonymized_at", null).limit(1).single();
    const autor = (a as { id: string }).id;
    const base = { p_autor: autor, p_alvo_tipo: "contrato", p_alvo_id: contratoId, p_alvo_rotulo: ref(contratoId), p_motivo: null };
    for (const acao of ["caso_consultado", "caso_exportado"]) {
      const antes = await contar(acao, contratoId);
      const { error } = await adm().rpc("registar_acao_equipe", { ...base, p_acao: acao });
      expect(error?.message ?? null).toBeNull();
      expect(await contar(acao, contratoId)).toBe(antes + 1);
    }
    const { error: eInventada } = await adm().rpc("registar_acao_equipe", { ...base, p_acao: "caso_apagado" });
    expect(eInventada).not.toBeNull();
  });

  test("2. a 390 px: procurar abre a linha do tempo; abrir e exportar ficam no registo; número que não existe, não há", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    const entrada = page.getByTestId("central-entrada-rasto");
    await expect(entrada).toContainText("Investigações e rasto", { timeout: 30_000 });
    await entrada.click();
    await expect(page).toHaveURL(/\/admin\/rasto$/);
    await expect(page.getByTestId("rasto-contexto")).toHaveText("Procurar por um contrato e ver o caso inteiro, por ordem, numa linha só.", { timeout: 30_000 });
    await expect(page.getByTestId("rasto-regras")).toContainText("As conversas privadas entre morador e proprietário nunca entram.");

    const consultasAntes = await contar("caso_consultado", contratoId);
    await page.getByTestId("rasto-busca").fill(ref(contratoId).toLowerCase());
    await page.getByTestId("rasto-procurar").click();
    const caso = page.getByTestId("rasto-caso");
    await expect(caso).toHaveAttribute("data-contrato-id", contratoId, { timeout: 30_000 });
    await expect(caso).toContainText(`Contrato ${ref(contratoId)}, a linha do tempo`);
    // A ordem entre "criado" e "assinado" depende dos instantes de cada contrato (no lab, a semente assina no
    // mesmo instante em que cria); o que se exige é que o nascimento do contrato esteja na linha.
    await expect(caso.getByTestId("rasto-evento-titulo").filter({ hasText: /^Contrato criado$/ })).toHaveCount(1);
    // Ver também é um acto: a consulta entrou no registo antes de a linha ser lida, e aparece nela.
    expect(await contar("caso_consultado", contratoId)).toBe(consultasAntes + 1);
    await expect(caso.locator('[data-testid="rasto-evento"][data-da-equipe="sim"]').filter({ hasText: "Caso aberto pela equipe" }).last()).toBeVisible();
    await page.screenshot({ path: "tests/laboratorio/saida/t2454-central-rasto-390.png", fullPage: true });

    const exportacoesAntes = await contar("caso_exportado", contratoId);
    const href = await page.getByTestId("rasto-exportar").getAttribute("href");
    expect(href).toBe(`/api/admin/rasto/${contratoId}/exportar`);
    const r = await page.request.get(href!);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("text/csv");
    expect(r.headers()["cache-control"]).toContain("no-store");
    const csv = await r.text();
    expect(csv).toContain(`Caso;${ref(contratoId)}`);
    expect(csv).toContain("Quando (Brasília);O quê;Detalhe;Da equipe");
    expect(csv).toContain("Caso exportado pela equipe");
    expect(await contar("caso_exportado", contratoId)).toBe(exportacoesAntes + 1);

    await page.goto("/admin/rasto?caso=VN-CT-00000000", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("rasto-nao-ha")).toHaveText("Nenhum contrato com esse número.", { timeout: 30_000 });
    await page.goto("/admin/rasto?caso=qualquer-coisa", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("rasto-invalida")).toBeVisible({ timeout: 30_000 });
    await ctx.close();
  });
});
