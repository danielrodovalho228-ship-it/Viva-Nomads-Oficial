import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notify } from "@/lib/notifications";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { ASSUNTOS } from "@/lib/notifications/assuntos";
import { EVENTO_DA_ROTINA, avisoDaRotina } from "@/lib/notifications/avisos-rotinas-contrato";
import { URL_DO_MORADOR, urlDoDono } from "./devolucao-maquina";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { contratoDoRegimeAntigo, contratoTemCaucao, diasDeSuspensao, estadoDosPrazos, pendenciaPeloAcerto, saidaDoContrato, type ItemDesconto } from "./prazos";
import { caucaoRecebida, diaDoCorte, gravarDevolucaoNosPrazos } from "./devolucao-nos-prazos";

/*
  E637 — roda os prazos da caução (1×/dia). ATRÁS DA CHAVE CAUCAO_PRAZOS_ATIVA (desligada): sem ela, não faz nada.
    • contrato encerrado (todos os blocos acabaram) ganha a linha de prazos, com o dia do check-out;
    • passou do dia 7 sem parecer → "liberação integral" (silêncio) e AVISA os dois (uma vez);
    • passou do dia 30 sem devolução → pendência (painel do dono + bloqueio de anúncio novo) e AVISA o dono (uma vez).
  A Viva nunca decide a disputa: aqui só se contam prazos.
  E1248 PR 2 (ESPEC-E1248 v13, 3.3 a 3.5): sem o dia do corte escrito, nenhum contrato (P10); só entram os que saíram
  DEPOIS dele (T5), com caução recebida (P6); a saída é o encerramento, quando foi antes do fim do último bloco (P7). A
  pendência segue o acerto mais recente (à espera do morador ou com a disputa aberta, não nasce) e o dia 30 é empurrado
  pelas disputas decididas; o acerto confirmado com a linha sem devolução é reparado aqui, sem pendência (P11).
*/
export interface ResumoCaucao {
  ativa: boolean;
  contratos: number;
  liberacoes: number;
  pendencias: number;
  /** E1248 (P11): linhas que a rotina reparou com a hora da confirmação do acerto. */
  reparadas: number;
}

const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/**
 * E1247 passo 2, PR 3 (ESPEC-E1247-PASSO-2, 6; ORDEM-DUET 1372): o aviso do ATRASO da devolução ao dono — o evento próprio,
 * o contrato como referência, crítico, e o endereço do formulário do registo (o mesmo do E1248). Uma função só: a rotina
 * avisa quando grava a pendência, e a decisão "não vale" da Central fá-lo renascer com a pendência em vigor (decisão 3).
 */
export async function avisarAtrasoDaDevolucao(admin: SupabaseClient, contratoId: string): Promise<void> {
  const { data: ctr } = await admin.from("contratos").select("properties(owner_id, title)").eq("id", contratoId).maybeSingle();
  const im = (ctr?.properties as unknown as { owner_id?: string; title?: string } | null) ?? {};
  if (!im.owner_id) return;
  const { data: pd } = await admin.from("profiles").select("email, full_name").eq("id", im.owner_id).maybeSingle();
  const donoP = pd as { email?: string | null; full_name?: string | null } | null;
  if (!donoP?.email) return;
  const imovel = im.title ?? "o imóvel";
  const av = avisoDaRotina("caucaoDevolucaoAtraso", "proprietario");
  await notify({
    event: EVENTO_DA_ROTINA.caucaoDevolucaoAtraso, email: donoP.email, name: donoP.full_name ?? undefined, userId: im.owner_id, refId: contratoId, papelAviso: "dono", pushUrl: urlDoDono(contratoId),
    subject: ASSUNTOS.caucaoDevolucaoAtraso, ctaLabel: av.botao, tituloAviso: av.titulo, prioridadeAviso: av.prioridade, textoAviso: `Contrato ${numeroPublicoContrato(contratoId)}`,
    body: (n) => `Olá${n ? " " + n : ""}, a devolução da caução de ${imovel} passou de 30 dias. Enquanto não for regularizada, você não consegue publicar anúncios novos.`,
  });
}

/** E1247 PR 3 (decisão 3 da ORDEM-1372): o "não vale" da Central, com a pendência em vigor, faz renascer o aviso do atraso. */
export async function reavisarAtrasoSePendente(admin: SupabaseClient, contratoId: string): Promise<void> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return;
  try {
    const { data, error } = await admin.from("caucao_prazos").select("contrato_id").eq("contrato_id", contratoId).not("pendencia_em", "is", null).is("devolvida_em", null).maybeSingle();
    if (!error && data) await avisarAtrasoDaDevolucao(admin, contratoId);
  } catch (e) {
    console.error("[caucao-prazos] o aviso do atraso não renasceu:", e instanceof Error ? e.message : e);
  }
}

export interface OpcoesDaRotina {
  /**
   * ORDEM-1379/1380: a marca da conferência de ENTRADA (conferencias.aviso_foto_em) de cada contrato. A coluna nasce no
   * E1261; até lá, nenhuma (todo contrato é do regime antigo). As travas dão o regime dos itens por aqui (caso K1).
   */
  marcaDoAvisoDaFoto?: (contratoId: string) => string | null | undefined;
}

export async function rodarCaucaoPrazos(admin: SupabaseClient, agora: Date = new Date(), opcoes: OpcoesDaRotina = {}): Promise<ResumoCaucao> {
  if (!CAUCAO_PRAZOS_ATIVA) return { ativa: false, contratos: 0, liberacoes: 0, pendencias: 0, reparadas: 0 };
  const hoje = dia(agora);
  const resumo: ResumoCaucao = { ativa: true, contratos: 0, liberacoes: 0, pendencias: 0, reparadas: 0 };
  // E1248 (P10): com a chave ligada e sem o dia do corte, a rotina não trata contrato nenhum.
  const corte = diaDoCorte();
  if (!corte) return resumo;

  // Contratos cujos blocos já acabaram (todos terminaram antes de hoje) e ainda não têm linha de prazos.
  const { data: contratos } = await admin
    .from("contratos")
    .select("id, tenant_id, property_id, garantia, properties(owner_id, title), contrato_blocos(fim), encerrado_em")
    .in("status", ["concluido", "encerrado_sem_renovacao", "encerrado_em_acerto"]);
  for (const c of (contratos ?? []) as unknown as { id: string; tenant_id: string; garantia?: string | null; encerrado_em?: string | null; properties: { owner_id?: string; title?: string } | null; contrato_blocos: { fim: string }[] | null }[]) {
    // E642: contrato com seguro-fiança não tem caução — nada de prazo de devolução, aviso nem bloqueio.
    if (!contratoTemCaucao(c.garantia)) continue;
    // E1248 (P7): a saída é o encerramento, quando foi antes do fim do último bloco.
    const saida = saidaDoContrato((c.contrato_blocos ?? []).map((b) => b.fim), c.encerrado_em);
    if (!saida || saida >= hoje) continue;
    // E1248 (T5): "depois do dia", à letra — o que saiu no próprio dia do corte, ou antes, fica fora.
    if (saida <= corte) continue;
    // E1248 (P6): sem caução recebida, o dono não teria como sair da pendência; leitura falhou → fica para amanhã.
    if ((await caucaoRecebida(admin, c.id)) !== true) continue;
    await admin.from("caucao_prazos").upsert({ contrato_id: c.id, saida_em: saida }, { onConflict: "contrato_id", ignoreDuplicates: true });
  }

  const { data: linhas } = await admin
    .from("caucao_prazos")
    .select("contrato_id, saida_em, parecer_em, liberacao_integral_em, avisou_liberacao_em, devolvida_em, pendencia_em")
    .is("devolvida_em", null);
  for (const l of (linhas ?? []) as { contrato_id: string; saida_em: string; parecer_em: string | null; liberacao_integral_em: string | null; avisou_liberacao_em: string | null; devolvida_em: string | null; pendencia_em: string | null }[]) {
    // E1248 (T5): a linha de um contrato que saiu antes do corte não ganha aviso nem pendência.
    if (l.saida_em <= corte) continue;
    resumo.contratos++;
    // E1248 (3.5): o acerto mais recente decide a pendência; as disputas decididas suspendem o prazo do dono.
    const { data: acertos, error: erroAcertos } = await admin
      .from("caucao_acertos")
      .select("status, created_at, confirmado_em, contestado_em, central_decisao, central_decidido_em")
      .eq("contrato_id", l.contrato_id);
    const lista = ((acertos ?? []) as { status: string; created_at: string; confirmado_em: string | null; contestado_em: string | null; central_decisao: string | null; central_decidido_em: string | null }[])
      .slice()
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const pelo = erroAcertos ? "nao_nasce" : pendenciaPeloAcerto(lista[0] ?? null);
    if (pelo === "reparar") {
      // P11: o dono devolveu e o acerto está confirmado, mas a linha ficou sem devolução (a escrita falhou, ou a chave
      // ligou depois): a mesma função da escrita, com a hora da confirmação; sem liberação, aviso nem pendência.
      if ((await gravarDevolucaoNosPrazos(admin, { contratoId: l.contrato_id, devolvidaEm: lista[0].confirmado_em ?? lista[0].created_at })) === "gravada") resumo.reparadas++;
      continue;
    }
    const suspensaoDias = diasDeSuspensao(lista.map((a) => ({ contestadoEm: a.contestado_em, decididoEm: a.central_decidido_em })));
    const { data: itens } = await admin.from("caucao_desconto_itens").select("id, valor, categoria, comodo, foto_entrada_path, foto_saida_path, comprovante_path, status").eq("contrato_id", l.contrato_id);
    const descontos: ItemDesconto[] = ((itens ?? []) as { id: string; valor: number; categoria: string; comodo: string; foto_entrada_path: string | null; foto_saida_path: string | null; comprovante_path: string | null; status: ItemDesconto["status"] }[]).map((i) => ({
      id: i.id, valor: Number(i.valor), categoria: i.categoria, comodo: i.comodo, fotoEntrada: i.foto_entrada_path, fotoSaida: i.foto_saida_path, comprovante: i.comprovante_path, status: i.status,
    }));
    const estado = estadoDosPrazos({ saida: l.saida_em, parecerEm: l.parecer_em ? l.parecer_em.slice(0, 10) : null, descontos, devolvidaEm: null, hoje, suspensaoDias,
      // ORDEM-1379/1380: a marca da conferência de ENTRADA (conferencias.aviso_foto_em) ainda não existe (nasce no E1261):
      // todo contrato de hoje é do regime antigo. O E1261 passa aqui a marca lida da conferência de entrada do contrato.
      regimeAntigo: contratoDoRegimeAntigo(opcoes.marcaDoAvisoDaFoto?.(l.contrato_id)),
    });
    const { data: ctr } = await admin.from("contratos").select("tenant_id, properties(owner_id, title)").eq("id", l.contrato_id).maybeSingle();
    const dono = (ctr?.properties as unknown as { owner_id?: string; title?: string } | null) ?? {};
    const imovel = dono.title ?? "o imóvel";
    const [{ data: pd }, { data: pm }] = await Promise.all([
      dono.owner_id ? admin.from("profiles").select("email, full_name").eq("id", dono.owner_id).maybeSingle() : Promise.resolve({ data: null }),
      ctr?.tenant_id ? admin.from("profiles").select("email, full_name").eq("id", ctr.tenant_id as string).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const donoP = pd as { email?: string | null; full_name?: string | null } | null;
    const moradorP = pm as { email?: string | null; full_name?: string | null } | null;

    if (estado.chave === "liberacao_integral" && !l.liberacao_integral_em) {
      await admin.from("caucao_prazos").update({ liberacao_integral_em: agora.toISOString(), liberacao_motivo: estado.motivo, atualizado_em: agora.toISOString() }).eq("contrato_id", l.contrato_id);
      resumo.liberacoes++;
    }
    if (estado.avisarOsDois && !l.avisou_liberacao_em) {
      const texto = (n?: string) => `Olá${n ? " " + n : ""}, o prazo de 7 dias para o parecer sobre a caução de ${imovel} terminou sem desconto. A liberação integral foi registrada: a devolução é devida agora. O teto externo é ${estado.tetoExterno.split("-").reverse().join("/")} (30 dias do check-out).`;
      // E1247 (ORDEM-DUET 1233): o aviso do site com o título, a prioridade e o número da tabela das rotinas. E1247 passo 2,
      // PR 3: o evento próprio, o contrato como referência e os endereços do E1248 (ORDEM-DUET 1372, decisão 1).
      const avDono = avisoDaRotina("caucaoLiberacaoIntegral", "proprietario");
      const avMorador = avisoDaRotina("caucaoLiberacaoIntegral", "inquilino");
      if (donoP?.email) await notify({ event: EVENTO_DA_ROTINA.caucaoLiberacaoIntegral, email: donoP.email, name: donoP.full_name ?? undefined, userId: dono.owner_id, refId: l.contrato_id, papelAviso: "dono", pushUrl: urlDoDono(l.contrato_id), subject: ASSUNTOS.caucaoLiberacaoIntegral, body: texto, ctaLabel: "Ver o contrato", tituloAviso: avDono.titulo, prioridadeAviso: avDono.prioridade, textoAviso: `Contrato ${numeroPublicoContrato(l.contrato_id)}` });
      if (moradorP?.email) await notify({ event: EVENTO_DA_ROTINA.caucaoLiberacaoIntegral, email: moradorP.email, name: moradorP.full_name ?? undefined, userId: ctr?.tenant_id as string, refId: l.contrato_id, papelAviso: "morador", pushUrl: URL_DO_MORADOR, subject: ASSUNTOS.caucaoLiberacaoIntegral, body: texto, ctaLabel: "Ver o contrato", tituloAviso: avMorador.titulo, prioridadeAviso: avMorador.prioridade, textoAviso: `Contrato ${numeroPublicoContrato(l.contrato_id)}` });
      await admin.from("caucao_prazos").update({ avisou_liberacao_em: agora.toISOString() }).eq("contrato_id", l.contrato_id);
    }
    if (estado.pendenciaDevolucao && !l.pendencia_em && pelo === "pode_nascer") {
      await admin.from("caucao_prazos").update({ pendencia_em: agora.toISOString(), atualizado_em: agora.toISOString() }).eq("contrato_id", l.contrato_id);
      resumo.pendencias++;
      // E1247: o prazo venceu — crítico, e o botão leva ao formulário do registo (E1247 passo 2, PR 3); no e-mail, o mesmo
      // rótulo da faixa (ORDEM-DUET 1385, ponto 2).
      await avisarAtrasoDaDevolucao(admin, l.contrato_id);
    }
  }
  return resumo;
}
