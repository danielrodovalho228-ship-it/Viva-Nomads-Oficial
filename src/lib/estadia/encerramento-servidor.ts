import "server-only";

/*
  E1275 (ORDENS-DUET 1545 c e 1629) — a função ÚNICA de encerramento de um contrato. As duas portas chamam-na: a
  conclusão do pedido de encerramento pela Central (atualizarPedidoEncerramento) e a jornada de teste do /admin (Nova
  jornada / Encerrar jornadas). Nenhuma porta copia as consequências.
  O que faz, só se o contrato ainda estiver ativo (a troca de estado vale UMA vez; sem ela, nada mais acontece):
    - estado "encerrado_em_acerto" e a hora do encerramento (os prazos da caução contam daí — saidaDoContrato);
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
import { rotuloMotivo } from "@/lib/estadia/encerramento";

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
 * Encerra o contrato. Devolve true se o encerrou agora; false se já não estava ativo (ou a escrita falhou) — e então
 * nenhuma consequência corre.
 */
export async function encerrarContrato(
  admin: SupabaseClient,
  e: { contratoId: string; adminId: string; pedido?: PedidoEncerramento | null },
): Promise<boolean> {
  const agora = new Date().toISOString();
  const { data: trocou, error } = await admin
    .from("contratos")
    .update({ status: "encerrado_em_acerto", encerrado_em: agora })
    .eq("id", e.contratoId)
    .eq("status", "ativo")
    .select("id");
  if (error || !trocou?.length) return false;
  await admin
    .from("contrato_eventos")
    .insert({ contrato_id: e.contratoId, autor_id: e.adminId, tipo: "contrato_encerrado", dados: e.pedido ? { pedido: e.pedido.id } : { origem: "jornada_teste" } })
    .then(undefined, () => {});
  await registrarEncerramento(admin, e.contratoId, e.pedido ?? null, e.adminId);
  await aoEventoDaEstadia(admin, e.contratoId, { tipo: "contrato_encerrado" });
  await cancelarProgramadas(admin, e.contratoId, "contrato_encerrado");
  return true;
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
