import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarAdmin, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2447 — Central da equipe, fatia 2b (mockup central-equipe-sequencia-completa, tela 5 "Contestações", aprovado pelo
  Daniel em 12/12/2026) @central-f2b. "A decisão escreve-se no registo da vistoria e os dois lados a veem, com o motivo."
  O banco (0401): só o servidor decide; o dono do imóvel nunca decide, mesmo sendo admin; autor que não é admin e decisão
  sem motivo não passam (e a pendência fica contestada); com o motivo, a decisão e o registo vão juntos; decidir outra vez
  não passa. A tela, ponta a ponta (sem motivo, com motivo, os dois lados leem), está no T292 caso 3.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const admin = { email: `equipe.t2447.${sufixo}@lab.vivanomads.test`, nome: "Duda Contestações" };
const dono = { email: `dono.t2447.${sufixo}@lab.vivanomads.test`, nome: "Olga Mendes", role: "owner" as const };
const TITULO = `Casa 3 quartos, Tibery ${sufixo}`;
const MOTIVO = "A foto da entrada mostra o chuveiro só com água fria.";
const ids: { admin?: string; dono?: string; imovel?: string; pendencia?: string } = {};

const pendencia = async () => (await adm().from("conforto_pendencias").select("status, decidido_por, motivo_decisao").eq("id", ids.pendencia!).single()).data as { status: string; decidido_por: string | null; motivo_decisao: string | null };
const registo = async () => ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, alvo_rotulo, autor_nome, motivo").eq("alvo_id", ids.pendencia!).order("id")).data ?? []) as Record<string, unknown>[];

test.describe("T2447 — Central, fatia 2b: contestações @central-f2b", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.admin = await criarAdmin(admin.email, admin.nome, senha);
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO);
    const agora = Date.now();
    const { data, error } = await adm()
      .from("conforto_pendencias")
      .insert({ property_id: ids.imovel, chave: "agua_quente", status: "contestada", aberta_em: new Date(agora - 3_600_000).toISOString(), prazo_ate: new Date(agora + 71 * 3_600_000).toISOString(), texto_morador: "Chuveiro só sai frio.", contestada_em: new Date(agora).toISOString(), motivo_contestacao: "O chuveiro foi trocado na semana da entrega." })
      .select("id")
      .single();
    if (error) throw error;
    ids.pendencia = data.id as string;
  });
  test.afterAll(async () => {
    if (ids.pendencia) await adm().from("conforto_pendencias").delete().eq("id", ids.pendencia);
    await apagarContas([ids.admin, ids.dono]);
  });

  test("o banco: só o servidor; nunca o dono; sem admin ou sem motivo nada muda; com o motivo, a decisão e o registo juntos", async () => {
    const pessoa = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await pessoa.auth.signInWithPassword({ email: dono.email, password: senha });
    const { error: ePessoa } = await pessoa.rpc("decidir_contestacao", { p_autor: ids.dono, p_pendencia: ids.pendencia, p_decisao: "improcedente", p_motivo: MOTIVO });
    expect(ePessoa, "a pessoa não chama a função").not.toBeNull();

    const { error: eAutor } = await adm().rpc("decidir_contestacao", { p_autor: ids.dono, p_pendencia: ids.pendencia, p_decisao: "improcedente", p_motivo: MOTIVO });
    expect(eAutor?.message ?? "").toMatch(/próprio imóvel/);
    // O dono que também fosse admin: a mesma recusa (a regra do dono vem antes do registo).
    await adm().from("profiles").update({ role: "admin" }).eq("id", ids.dono!);
    const { error: eDonoAdmin } = await adm().rpc("decidir_contestacao", { p_autor: ids.dono, p_pendencia: ids.pendencia, p_decisao: "improcedente", p_motivo: MOTIVO });
    await adm().from("profiles").update({ role: "owner" }).eq("id", ids.dono!);
    expect(eDonoAdmin?.message ?? "").toMatch(/próprio imóvel/);

    const { error: eSem } = await adm().rpc("decidir_contestacao", { p_autor: ids.admin, p_pendencia: ids.pendencia, p_decisao: "procedente", p_motivo: null });
    expect(eSem, "sem motivo, o registo recusa").not.toBeNull();
    const { error: eCurto } = await adm().rpc("decidir_contestacao", { p_autor: ids.admin, p_pendencia: ids.pendencia, p_decisao: "procedente", p_motivo: "ok" });
    expect(eCurto, "motivo de 2 letras, o registo recusa").not.toBeNull();
    const { error: eOutra } = await adm().rpc("decidir_contestacao", { p_autor: ids.admin, p_pendencia: ids.pendencia, p_decisao: "aceite", p_motivo: MOTIVO });
    expect(eOutra, "só procedente ou improcedente").not.toBeNull();
    expect(await pendencia()).toEqual({ status: "contestada", decidido_por: null, motivo_decisao: null });
    expect(await registo()).toEqual([]);

    const { data: id, error } = await adm().rpc("decidir_contestacao", { p_autor: ids.admin, p_pendencia: ids.pendencia, p_decisao: "procedente", p_motivo: `  ${MOTIVO} ` });
    expect(error).toBeNull();
    expect(id).not.toBeNull();
    expect(await pendencia()).toEqual({ status: "procedente", decidido_por: ids.admin, motivo_decisao: MOTIVO });
    expect(await registo()).toEqual([{ acao: "contestacao_decidida", alvo_tipo: "contestacao", alvo_rotulo: `Contestação · ${TITULO}`, autor_nome: admin.nome, motivo: MOTIVO }]);

    const { error: eDeNovo } = await adm().rpc("decidir_contestacao", { p_autor: ids.admin, p_pendencia: ids.pendencia, p_decisao: "improcedente", p_motivo: MOTIVO });
    expect(eDeNovo?.message ?? "").toMatch(/já foi decidida/);
    expect((await registo()).length, "uma decisão só").toBe(1);
  });
});
