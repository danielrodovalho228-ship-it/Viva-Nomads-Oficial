import "server-only";

/*
  E1275 (ORDENS-DUET 1545 c e 1629) — a função ÚNICA de encerramento de um contrato. As duas portas chamam-na: a
  conclusão do pedido de encerramento pela Central (atualizarPedidoEncerramento) e a jornada de teste do /admin (Nova
  jornada / Encerrar jornadas). Nenhuma porta copia as consequências.
  O que faz, só se o contrato ainda estiver ativo (a troca de estado vale UMA vez; sem ela, nada mais acontece):
    - estado "encerrado_em_acerto" e a hora do encerramento (os prazos da caução contam daí — saidaDoContrato), pela
      função do banco encerrar_contrato (0380, E1260), que conclui o pedido na mesma transação;
    - o evento contrato_encerrado;
    - o ENC no registo único: ligado ao pedido, com o motivo; sem pedido (a jornada de teste), ligado ao contrato, com a
      linha "Encerrado pela equipe (jornada de teste)" — nada de requerente falso;
    - a conferência de saída aberta fecha (encerramento_concluido);
    - a limpeza/lavanderia automática ainda não aceita é cancelada (Prompt 38) e as mensagens programadas que não saíram
      também (Prompt 55-E2).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrarDocumento } from "@/lib/fiscal/registro";
import { fecharConferencia } from "@/lib/fiscal/conferencia-fechamento";
import { aoEventoDaEstadia } from "@/lib/automacao/servidor";
import { cancelarProgramadas } from "@/lib/respostas/servidor";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { rotuloMotivo, textoCanceladoPelaEquipe } from "@/lib/estadia/encerramento";
import { notify } from "@/lib/notifications";
import { ASSUNTO_CONTRATO_CANCELADO } from "@/lib/contrato/contrato-morto";
import { cancelarTaxaDeCancelado } from "@/lib/contrato/contrato-morto-servidor";

export interface PedidoEncerramento {
  id: string;
  contrato_id: string;
  papel: string;
  motivo: string;
  texto: string | null;
  criado_em: string;
}

/** A linha do ENC quando o encerramento vem da jornada de teste (sem pedido). */
export const LINHA_ENC_JORNADA_TESTE = "Encerrado pela equipe (jornada de teste)";

/**
 * O resultado da função do banco encerrar_contrato (0380, E1260): 'encerrado' (o contrato encerrou agora e, com pedido,
 * o pedido concluiu na mesma transação), 'sem_efeito' (o contrato já não estava ativo; com pedido, o pedido ficou sem
 * efeito), 'ja_resolvido' (o pedido já não estava aberto nem em condução), 'nao_encontrado', 'nao_assinado' (E1289, 0381:
 * falta uma das duas assinaturas — nada mudou; o chamador cancela pela equipe), ou 'erro' (a função falhou: nada mudou).
 */
export type ResultadoEncerramento = "encerrado" | "sem_efeito" | "ja_resolvido" | "nao_encontrado" | "nao_assinado" | "erro";

/**
 * Encerra o contrato pela função do banco (a troca de estado vive lá, numa transação só, com o pedido — E1260). As
 * consequências correm SÓ quando devolve 'encerrado'.
 */
export async function encerrarContrato(
  admin: SupabaseClient,
  e: { contratoId: string; adminId: string; pedido?: PedidoEncerramento | null },
): Promise<ResultadoEncerramento> {
  const { data, error } = await admin.rpc("encerrar_contrato", { p_contrato: e.contratoId, p_pedido: e.pedido?.id ?? null });
  if (error) return "erro";
  const r = String(data) as ResultadoEncerramento;
  if (r !== "encerrado") return ["sem_efeito", "ja_resolvido", "nao_encontrado", "nao_assinado"].includes(r) ? r : "erro";
  await admin
    .from("contrato_eventos")
    .insert({ contrato_id: e.contratoId, autor_id: e.adminId, tipo: "contrato_encerrado", dados: e.pedido ? { pedido: e.pedido.id } : { origem: "jornada_teste" } })
    .then(undefined, () => {});
  await registrarEncerramento(admin, e.contratoId, e.pedido ?? null, e.adminId);
  await aoEventoDaEstadia(admin, e.contratoId, { tipo: "contrato_encerrado" });
  await cancelarProgramadas(admin, e.contratoId, "contrato_encerrado");
  return "encerrado";
}

/** O resultado da função do banco cancelar_contrato_pela_equipe (0381, E1289), ou 'erro' (a função falhou: nada mudou). */
export type ResultadoCancelamento = "cancelado" | "com_dinheiro" | "assinado" | "nao_ativo" | "ja_resolvido" | "nao_encontrado" | "erro";

/**
 * E1289: cancela pela equipe o contrato que ainda não foi assinado pelas duas partes (a Central, com o pedido; a jornada
 * de teste, sem). A troca de estado, o pedido (D-A) e o evento vivem na função do banco, numa transação só. Só com
 * 'cancelado': as mensagens programadas que não saíram são canceladas e, se `avisar` (o contrato real; nunca o de teste
 * nem a jornada), cada parte recebe o AVISO-EQUIPE uma vez. Nunca há ENC nem contrato_encerrado.
 */
export async function cancelarContratoPelaEquipe(
  admin: SupabaseClient,
  e: { contratoId: string; adminId: string; pedido?: { id: string } | null; avisar: boolean },
): Promise<ResultadoCancelamento> {
  const { data, error } = await admin.rpc("cancelar_contrato_pela_equipe", { p_contrato: e.contratoId, p_pedido: e.pedido?.id ?? null, p_autor: e.adminId });
  if (error) return "erro";
  const r = String(data) as ResultadoCancelamento;
  if (r !== "cancelado") return ["com_dinheiro", "assinado", "nao_ativo", "ja_resolvido", "nao_encontrado"].includes(r) ? r : "erro";
  // E1289 (acréscimo T, 0382): a taxa do contrato cancelado sem as duas assinaturas não se cobra — a cobrança em aberto
  // cancela-se. Uma falha não desfaz o cancelamento: o contrato fica na linha "taxas a cancelar" da Central.
  await cancelarTaxaDeCancelado(admin, { contratoId: e.contratoId, autorId: e.adminId, origem: "equipe" });
  // O motivo fica "contrato_encerrado": o check da 0230 (motivo_cancelamento) não aceita "contrato_cancelado" (Dúvida no PR).
  await cancelarProgramadas(admin, e.contratoId, "contrato_encerrado");
  if (e.avisar) await avisarCanceladoPelaEquipe(admin, e.contratoId);
  return "cancelado";
}

/** O AVISO-EQUIPE às duas partes, uma vez cada (como o aviso do contrato morto, E1283). Uma falha não desfaz nada. */
async function avisarCanceladoPelaEquipe(admin: SupabaseClient, contratoId: string): Promise<void> {
  try {
    const { data: c } = await admin.from("contratos").select("tenant_id, properties(title, owner_id)").eq("id", contratoId).maybeSingle();
    const prop = (c?.properties as unknown as { title: string | null; owner_id: string | null } | null) ?? null;
    const texto = textoCanceladoPelaEquipe(prop?.title || "o imóvel");
    for (const [userId, papelAviso] of [
      [prop?.owner_id ?? null, "dono"],
      [(c?.tenant_id as string | null | undefined) ?? null, "morador"],
    ] as const) {
      if (!userId) continue;
      const { data: perfil } = await admin.from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
      const p = perfil as { email?: string | null; full_name?: string | null } | null;
      try {
        await notify({
          event: "contrato_cancelado",
          email: p?.email ?? undefined,
          name: p?.full_name ?? undefined,
          userId,
          papelAviso,
          refId: contratoId,
          pushUrl: `/dashboard/contratos/${contratoId}`,
          subject: ASSUNTO_CONTRATO_CANCELADO,
          textoAviso: texto,
          body: (n?: string) => `Olá${n ? " " + n : ""}. ${texto}`,
        });
      } catch (err) {
        console.error("[E1289] o aviso do cancelamento falhou:", contratoId, papelAviso, err instanceof Error ? err.message : err);
      }
    }
  } catch (err) {
    console.error("[E1289] aviso do cancelamento:", err instanceof Error ? err.message : err);
  }
}

/**
 * Prompt 56: o encerramento concluído vira o ENC no registro único, e a conferência de saída aberta fecha junto,
 * registrando quem não respondeu (sem janela automática nova na saída).
 */
async function registrarEncerramento(admin: SupabaseClient, contratoId: string, pedido: PedidoEncerramento | null, adminId: string): Promise<void> {
  try {
    const { data: c } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", contratoId).maybeSingle();
    const ownerId = (c?.properties as unknown as { owner_id: string } | null)?.owner_id;
    const concluidoEm = new Date().toISOString();
    await registrarDocumento(admin, {
      prefixo: "ENC",
      tipo: "encerramento",
      ref: pedido ? { tabela: "contrato_encerramento_pedidos", id: pedido.id } : { tabela: "contratos", id: contratoId },
      partes: [ownerId, c?.tenant_id as string | undefined],
      emitidoPor: adminId,
      conteudo: ({ numero }) =>
        [
          `Encerramento ${numero} · contrato ${numeroPublicoContrato(contratoId)}`,
          ...(pedido
            ? [
                `Pedido por: ${pedido.papel === "proprietario" ? "proprietário" : "morador"} em ${pedido.criado_em}`,
                `Motivo: ${rotuloMotivo(pedido.motivo)}${pedido.texto ? ` · ${pedido.texto}` : ""}`,
              ]
            : [LINHA_ENC_JORNADA_TESTE]),
          `Concluído pela equipe em ${concluidoEm}; contrato em acerto de saída.`,
        ].join("\n"),
    });
    const { data: saida } = await admin.from("conferencias").select("id").eq("contrato_id", contratoId).eq("tipo", "saida").is("fechada_em", null).maybeSingle();
    if (saida) await fecharConferencia(admin, saida.id as string, "encerramento_concluido");
  } catch (err) {
    console.error("[encerramento] registro:", err instanceof Error ? err.message : err);
  }
}
