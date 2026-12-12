"use server";
/*
  Proposta e contrato, fatia 2 (tela 13): "Lembrar <nome>" — quem já assinou lembra a outra parte que falta a assinatura
  dela. Sem canal novo: o lembrete é uma mensagem pronta na MESMA conversa das Mensagens (sendMessage, com a mesma
  notificação de mensagem nova). No máximo um por dia, contado pelas mensagens de lembrete desta pessoa na conversa.
*/
import { sendMessage } from "@/lib/data/actions";
import { getContratoParaAssinar } from "@/lib/data/contrato-assinar-actions";
import { lerTelasDoContrato } from "@/lib/data/contrato-telas-servidor";
import { MSG_LEMBRETE_JA_ENVIADO, MSG_LEMBRETE_NAO_CABE, lembreteCabe, podeLembrar, textoDoLembrete } from "@/lib/contrato/telas-contrato";
import { createClient } from "@/lib/supabase/server";

export type ResultadoLembrete = { ok: true } | { ok: false; error: string };

export async function lembrarAssinatura(contratoId: string): Promise<ResultadoLembrete> {
  const c = await getContratoParaAssinar(contratoId).catch(() => null);
  if (!c) return { ok: false, error: "Contrato não encontrado." };
  if (!lembreteCabe({ papel: c.papel, assinadoProprietarioEm: c.assinadoProprietarioEm, assinadoInquilinoEm: c.assinadoInquilinoEm, fechada: c.assinaturaFechada, status: c.status })) {
    return { ok: false, error: MSG_LEMBRETE_NAO_CABE };
  }
  let t;
  try {
    t = await lerTelasDoContrato(contratoId);
  } catch {
    return { ok: false, error: "Não foi possível enviar o lembrete agora. Tente de novo em instantes." };
  }
  if (!t) return { ok: false, error: "Contrato não encontrado." };
  if (!podeLembrar(t.ultimoLembreteEm, Date.now())) return { ok: false, error: MSG_LEMBRETE_JA_ENVIADO };
  // A outra parte e o imóvel: o id da conversa é recalculado no servidor por sendMessage (as duas pessoas + imóvel).
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Serviço indisponível." };
  const { data: linha, error } = await supabase.from("contratos").select("tenant_id, property_id, properties(owner_id)").eq("id", contratoId).maybeSingle();
  if (error || !linha) return { ok: false, error: "Não foi possível enviar o lembrete agora. Tente de novo em instantes." };
  const ownerId = String((linha.properties as { owner_id?: string } | null)?.owner_id ?? "");
  const outro = t.papel === "proprietario" ? String(linha.tenant_id) : ownerId;
  const nomeOutro = t.papel === "proprietario" ? t.nomes.inquilino : t.nomes.proprietario;
  const r = await sendMessage({ receiverId: outro, propertyId: (linha.property_id as string | null) ?? undefined, body: textoDoLembrete(nomeOutro.split(/\s+/)[0] ?? nomeOutro) });
  return r.ok ? { ok: true } : { ok: false, error: r.error ?? "Não foi possível enviar o lembrete agora." };
}
