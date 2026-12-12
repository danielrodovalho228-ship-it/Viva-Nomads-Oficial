import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";

/*
  T2455 — Central da equipe, fatia 4f (mockup central-equipe-sequencia-completa, tela 12 "Suporte por assunto", aprovado
  pelo Daniel em 12/12/2026) @central-f4f. "O Fale com a Viva, organizado. Cada assunto tem a sua fila e o seu prazo."
   1. A 390 px, pelo Início: a entrada "Fale com a Viva" leva aos assuntos; cinco assuntos, cada um com o link da sua fila;
      os abertos de cada assunto batem com a conta feita aqui, à parte, a partir do banco (sem simulações, sem fechados,
      sem as contas de teste e as da equipe); tocar num assunto abre a fila dele; só lê.
*/

const FILAS: Record<string, string[]> = {
  suporte: ["duvida", "conta", "contrato", "conflito", "sugestao", "nota_parceiro", "foto_perfil", "carteira"],
  manutencao_caucao: ["manutencao", "caucao", "imovel", "acesso_imovel"],
  antifraude: ["seguranca", "camera"],
  financeiro: ["cobranca"],
  anuncios: ["anuncio", "documentos"],
};
const ORDEM = ["antifraude", "manutencao_caucao", "financeiro", "anuncios", "suporte"];
const filaDe = (c: string | null) => ORDEM.find((f) => FILAS[f].includes(c ?? "")) ?? "suporte";

async function contaAParte(): Promise<Record<string, number>> {
  const [{ data: abertos }, { data: teste }, { data: equipe }] = await Promise.all([
    adm().from("chamados").select("categoria, usuario_id").eq("simulacao", false).not("status", "in", "(resolvido,encerrado)").limit(2000),
    adm().from("profiles").select("id").eq("is_teste", true).limit(5000),
    adm().from("profiles").select("id").eq("role", "admin").limit(1000),
  ]);
  const fora = new Set([...(teste ?? []), ...(equipe ?? [])].map((p) => (p as { id: string }).id));
  const n: Record<string, number> = Object.fromEntries(ORDEM.map((f) => [f, 0]));
  for (const c of (abertos ?? []) as { categoria: string | null; usuario_id: string | null }[]) if (!(c.usuario_id && fora.has(c.usuario_id))) n[filaDe(c.categoria)]++;
  return n;
}

test.describe("T2455 — Central, fatia 4f: suporte por assunto @central-f4f", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ timeout: 120_000 });

  test("1. a 390 px: do Início aos assuntos; cada um com a sua fila; os abertos batem com o banco; tocar abre a fila", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    const entrada = page.getByTestId("central-entrada-fale");
    await expect(entrada).toHaveAttribute("href", "/admin/atendimento/assuntos", { timeout: 30_000 });
    await entrada.click();
    await expect(page).toHaveURL(/\/admin\/atendimento\/assuntos$/);
    const tela = page.getByTestId("central-assuntos");
    await expect(page.getByTestId("assuntos-contexto")).toHaveText("O Fale com a Viva, organizado. Cada assunto tem a sua fila e o seu prazo.", { timeout: 30_000 });
    const linhas = tela.getByTestId("assunto");
    await expect(linhas).toHaveCount(5);
    expect(await linhas.evaluateAll((ls) => ls.map((l) => l.getAttribute("data-fila")))).toEqual(ORDEM);
    for (const f of ORDEM) await expect(tela.locator(`[data-testid="assunto"][data-fila="${f}"]`)).toHaveAttribute("href", `/admin/atendimento?fila=${f}`);

    const antes = await contaAParte();
    const naTela: Record<string, number> = {};
    for (const f of ORDEM) naTela[f] = Number(await tela.locator(`[data-testid="assunto"][data-fila="${f}"]`).getByTestId("assunto-abertos").textContent());
    const depois = await contaAParte();
    // Outra spec pode abrir ou fechar um chamado ao mesmo tempo: só se compara a fila em que a conta à parte não mudou.
    for (const f of ORDEM) if (antes[f] === depois[f]) expect(naTela[f], f).toBe(antes[f]);
    await expect(tela.locator("button, form, input, textarea, select")).toHaveCount(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t2455-central-assuntos-390.png", fullPage: true });

    await tela.locator('[data-testid="assunto"][data-fila="anuncios"]').click();
    await expect(page).toHaveURL(/\/admin\/atendimento\?fila=anuncios$/);
    await ctx.close();
  });
});
