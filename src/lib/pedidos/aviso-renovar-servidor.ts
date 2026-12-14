import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { enfileirarProativo } from "@/lib/notifications/proativos-servidor";
import { chaveProativo } from "@/lib/notifications/proativos";

/*
  V2 da varredura (ordem do Gerente) — o aviso de renovação do pedido ("Ainda procurando? Renove com um clique") entra na
  fila dos proativos e o pedido só fica marcado como avisado (aviso_renovar_em) COM PROVA: o aviso entrou, ou a chave
  deste ciclo já está na fila (de uma abertura anterior). Antes a marca saía sempre, e com a fila a falhar o morador
  nunca era avisado neste ciclo. Sem prova não marca: a próxima abertura de "Meus pedidos" tenta de novo.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Devolve quantos pedidos ficaram marcados. `marcar` grava a marca do pedido (lembrete_expira_em e aviso_renovar_em). */
export async function avisarRenovacaoDosPedidos(
  admin: Admin,
  usuarioId: string,
  pedidos: readonly { id: string; expira_em: string | null }[],
  marcar: (pedidoId: string) => PromiseLike<unknown>,
): Promise<number> {
  let marcados = 0;
  for (const p of pedidos) {
    const aviso = { usuarioId, evento: "pedido_expirando" as const, refId: p.id, ciclo: String(p.expira_em ?? "") };
    const naFila = (await enfileirarProativo(admin, aviso)) || (await chaveJaNaFila(admin, chaveProativo(aviso.usuarioId, aviso.evento, aviso.refId, aviso.ciclo)));
    if (!naFila) continue;
    await marcar(p.id);
    marcados++;
  }
  return marcados;
}

/** A chave deste ciclo já está na fila? Leitura que falha dá não (sem prova não se marca). */
async function chaveJaNaFila(admin: Admin, chave: string): Promise<boolean> {
  const { data, error } = await admin.from("emails_proativos").select("id").eq("chave", chave).limit(1).maybeSingle();
  if (error) {
    console.error("[pedidos] aviso de renovação: leitura da fila falhou; o pedido fica por marcar", { codigo: error.code });
    return false;
  }
  return Boolean(data);
}
