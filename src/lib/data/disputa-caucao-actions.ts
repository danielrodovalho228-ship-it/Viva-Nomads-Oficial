"use server";

/*
  E1261 PR 3 — as ações da disputa dos descontos (ESPEC-E1261 v21, secção 6; PRONTIDAO-E1261-PR3-v7, 3.3 e 3.4; lote 28).
  Num ficheiro próprio, como a resposta. A chave vive DENTRO das ações: a de sempre (CAUCAO_PRAZOS_ATIVA) e o dia do corte;
  sem as duas, nada é gravado (F39).
   - Propor o acordo: uma das partes; o valor é o total a devolver, da parte indiscutível à caução inteira (F19); com
     `recusar`, recusa a proposta que a pessoa recebeu e abre a sua num só passo (F12). Aviso 9 à outra parte; na recusa,
     também o aviso 11 a quem tinha proposto.
   - Aceitar: a outra parte, nunca quem propôs (F13). A disputa fecha por acordo; o aviso 10 aos dois, com o dia da
     devolução já empurrado pelo tempo da disputa (F17, F22).
   - Registrar o resultado: uma das partes, só com o documento (F14), no mesmo cofre e com a mesma regra de arquivo do
     comprovante do E1248. Fecha a disputa, mesmo arquivada (F15); a proposta aberta fica sem efeito (F26). Aviso 12 à outra.
  As gravações são as funções da 0374 (de uma vez, ou nada, com a linha dos prazos presa): dois cliques ao mesmo tempo nunca
  fecham a disputa duas vezes (F23). Os textos são do coordenador (lote 28, textos 1 a 5; secção 10.4, avisos 9 a 12).
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recusaObservador } from "@/lib/qa/observador";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { diaDoCorte, fecharSeJaDevolvido, valorDaCaucaoRecebida } from "@/lib/caucao/devolucao-nos-prazos";
import { emitirTermoDoEncerramentoComRegistro } from "@/lib/fiscal/emitir";
import { urlDoDono, URL_DO_MORADOR } from "@/lib/caucao/devolucao-maquina";
import { enviar } from "@/lib/caucao/devolucao-servidor";
import { addDias, diasDeSuspensao, parteIndiscutivel, prazosDaSaida } from "@/lib/caucao/prazos";
import { itensQueContam } from "@/lib/caucao/resposta";
import { pdfAbre, validarComprovante } from "@/lib/caucao/comprovante-arquivo";
import { semMetadados } from "@/lib/foto-reconversao";
import {
  MSG_ARQUIVO_NAO_SUBIU,
  MSG_DISPUTA_ENCERRADA,
  MSG_JA_HA_PROPOSTA,
  MSG_JA_RESPONDIDA,
  MSG_NAO_REGISTROU,
  MSG_PROPRIA,
  MSG_RESULTADO_SEM_DOCUMENTO,
  MSG_SO_AS_PARTES,
  TEXTO_ACORDO_ACEITO,
  TEXTO_PROPOSTA_RECUSADA,
  TEXTO_RESULTADO_REGISTRADO,
  intervaloDaDisputaDoDesconto,
  recusaDoValor,
  textoAvisoAcordo,
  textoAvisoProposta,
  textoAvisoRecusada,
  textoAvisoResultado,
  textoPropostaEnviada,
} from "@/lib/caucao/disputa";

type Res = { ok: true; texto: string } | { ok: false; error: string };
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Papel = "dono" | "morador";
type Ctx = { admin: Admin; uid: string; papel: Papel; dono: string; morador: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** O cofre do comprovante do E1248 (folha do PR 3, 3.4: o mesmo cofre e a mesma regra de leitura). */
const BUCKET = "conferencia";
const outro = (p: Papel): Papel => (p === "dono" ? "morador" : "dono");
const urlDe = (p: Papel, contratoId: string) => (p === "dono" ? urlDoDono(contratoId) : URL_DO_MORADOR);
const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/** Os motivos das funções da 0374 → os textos do coordenador. */
const MSG_DO_MOTIVO: Record<string, string> = {
  encerrada: MSG_DISPUTA_ENCERRADA,
  ja_ha_proposta: MSG_JA_HA_PROPOSTA,
  ja_respondida: MSG_JA_RESPONDIDA,
  propria: MSG_PROPRIA,
  sem_proposta: MSG_JA_RESPONDIDA,
  sem_documento: MSG_RESULTADO_SEM_DOCUMENTO,
};

/** A sessão e o papel de quem age. Null: a chave desligada (F39), sem sessão ou sem contrato; "fora": quem não é parte. */
async function contexto(contratoId: string): Promise<Ctx | "fora" | null> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte() || !UUID_RE.test(contratoId)) return null;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: c } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", contratoId).maybeSingle();
  if (!c) return null;
  const dono = (c.properties as unknown as { owner_id?: string | null } | null)?.owner_id ?? null;
  const morador = (c.tenant_id as string | null) ?? null;
  if (!dono || !morador || (user.id !== dono && user.id !== morador)) return "fora";
  const recusaQa = await recusaObservador(user.id, { perfis: [dono, morador], semPerfil: 0 });
  if (recusaQa) return null;
  return { admin, uid: user.id, papel: user.id === dono ? "dono" : "morador", dono, morador };
}

/** Os limites do valor: a parte indiscutível (a caução menos os descontos que contam) e a caução recebida. */
async function limites(admin: Admin, contratoId: string): Promise<{ piso: number; caucao: number } | null> {
  const [caucao, { data: itens, error }] = await Promise.all([
    valorDaCaucaoRecebida(admin, contratoId),
    admin.from("caucao_desconto_itens").select("valor, status").eq("contrato_id", contratoId),
  ]);
  if (caucao == null || error) return null;
  const contam = itensQueContam(((itens ?? []) as { valor: number; status: string }[]).map((i) => ({ ...i, valor: Number(i.valor) })));
  return { piso: parteIndiscutivel(caucao, contam), caucao };
}

async function avisar(admin: Admin, ctx: Ctx, para: Papel, contratoId: string, evento: "caucao_proposta_acordo" | "caucao_acordo_registrado" | "caucao_proposta_recusada" | "caucao_resultado_registrado", texto: string) {
  try {
    await enviar(admin, { evento, userId: para === "dono" ? ctx.dono : ctx.morador, papel: para, contratoId, url: urlDe(para, contratoId), texto, cta: "Ver a caução" });
  } catch (e) {
    console.error(`[caucao-disputa] o aviso ${evento} não saiu:`, e instanceof Error ? e.message : e);
  }
}

/** UMA DAS PARTES propõe um acordo; com `recusar`, recusa a proposta que recebeu e propõe outro valor, num só passo. */
export async function proporAcordoDaCaucao(input: { contratoId: string; valor: number; recusar?: string | null }): Promise<Res> {
  const ctx = await contexto(input.contratoId);
  if (ctx === "fora") return { ok: false, error: MSG_SO_AS_PARTES };
  if (!ctx) return { ok: false, error: MSG_NAO_REGISTROU };
  const { admin } = ctx;
  const lim = await limites(admin, input.contratoId);
  if (!lim) return { ok: false, error: MSG_NAO_REGISTROU };
  const recusa = recusaDoValor({ valor: Number(input.valor), ...lim });
  if (recusa) return { ok: false, error: recusa };
  const recusar = input.recusar ?? null;
  // A proposta que se recusa, para o aviso 11 a quem a fez (lida antes: a função não a devolve).
  const { data: antiga } = recusar ? await admin.from("caucao_propostas_acordo").select("valor").eq("id", recusar).eq("contrato_id", input.contratoId).maybeSingle() : { data: null };
  const { data, error } = await admin.rpc("propor_acordo_caucao", { p_contrato: input.contratoId, p_papel: ctx.papel, p_autor: ctx.uid, p_valor: Number(input.valor), p_agora: new Date().toISOString(), p_recusar: recusar });
  if (error || !data) return { ok: false, error: MSG_NAO_REGISTROU };
  const r = data as { ok: boolean; motivo?: string };
  if (!r.ok) return { ok: false, error: MSG_DO_MOTIVO[r.motivo ?? ""] ?? MSG_NAO_REGISTROU };
  const quem = outro(ctx.papel);
  if (recusar && antiga) await avisar(admin, ctx, quem, input.contratoId, "caucao_proposta_recusada", textoAvisoRecusada({ valor: Number(antiga.valor) }));
  await avisar(admin, ctx, quem, input.contratoId, "caucao_proposta_acordo", textoAvisoProposta({ de: ctx.papel, valor: Number(input.valor) }));
  return { ok: true, texto: recusar ? TEXTO_PROPOSTA_RECUSADA : textoPropostaEnviada({ para: quem }) };
}

/** A OUTRA PARTE aceita a proposta aberta: a disputa fecha por acordo. */
export async function aceitarAcordoDaCaucao(input: { contratoId: string; propostaId: string }): Promise<Res> {
  const ctx = await contexto(input.contratoId);
  if (ctx === "fora") return { ok: false, error: MSG_SO_AS_PARTES };
  if (!ctx) return { ok: false, error: MSG_NAO_REGISTROU };
  const { admin } = ctx;
  const agora = new Date();
  const { data, error } = await admin.rpc("aceitar_acordo_caucao", { p_contrato: input.contratoId, p_proposta: input.propostaId, p_papel: ctx.papel, p_por: ctx.uid, p_agora: agora.toISOString() });
  if (error || !data) return { ok: false, error: MSG_NAO_REGISTROU };
  const r = data as { ok: boolean; motivo?: string; valor?: number };
  if (!r.ok) return { ok: false, error: MSG_DO_MOTIVO[r.motivo ?? ""] ?? MSG_NAO_REGISTROU };
  // D22: o acordo pelo que já foi devolvido fecha a caução agora, com o termo do encerramento.
  if (await fecharSeJaDevolvido(admin, input.contratoId, agora)) await emitirTermoDoEncerramentoComRegistro(input.contratoId).catch(() => null);
  const devolverAte = await devolverAteDepoisDoFim(admin, input.contratoId, agora);
  if (devolverAte) {
    const texto = textoAvisoAcordo({ valor: Number(r.valor), devolverAte });
    await avisar(admin, ctx, "dono", input.contratoId, "caucao_acordo_registrado", texto);
    await avisar(admin, ctx, "morador", input.contratoId, "caucao_acordo_registrado", texto);
  }
  return { ok: true, texto: TEXTO_ACORDO_ACEITO };
}

/** UMA DAS PARTES regista o resultado externo, com o documento (FormData: contratoId, saida, valor, arquivo). */
export async function registrarResultadoDaCaucao(formData: FormData): Promise<Res> {
  const contratoId = String(formData.get("contratoId") ?? "");
  const ctx = await contexto(contratoId);
  if (ctx === "fora") return { ok: false, error: MSG_SO_AS_PARTES };
  if (!ctx) return { ok: false, error: MSG_NAO_REGISTROU };
  const { admin } = ctx;
  const saida = String(formData.get("saida") ?? "");
  if (saida !== "vistoriador" && saida !== "juizado") return { ok: false, error: MSG_NAO_REGISTROU };
  const valor = Number(formData.get("valor"));
  const lim = await limites(admin, contratoId);
  if (!lim) return { ok: false, error: MSG_NAO_REGISTROU };
  const recusa = recusaDoValor({ valor, ...lim });
  if (recusa) return { ok: false, error: recusa };
  const file = formData.get("arquivo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: MSG_RESULTADO_SEM_DOCUMENTO };
  // A regra do arquivo do comprovante do E1248: PDF que abre, ou imagem da conferência, sem metadados.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const v = validarComprovante(bytes, file.size);
  if (!v.ok || (!v.imagem && !(await pdfAbre(bytes)))) return { ok: false, error: MSG_ARQUIVO_NAO_SUBIU };
  const limpo = v.imagem ? await semMetadados(bytes, v.tipo) : bytes;
  if (!limpo) return { ok: false, error: MSG_ARQUIVO_NAO_SUBIU };
  const path = `${ctx.uid}/${crypto.randomUUID()}.${v.ext}`;
  const { error: erroEnvio } = await admin.storage.from(BUCKET).upload(path, limpo, { contentType: v.tipo, upsert: false });
  if (erroEnvio) return { ok: false, error: MSG_ARQUIVO_NAO_SUBIU };
  const { data, error } = await admin.rpc("registrar_resultado_caucao", { p_contrato: contratoId, p_saida: saida, p_valor: valor, p_documento: path, p_papel: ctx.papel, p_por: ctx.uid, p_agora: new Date().toISOString() });
  const r = (data ?? null) as { ok: boolean; motivo?: string } | null;
  if (error || !r?.ok) {
    // O documento não ficou ligado à disputa: sai do cofre (nunca um documento solto).
    await admin.storage.from(BUCKET).remove([path]).catch(() => undefined);
    return { ok: false, error: error || !r ? MSG_NAO_REGISTROU : (MSG_DO_MOTIVO[r.motivo ?? ""] ?? MSG_NAO_REGISTROU) };
  }
  // D22: o resultado pelo que já foi devolvido fecha a caução agora, com o termo do encerramento.
  if (await fecharSeJaDevolvido(admin, contratoId, new Date())) await emitirTermoDoEncerramentoComRegistro(contratoId).catch(() => null);
  await avisar(admin, ctx, outro(ctx.papel), contratoId, "caucao_resultado_registrado", textoAvisoResultado({ de: ctx.papel, saida, valor }));
  return { ok: true, texto: TEXTO_RESULTADO_REGISTRADO };
}

/**
 * O dia da devolução depois de a disputa acabar (F17): o dia 30 da saída, empurrado pelos dias da disputa (da primeira
 * contestação até hoje) e pelos das devoluções contestadas do E1248 — a mesma soma da rotina diária.
 */
async function devolverAteDepoisDoFim(admin: Admin, contratoId: string, agora: Date): Promise<string | null> {
  const [{ data: prazo }, { data: acertos }, { data: itens }] = await Promise.all([
    admin.from("caucao_prazos").select("saida_em, respostas_em, disputa_fim_em").eq("contrato_id", contratoId).maybeSingle(),
    admin.from("caucao_acertos").select("contestado_em, central_decidido_em").eq("contrato_id", contratoId),
    admin.from("caucao_desconto_itens").select("status, status_antes_retirada, retirado_em").eq("contrato_id", contratoId),
  ]);
  const p = prazo as { saida_em: string; respostas_em: string | null; disputa_fim_em: string | null } | null;
  if (!p) return null;
  const disputa = intervaloDaDisputaDoDesconto({
    contestadoEm: p.respostas_em,
    encerradaEm: p.disputa_fim_em,
    itens: ((itens ?? []) as { status: string; status_antes_retirada: string | null; retirado_em: string | null }[]).map((i) => ({ status: i.status, statusAntes: i.status_antes_retirada, retiradoEm: i.retirado_em })),
    hoje: dia(agora),
  });
  const lista = ((acertos ?? []) as { contestado_em: string | null; central_decidido_em: string | null }[]).map((a) => ({ contestadoEm: a.contestado_em, decididoEm: a.central_decidido_em }));
  return addDias(prazosDaSaida(p.saida_em).devolucaoAte, diasDeSuspensao([...lista, ...(disputa ? [disputa] : [])]));
}
