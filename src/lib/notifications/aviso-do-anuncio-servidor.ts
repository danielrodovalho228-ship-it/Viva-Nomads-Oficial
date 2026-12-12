import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { enfileirarProativo } from "@/lib/notifications/proativos-servidor";
import { avisadoHaPouco, avisoDescartadoDesde, cicloDoAviso, EVENTOS_DO_ANUNCIO, type EventoDoAnuncio, type LinhaDoAviso } from "@/lib/notifications/aviso-do-anuncio";

/*
  E1450 — a guarda dos 30 dias (aviso-do-anuncio.ts) lida na fila dos proativos (SERVER-ONLY). Os dois canais que avisam
  o morador de um anúncio (pedido compatível e busca salva) passam por aqui.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** O morador pode ser avisado deste anúncio agora? Leitura que falha não avisa (fecha a porta). */
export async function podeAvisarDoAnuncio(admin: Admin, usuarioId: string, imovelId: string, agora = new Date()): Promise<boolean> {
  const { data, error } = await admin
    .from("emails_proativos")
    .select("criado_em, enviado_em, descartado_em")
    .eq("usuario_id", usuarioId)
    .eq("ref_id", imovelId)
    .in("evento", [...EVENTOS_DO_ANUNCIO])
    .limit(500);
  if (error) {
    console.error("[aviso-do-anuncio] leitura da fila falhou; o aviso não sai", { codigo: error.code });
    return false;
  }
  return !avisadoHaPouco((data ?? []) as LinhaDoAviso[], agora);
}

/**
 * Põe o aviso do anúncio na fila, se a guarda deixar. true = entrou. O primeiro aviso usa a chave de sempre; o que se
 * repete depois da janela leva o dia como ciclo (a chave antiga continua na fila, como registo do primeiro).
 */
export async function enfileirarAvisoDoAnuncio(
  admin: Admin,
  p: { usuarioId: string; evento: EventoDoAnuncio; imovelId: string; extra?: Record<string, unknown> },
  agora = new Date(),
): Promise<boolean> {
  if (!(await podeAvisarDoAnuncio(admin, p.usuarioId, p.imovelId, agora))) return false;
  const aviso = { usuarioId: p.usuarioId, evento: p.evento, refId: p.imovelId, extra: p.extra };
  if (await enfileirarProativo(admin, aviso)) return true;
  return enfileirarProativo(admin, { ...aviso, ciclo: cicloDoAviso(agora) });
}

/**
 * V1: o aviso da busca salva deste par (pessoa × anúncio, criado em `parCriadoEm`) foi descartado na fila? Só o evento
 * da busca conta. Leitura que falha dá não (o par não se fecha sem prova).
 */
export async function avisoDaBuscaDescartado(admin: Admin, usuarioId: string, imovelId: string, parCriadoEm: string | null): Promise<boolean> {
  const { data, error } = await admin
    .from("emails_proativos")
    .select("criado_em, enviado_em, descartado_em")
    .eq("usuario_id", usuarioId)
    .eq("ref_id", imovelId)
    .eq("evento", "saved_search_match")
    .limit(500);
  if (error) {
    console.error("[aviso-do-anuncio] leitura da fila falhou; o par fica pendente", { codigo: error.code });
    return false;
  }
  return avisoDescartadoDesde((data ?? []) as LinhaDoAviso[], parCriadoEm);
}
