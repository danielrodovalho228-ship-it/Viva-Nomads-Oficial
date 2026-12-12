import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2452 — Central da equipe, fatia 4c (mockup central-equipe-sequencia-completa, tela 13 "Prazos e prioridades", aprovado
  pelo Daniel em 12/12/2026) @central-f4c. "Marcar um item urgente pede o motivo e fica no registo."
   1. O banco (0404): só o servidor marca; quem não é admin não passa; sem o motivo não passa (e o chamado fica como
      estava); com o motivo, o registo, a prioridade e o evento vão juntos; o já urgente não escreve nada.
   2. A 390 px, no chamado: escolher "Urgente · P1" pede o motivo; sem ele, o erro e nada muda; com ele, o selo diz
      "Urgente · P1" e o registo de acções tem a linha com o motivo. Baixar para P3 continua na hora (T1741 caso 3).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `morador.t2452.${sufixo}@lab.vivanomads.test`, nome: "Caio Brandão", role: "tenant" as const };
const MOTIVO = "Morador sem água quente desde ontem, com criança pequena.";
const H = 3_600_000;
const ids: { pessoa?: string; equipe?: string; chamados: string[] } = { chamados: [] };

async function semear(assunto: string): Promise<{ id: string; numero: string }> {
  const agora = Date.now();
  const { data, error } = await adm()
    .from("chamados")
    .insert({ usuario_id: ids.pessoa, tipo: "suporte", categoria: "conta", prioridade: "p3", status: "aberto", canal: "site", assunto, responsavel_tipo: "humano", criado_em: new Date(agora - H).toISOString(), prazo_primeira_resposta: new Date(agora + 23 * H).toISOString(), prazo_resolucao: new Date(agora + 71 * H).toISOString(), simulacao: true })
    .select("id, numero_publico")
    .single();
  if (error) throw error;
  ids.chamados.push(data.id as string);
  return { id: data.id as string, numero: data.numero_publico as string };
}
const chamado = async (id: string) => (await adm().from("chamados").select("prioridade, prazo_resolucao").eq("id", id).single()).data as { prioridade: string; prazo_resolucao: string };
const registo = async (id: string) => ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, alvo_rotulo, motivo").eq("alvo_id", id).order("id")).data ?? []) as Record<string, unknown>[];

test.describe("T2452 — Central, fatia 4c: marcar urgente com o motivo @central-f4c", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.pessoa = await criarConta(pessoa, senha);
    const { data } = await adm().from("profiles").select("id").eq("role", "admin").limit(1).single();
    ids.equipe = data!.id as string;
  });
  test.afterAll(async () => {
    if (ids.chamados.length) await adm().from("chamados").delete().in("id", ids.chamados);
    await apagarContas([ids.pessoa]);
  });

  test("1. o banco: só o servidor; sem admin ou sem motivo nada muda; com o motivo, tudo junto; o já urgente não escreve", async () => {
    const c = await semear(`Chamado urgente pelo banco ${sufixo}`);
    const prazo1 = new Date(Date.now() + 2 * H).toISOString();
    const prazo2 = new Date(Date.now() + 8 * H).toISOString();
    const args = (autor: string, motivo: string | null) => ({ p_autor: autor, p_chamado: c.id, p_motivo: motivo, p_prazo_primeira: prazo1, p_prazo_resolucao: prazo2 });
    const sessao = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await sessao.auth.signInWithPassword({ email: pessoa.email, password: senha });
    expect((await sessao.rpc("marcar_atendimento_urgente", args(ids.pessoa!, MOTIVO))).error, "a pessoa não marca").not.toBeNull();
    expect((await adm().rpc("marcar_atendimento_urgente", args(ids.pessoa!, MOTIVO))).error?.message ?? "").toMatch(/admin/);
    expect((await adm().rpc("marcar_atendimento_urgente", args(ids.equipe!, "  "))).error, "sem o motivo não passa").not.toBeNull();
    expect((await chamado(c.id)).prioridade).toBe("p3");
    expect(await registo(c.id)).toEqual([]);
    const { data: linha, error } = await adm().rpc("marcar_atendimento_urgente", args(ids.equipe!, `  ${MOTIVO}  `));
    expect(error).toBeNull();
    expect(linha).not.toBeNull();
    const depois = await chamado(c.id);
    expect(depois.prioridade).toBe("p1");
    expect(new Date(depois.prazo_resolucao).toISOString()).toBe(prazo2);
    expect(await registo(c.id)).toEqual([{ acao: "item_marcado_urgente", alvo_tipo: "atendimento", alvo_rotulo: `Chamado ${c.numero} · Chamado urgente pelo banco ${sufixo}`, motivo: MOTIVO }]);
    const { data: ev } = await adm().from("chamado_eventos").select("acao, de, para, detalhe").eq("chamado_id", c.id).eq("acao", "prioridade");
    expect(ev).toEqual([{ acao: "prioridade", de: "p3", para: "p1", detalhe: MOTIVO }]);
    const { data: nada, error: eNada } = await adm().rpc("marcar_atendimento_urgente", args(ids.equipe!, MOTIVO));
    expect(eNada).toBeNull();
    expect(nada, "já urgente: nada a fazer").toBeNull();
    expect((await registo(c.id)).length).toBe(1);
  });

  test("2. a 390 px: P1 pede o motivo; sem ele, o erro; com ele, o selo e o registo", async ({ browser }) => {
    const c = await semear(`Chamado urgente pela tela ${sufixo}`);
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`/admin/atendimento/${c.id}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("chamado-prioridade")).toHaveText("Normal · P3", { timeout: 30_000 });
    await expect(page.getByTestId("chamado-prioridades-nota")).toHaveText("Estadia a decorrer e dinheiro passam à frente de tudo. O resto segue por antiguidade. Marcar um item urgente pede o motivo e fica no registo.");
    await page.getByTestId("chamado-seletor-prioridade").selectOption({ label: "Urgente · P1" });
    await expect(page.getByTestId("chamado-urgente-motivo")).toBeVisible();
    await page.getByTestId("chamado-urgente-confirmar").click();
    await expect(page.getByTestId("chamado-urgente-erro")).toHaveText("Escreva o motivo: marcar urgente fica no registo.");
    expect((await chamado(c.id)).prioridade).toBe("p3");
    await page.getByTestId("chamado-urgente-motivo").fill(MOTIVO);
    await page.screenshot({ path: "tests/laboratorio/saida/t2452-urgente-390.png", fullPage: true });
    await page.getByTestId("chamado-urgente-confirmar").click();
    await expect(page.getByTestId("chamado-prioridade")).toHaveText("Urgente · P1", { timeout: 20_000 });
    expect((await chamado(c.id)).prioridade).toBe("p1");
    expect(await registo(c.id)).toEqual([{ acao: "item_marcado_urgente", alvo_tipo: "atendimento", alvo_rotulo: `Chamado ${c.numero} · Chamado urgente pela tela ${sufixo}`, motivo: MOTIVO }]);
    await ctx.close();
  });
});
