import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2450 — Central da equipe, fatia 4a (mockup central-equipe-sequencia-completa, tela 8 "Saúde e alertas", aprovado pelo
  Daniel em 12/12/2026) @central-f4a. "Quando um alerta abre, ele fica aqui e no Início da Central até alguém o fechar
  com a resolução escrita."
   1. O banco (0403): só o servidor abre e fecha; a mesma origem não abre dois; quem não é admin não fecha; sem a
      resolução não fecha (e o alerta fica aberto); com ela, o registo e o fecho vão juntos; fechar outra vez não passa.
   2. A 390 px: o alerta aberto aparece no Início e leva à Saúde e alertas; fechar sem a resolução diz o erro; com a
      resolução, o alerta sai das duas telas e o registo de acções tem a linha com a resolução.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `morador.t2450.${sufixo}@lab.vivanomads.test`, nome: "Rui Teixeira", role: "tenant" as const };
const RESOLUCAO = "A limpeza antiga foi corrigida; a cópia de hoje completou.";
const ids: { pessoa?: string; equipe?: string; alertas: number[] } = { alertas: [] };
const abrir = async (rotulo: string) => {
  const { data, error } = await adm().rpc("abrir_alerta_central", { p_origem: `t2450:${sufixo}:${rotulo}`, p_tipo: "backup_copia", p_titulo: `Cópia de teste ${sufixo} ${rotulo}`, p_detalhe: "falhou na etapa da limpeza antiga" });
  if (error) throw error;
  if (data !== null) ids.alertas.push(Number(data));
  return data as number | null;
};
const alerta = async (id: number) => (await adm().from("alertas_central").select("fechado_em, fechado_por, resolucao").eq("id", id).single()).data as { fechado_em: string | null; fechado_por: string | null; resolucao: string | null };
const registo = async (id: number) => ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, alvo_rotulo, motivo").eq("alvo_tipo", "alerta").eq("alvo_id", String(id)).order("id")).data ?? []) as Record<string, unknown>[];

test.describe("T2450 — Central, fatia 4a: saúde e alertas @central-f4a", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.pessoa = await criarConta(pessoa, senha);
    const { data } = await adm().from("profiles").select("id").eq("role", "admin").limit(1).single();
    ids.equipe = data!.id as string;
  });
  test.afterAll(async () => {
    if (ids.alertas.length) await adm().from("alertas_central").delete().in("id", ids.alertas);
    await apagarContas([ids.pessoa]);
  });

  test("1. o banco: só o servidor; uma origem, um alerta; sem a resolução não fecha; com ela, o registo e o fecho juntos", async () => {
    const sessao = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await sessao.auth.signInWithPassword({ email: pessoa.email, password: senha });
    const { error: eAbreSessao } = await sessao.rpc("abrir_alerta_central", { p_origem: `t2450:${sufixo}:sessao`, p_tipo: "backup_copia", p_titulo: "x", p_detalhe: null });
    expect(eAbreSessao, "a pessoa não abre alerta").not.toBeNull();
    const id = await abrir("banco");
    expect(id).not.toBeNull();
    expect(await abrir("banco"), "a mesma origem não abre outro").toBeNull();
    const { error: eLe } = await sessao.from("alertas_central").select("id").eq("id", id!);
    expect(eLe ?? null).toBeNull();
    expect(((await sessao.from("alertas_central").select("id").eq("id", id!)).data ?? []).length, "a pessoa não lê").toBe(0);
    const { error: eFechaSessao } = await sessao.rpc("fechar_alerta_central", { p_autor: ids.pessoa, p_alerta: id, p_resolucao: RESOLUCAO });
    expect(eFechaSessao, "a pessoa não fecha").not.toBeNull();
    const { error: eAutor } = await adm().rpc("fechar_alerta_central", { p_autor: ids.pessoa, p_alerta: id, p_resolucao: RESOLUCAO });
    expect(eAutor?.message ?? "").toMatch(/admin/);
    const { error: eSem } = await adm().rpc("fechar_alerta_central", { p_autor: ids.equipe, p_alerta: id, p_resolucao: "  " });
    expect(eSem, "sem a resolução não fecha").not.toBeNull();
    expect((await alerta(id!)).fechado_em).toBeNull();
    expect(await registo(id!)).toEqual([]);
    const { data: linha, error: eFecha } = await adm().rpc("fechar_alerta_central", { p_autor: ids.equipe, p_alerta: id, p_resolucao: `  ${RESOLUCAO}  ` });
    expect(eFecha).toBeNull();
    expect(linha).not.toBeNull();
    const a = await alerta(id!);
    expect(a.fechado_em).not.toBeNull();
    expect(a.fechado_por).toBe(ids.equipe);
    expect(a.resolucao).toBe(RESOLUCAO);
    expect(await registo(id!)).toEqual([{ acao: "alerta_fechado", alvo_tipo: "alerta", alvo_rotulo: `Cópia de teste ${sufixo} banco`, motivo: RESOLUCAO }]);
    const { error: eDeNovo } = await adm().rpc("fechar_alerta_central", { p_autor: ids.equipe, p_alerta: id, p_resolucao: RESOLUCAO });
    expect(eDeNovo?.message ?? "").toMatch(/já foi fechado/);
  });

  test("2. a 390 px: do Início à Saúde; sem a resolução, o erro; com ela, o alerta sai e fica no registo", async ({ browser }) => {
    const id = (await abrir("tela"))!;
    const titulo = `Cópia de teste ${sufixo} tela`;
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    const noInicio = page.getByTestId("central-alerta");
    await expect(noInicio).toContainText(/há \d+ alertas? por fechar\./, { timeout: 30_000 });
    await expect(noInicio.getByRole("link", { name: "Ver em Saúde e alertas" })).toHaveAttribute("href", "/admin/sistema#alertas");
    await noInicio.getByRole("link", { name: "Ver em Saúde e alertas" }).click();
    await expect(page).toHaveURL(/\/admin\/sistema#alertas$/);
    await expect(page.getByTestId("saude-contexto")).toHaveText("O estado da casa, sem ser preciso ir procurar.", { timeout: 30_000 });
    await expect(page.getByTestId("saude-alertas-nota")).toHaveText("Quando um alerta abre, ele fica aqui e no Início da Central até alguém o fechar com a resolução escrita.");
    const linha = page.locator(`[data-testid="alerta-aberto"][data-alerta-id="${id}"]`);
    await expect(linha.getByTestId("alerta-titulo")).toHaveText(titulo);
    await linha.getByTestId("alerta-fechar").click();
    await expect(linha.getByTestId("alerta-erro")).toHaveText("Escreva a resolução: o alerta só fecha com ela.");
    expect((await alerta(id)).fechado_em).toBeNull();
    await page.screenshot({ path: "tests/laboratorio/saida/t2450-saude-alertas-390.png", fullPage: true });
    await linha.getByTestId("alerta-resolucao").fill(RESOLUCAO);
    await linha.getByTestId("alerta-fechar").click();
    await expect(page.locator(`[data-testid="alerta-aberto"][data-alerta-id="${id}"]`)).toHaveCount(0, { timeout: 20_000 });
    expect((await alerta(id)).resolucao).toBe(RESOLUCAO);
    expect(await registo(id)).toEqual([{ acao: "alerta_fechado", alvo_tipo: "alerta", alvo_rotulo: titulo, motivo: RESOLUCAO }]);
    await ctx.close();
  });
});
