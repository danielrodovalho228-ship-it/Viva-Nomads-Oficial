"use server";

/*
  E1261 PR 2 — a resposta do morador, item a item, e a retirada de um desconto pelo dono (ESPEC-E1261 v18, secções 4.2 e 4.3;
  PRONTIDAO-E1261-PR2-v6, secções 3.3, 3.5, 3.8, 3.9 e 3.10). Num ficheiro próprio, como o parecer. A chave vive DENTRO das
  ações: a de sempre (CAUCAO_PRAZOS_ATIVA) e o dia do corte; sem as duas, nada é gravado.
   - A resposta: só o morador; um envio só, com todos os itens marcados; o motivo da contestação de 5 a 500 letras (a regra
     do E1248). A gravação é a função responder_descontos_caucao da 0373 (de uma vez, ou nada): ela confere o prazo (5 × 24
     horas da hora do aviso do parecer) e a lista, e separa os itens retirados entretanto (lote 26).
   - A retirada: só o dono, até a caução ficar devolvida nos prazos, item a item, sem desfazer (lote 25). A resposta que o
     item tinha fica guardada (leitura 19; ORDEM-DUET 1413). O último item retirado é a liberação integral com o terceiro
     motivo, com o aviso 16 aos dois (a hora só com prova de cada um, lotes 27 e 29); nos outros, o aviso 15 ao morador.
     Se a gravação da liberação falhar aqui, a rotina diária repara-a (I35).
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recusaObservador } from "@/lib/qa/observador";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { diaDoCorte, fecharSeJaDevolvido, valorDaCaucaoRecebida } from "@/lib/caucao/devolucao-nos-prazos";
import { emitirTermoDoEncerramentoComRegistro } from "@/lib/fiscal/emitir";
import { fimDoPrazoDeResposta, motivoValido, urlDoDono, URL_DO_MORADOR } from "@/lib/caucao/devolucao-maquina";
import { enviar } from "@/lib/caucao/devolucao-servidor";
import { AVISOS_DA_RESPOSTA_AO_MORADOR, avisarLiberacaoIntegral } from "@/lib/caucao/prazos-servidor";
import { parteIndiscutivel, prazosDaSaida } from "@/lib/caucao/prazos";
import { TIPOS_DO_DESCONTO } from "@/lib/caucao/parecer";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import { MSG_DESCONTOS_NAO_MUDAM, textoAvisoPropostaSemEfeito } from "@/lib/caucao/disputa";
import {
  MSG_JA_RESPONDIDO,
  MSG_JA_RETIRADO,
  MSG_LISTA_MUDADA,
  MSG_MOTIVO_DA_CONTESTACAO,
  MSG_RESPOSTAS_NAO_GRAVARAM,
  MSG_RESPOSTA_INDISPONIVEL,
  MSG_RETIRADA_INDISPONIVEL,
  MSG_RETIRADA_NAO_GRAVOU,
  MSG_SO_O_DONO_RETIRA,
  MSG_SO_O_MORADOR,
  TEXTO_DESCONTO_RETIRADO,
  TEXTO_RESPOSTAS_ENVIADAS,
  itensQueContam,
  msgRespostaForaDoPrazo,
  textoDescontoRetirado,
  textoRespostasComRetirados,
  textoRespostasDoMorador,
  textoTodosRetiradosNaResposta,
  type Resposta,
} from "@/lib/caucao/resposta";

type Res = { ok: true; texto: string } | { ok: false; error: string };
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Item = { id: string; valor: number; categoria: string; comodo: string; status: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const rotuloDoTipo = (categoria: string) => TIPOS_DO_DESCONTO.find((t) => t.valor === categoria)?.rotulo ?? categoria;
const soma = (itens: readonly { valor: number }[]) => Math.round(itens.reduce((s, i) => s + Number(i.valor), 0) * 100) / 100;

/** A sessão, o contrato e as partes. Null: a chave desligada, sem sessão ou sem contrato. */
async function contexto(contratoId: string): Promise<{ admin: Admin; uid: string; dono: string | null; morador: string | null } | null> {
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
  return { admin, uid: user.id, dono, morador: (c.tenant_id as string | null) ?? null };
}

async function itensDoContrato(admin: Admin, contratoId: string): Promise<Item[] | null> {
  const { data, error } = await admin.from("caucao_desconto_itens").select("id, valor, categoria, comodo, status").eq("contrato_id", contratoId);
  if (error) return null;
  return ((data ?? []) as Item[]).map((i) => ({ ...i, valor: Number(i.valor) }));
}

/** O MORADOR envia as respostas a todos os itens, de uma vez. */
export async function responderDescontosDaCaucao(input: { contratoId: string; respostas: Resposta[] }): Promise<Res> {
  const ctx = await contexto(input.contratoId);
  if (!ctx) return { ok: false, error: MSG_RESPOSTA_INDISPONIVEL };
  const { admin } = ctx;
  if (!ctx.morador || ctx.morador !== ctx.uid) return { ok: false, error: MSG_SO_O_MORADOR };
  const recusaQa = await recusaObservador(ctx.uid, { perfis: [ctx.dono, ctx.morador], semPerfil: ctx.dono ? 0 : 1 });
  if (recusaQa) return { ok: false, error: recusaQa };
  // O motivo de cada contestação, pela regra do E1248 (I9, I21): antes de tudo, e nada é gravado.
  const respostas = Array.isArray(input.respostas) ? input.respostas : [];
  const limpas: Resposta[] = [];
  for (const r of respostas) {
    if (!r || typeof r.id !== "string" || (r.resposta !== "aceito" && r.resposta !== "contestado")) return { ok: false, error: MSG_LISTA_MUDADA };
    if (r.resposta === "contestado") {
      const motivo = motivoValido(r.motivo);
      if (!motivo) return { ok: false, error: MSG_MOTIVO_DA_CONTESTACAO };
      limpas.push({ id: r.id, resposta: "contestado", motivo });
    } else limpas.push({ id: r.id, resposta: "aceito" });
  }
  const { data: prazo } = await admin.from("caucao_prazos").select("aviso_parecer_em, saida_em").eq("contrato_id", input.contratoId).maybeSingle();
  const p = prazo as { aviso_parecer_em: string | null; saida_em: string } | null;
  if (!p) return { ok: false, error: MSG_RESPOSTA_INDISPONIVEL };
  const antes = await itensDoContrato(admin, input.contratoId);
  if (!antes) return { ok: false, error: MSG_RESPOSTA_INDISPONIVEL };

  // A gravação: de uma vez, ou nada (a função da 0373), com a hora de chegada.
  const agora = new Date().toISOString();
  const { data, error } = await admin.rpc("responder_descontos_caucao", { p_contrato: input.contratoId, p_agora: agora, p_respostas: limpas });
  if (error || !data) return { ok: false, error: MSG_RESPOSTAS_NAO_GRAVARAM };
  const r = data as { ok: boolean; motivo?: string; aceitos?: number; contestados?: number; descartados?: string[] };
  if (!r.ok) {
    if (r.motivo === "fora_do_prazo" && p.aviso_parecer_em) return { ok: false, error: msgRespostaForaDoPrazo({ contestarAte: fimDoPrazoDeResposta(p.aviso_parecer_em) }) };
    if (r.motivo === "ja_respondido") return { ok: false, error: MSG_JA_RESPONDIDO };
    if (r.motivo === "lista_mudada") return { ok: false, error: MSG_LISTA_MUDADA };
    // I37: todos retirados enquanto respondia — nada se grava; vale a liberação integral.
    if (r.motivo === "todos_retirados") return { ok: true, texto: textoTodosRetiradosNaResposta({ caucao: (await valorDaCaucaoRecebida(admin, input.contratoId)) ?? 0 }) };
    return { ok: false, error: MSG_RESPOSTA_INDISPONIVEL };
  }

  // O envio entrou: o aviso 5 e o lembrete do morador saem de tudo; o aviso 7 ao dono conta só os itens que restam (I24).
  await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DA_RESPOSTA_AO_MORADOR], refId: input.contratoId, usuarioId: ctx.uid });
  // E1261 PR 4 (lote 36, 2; lote 38, C, caminho i): tudo aceito e os descontos a cobrir a caução — o devido é zero: a caução
  // fecha agora, sem pendência, com o termo sem devolução. Se falhar, a rotina diária repara.
  if (await fecharSeJaDevolvido(admin, input.contratoId, new Date(agora))) await emitirTermoDoEncerramentoComRegistro(input.contratoId).catch(() => null);
  const descartados = new Set(r.descartados ?? []);
  try {
    const depois = (await itensDoContrato(admin, input.contratoId)) ?? [];
    const contam = itensQueContam(depois);
    const caucao = (await valorDaCaucaoRecebida(admin, input.contratoId)) ?? 0;
    await enviar(admin, {
      evento: "caucao_respostas_do_morador",
      userId: ctx.dono,
      papel: "dono",
      contratoId: input.contratoId,
      url: urlDoDono(input.contratoId),
      texto: textoRespostasDoMorador({ aceitos: r.aceitos ?? 0, contestados: r.contestados ?? 0, contestado: soma(contam.filter((i) => i.status === "contestado")), indiscutivel: parteIndiscutivel(caucao, contam) }),
      cta: "Ver as respostas",
    });
  } catch (e) {
    console.error("[caucao-resposta] o aviso das respostas não saiu:", e instanceof Error ? e.message : e);
  }
  if (!descartados.size) return { ok: true, texto: TEXTO_RESPOSTAS_ENVIADAS };
  const retirados = antes.filter((i) => descartados.has(i.id)).map((i) => ({ valor: i.valor, tipo: rotuloDoTipo(i.categoria), comodo: i.comodo }));
  return { ok: true, texto: textoRespostasComRetirados({ retirados }) };
}

/** Lote 35, ponto B: a proposta que a guarda deixou sem efeito, aos dois, com o piso novo. */
async function avisarPropostaSemEfeito(admin: Admin, ctx: { dono: string | null; morador: string | null }, contratoId: string, proposta: { id: string; valor: number }, restam: readonly Item[]) {
  const { data } = await admin.from("caucao_propostas_acordo").select("status").eq("id", proposta.id).maybeSingle();
  if ((data as { status?: string } | null)?.status !== "sem_efeito") return;
  const caucao = await valorDaCaucaoRecebida(admin, contratoId);
  if (caucao == null) return;
  const texto = textoAvisoPropostaSemEfeito({ valor: Number(proposta.valor), piso: parteIndiscutivel(caucao, restam) });
  for (const [papel, userId, url] of [["dono", ctx.dono, urlDoDono(contratoId)], ["morador", ctx.morador, URL_DO_MORADOR]] as const) {
    try {
      await enviar(admin, { evento: "caucao_proposta_sem_efeito", userId, papel, contratoId, url, texto, cta: "Ver a caução" });
    } catch (e) {
      console.error("[caucao-retirada] o aviso da proposta sem efeito não saiu:", papel, e instanceof Error ? e.message : e);
    }
  }
}

/** O DONO retira um desconto, até a caução ficar devolvida nos prazos. Não se desfaz. */
export async function retirarDescontoDaCaucao(input: { contratoId: string; itemId: string }): Promise<Res> {
  const ctx = await contexto(input.contratoId);
  if (!ctx) return { ok: false, error: MSG_RETIRADA_INDISPONIVEL };
  const { admin } = ctx;
  if (!ctx.dono || ctx.dono !== ctx.uid) return { ok: false, error: MSG_SO_O_DONO_RETIRA };
  const recusaQa = await recusaObservador(ctx.uid, { perfis: [ctx.dono, ctx.morador], semPerfil: ctx.morador ? 0 : 1 });
  if (recusaQa) return { ok: false, error: recusaQa };
  const { data: prazo } = await admin.from("caucao_prazos").select("saida_em, parecer_em, devolvida_em, disputa_fim_em").eq("contrato_id", input.contratoId).maybeSingle();
  const p = prazo as { saida_em: string; parecer_em: string | null; devolvida_em: string | null; disputa_fim_em?: string | null } | null;
  if (!p || !p.parecer_em || p.devolvida_em) return { ok: false, error: MSG_RETIRADA_INDISPONIVEL };
  // E1261 PR 3 (F27; lote 28, ponto 6): depois do acordo ou do resultado, os descontos não mudam mais.
  if (p.disputa_fim_em) return { ok: false, error: MSG_DESCONTOS_NAO_MUDAM };

  // Lote 35, ponto B: a proposta aberta antes da retirada. Se a guarda do banco a deixar sem efeito (o piso subiu acima
  // dela), os dois são avisados.
  const { data: abertaAntes } = await admin.from("caucao_propostas_acordo").select("id, valor").eq("contrato_id", input.contratoId).eq("status", "aberta").maybeSingle();
  const proposta = abertaAntes as { id: string; valor: number } | null;

  // O item passa a "retirado", com a hora e a resposta que tinha. A condição pelo estado lido: se o morador respondeu entre
  // a leitura e a escrita, lê-se outra vez, e a resposta guardada é a que estava lá na hora.
  const agora = new Date();
  const agoraISO = agora.toISOString();
  let retirado: Item | null = null;
  for (let tentativa = 0; tentativa < 3 && !retirado; tentativa++) {
    const { data: lido, error } = await admin.from("caucao_desconto_itens").select("id, valor, categoria, comodo, status").eq("id", input.itemId).eq("contrato_id", input.contratoId).maybeSingle();
    if (error) return { ok: false, error: MSG_RETIRADA_NAO_GRAVOU };
    const i = lido as Item | null;
    if (!i) return { ok: false, error: MSG_RETIRADA_INDISPONIVEL };
    if (i.status === "retirado") return { ok: false, error: MSG_JA_RETIRADO };
    const { data: mudou, error: e2 } = await admin
      .from("caucao_desconto_itens")
      .update({ status: "retirado", retirado_em: agoraISO, status_antes_retirada: i.status })
      .eq("id", i.id)
      .eq("contrato_id", input.contratoId)
      .eq("status", i.status)
      .select("id");
    // A guarda do banco (0374): o acordo ou o resultado entrou entre a leitura e a escrita.
    if (e2) return { ok: false, error: (e2 as { hint?: string }).hint === "disputa_encerrada" ? MSG_DESCONTOS_NAO_MUDAM : MSG_RETIRADA_NAO_GRAVOU };
    if (mudou?.length) retirado = { ...i, valor: Number(i.valor) };
  }
  if (!retirado) return { ok: false, error: MSG_RETIRADA_NAO_GRAVOU };

  try {
    const restam = itensQueContam((await itensDoContrato(admin, input.contratoId)) ?? []);
    if (!restam.length) {
      // O último (I25): a liberação integral com o terceiro motivo; o aviso 16 aos dois; o aviso 5 e o lembrete do morador
      // saem de tudo (I34). Se esta escrita falhar, a rotina diária repara-a (I35).
      await admin.from("caucao_prazos").update({ liberacao_integral_em: agoraISO, liberacao_motivo: "descontos_retirados", atualizado_em: agoraISO }).eq("contrato_id", input.contratoId).is("liberacao_integral_em", null);
      await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DA_RESPOSTA_AO_MORADOR], refId: input.contratoId });
      const { parecerAte, devolucaoAte } = prazosDaSaida(p.saida_em);
      await avisarLiberacaoIntegral(admin, { contratoId: input.contratoId, motivo: "descontos_retirados", parecerAte, devolverAte: devolucaoAte, agora });
    } else {
      // Os outros (I10): o aviso 15 ao morador, com o que resta.
      await enviar(admin, {
        evento: "caucao_desconto_retirado",
        userId: ctx.morador,
        papel: "morador",
        contratoId: input.contratoId,
        url: URL_DO_MORADOR,
        texto: textoDescontoRetirado({ valor: retirado.valor, tipo: rotuloDoTipo(retirado.categoria), comodo: retirado.comodo, pleiteado: soma(restam) }),
        cta: "Ver os descontos",
      });
      // Lote 35, ponto B: a disputa continua (há um contestado a ficar) e a proposta aberta ficou abaixo do piso novo.
      if (proposta && restam.some((i) => i.status === "contestado")) await avisarPropostaSemEfeito(admin, ctx, input.contratoId, proposta, restam);
    }
  } catch (e) {
    console.error("[caucao-retirada] o aviso da retirada não saiu:", e instanceof Error ? e.message : e);
  }
  return { ok: true, texto: TEXTO_DESCONTO_RETIRADO };
}
