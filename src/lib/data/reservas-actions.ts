"use server";

import { createClient } from "@/lib/supabase/server";
import { guardContactInfo } from "@/lib/messages/contact-guard";
import { conversationId as idConversa } from "@/lib/messages/conversation-id";
import { diasDoPeriodo, erroPrazoDoPedido } from "@/lib/estadia/prazo-do-pedido";

type ActionResult = { ok: boolean; demo?: boolean; error?: string };

function brDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

/**
 * Solicitação de RESERVA pelo inquilino: abre a conversa interna com o
 * proprietário já com as datas escolhidas (check-in/out). Reusa a tabela
 * `messages` (mesma convenção de conversation_id do fluxo de candidatura) — sem
 * mover dinheiro e sem tabela nova. Best-effort: no-op em demo/sem sessão.
 */
export async function solicitarReserva(
  propertyId: string,
  checkIn: string,
  checkOut: string
): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para solicitar a reserva." };

  // Anúncios de exemplo (ube-001 etc.) não têm linha no banco — o id não é
  // UUID. Evita o confuso "Imóvel não encontrado" com uma mensagem clara.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(propertyId))
    return { ok: false, error: "Este é um anúncio de exemplo — a reserva fica disponível nos imóveis reais." };

  const { data: imovel } = await supabase
    .from("properties")
    .select("owner_id, min_period_days, max_period_days")
    .eq("id", propertyId)
    .maybeSingle();
  const ownerId = imovel?.owner_id as string | undefined;
  if (!ownerId) return { ok: false, error: "Imóvel não encontrado." };
  if (ownerId === user.id)
    return { ok: false, error: "Este imóvel é seu — você não pode reservá-lo. Gerencie-o em Meus imóveis." };
  // E1453: a duração, o mínimo e o máximo do imóvel conferidos aqui, antes de gravar a mensagem (a tela só repete a regra).
  const erroPrazo = erroPrazoDoPedido({ dias: diasDoPeriodo(checkIn, checkOut), minPeriodDays: imovel?.min_period_days, maxPeriodDays: imovel?.max_period_days });
  if (erroPrazo) return { ok: false, error: erroPrazo };

  const conversationId = idConversa(user.id, ownerId, propertyId);
  const body = guardContactInfo(
    `Tenho interesse em reservar de ${brDate(checkIn)} a ${brDate(checkOut)}. Podemos conversar pela plataforma?`
  ).text;

  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: user.id,
    receiver_id: ownerId,
    property_id: propertyId,
    body,
  });
  if (error) {
    console.error("[solicitarReserva] falha ao gravar mensagem:", error.code, error.message);
    return { ok: false, error: "Não foi possível enviar o pedido de reserva agora. Tente de novo em instantes." };
  }
  return { ok: true };
}
