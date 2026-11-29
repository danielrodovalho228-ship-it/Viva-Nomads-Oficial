import type { NotificationEvent } from "@/lib/notifications/eventos-email";

/*
  A prova de envio de um aviso (ORDEM-DUET 1361; E1248): um canal que entregou, ou o aviso gravado ou renovado no sino.
  O notify real nunca lança: quem precisa de saber se o aviso saiu lê o resultado e o sino. Módulo próprio (sem o resto da
  máquina da devolução) para a rotina dos prazos e a ação do parecer também o usarem (lote 27, pergunta 3).
*/

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente do banco, real ou o falso das travas
type Leitor = { from: (t: string) => any };

/** O resultado de um envio: o de cada canal (true, false, ou "demo" no laboratório). Sem destinatário, null. */
export type ResultadoDoEnvio = { email?: boolean | "demo"; whatsapp?: boolean | "demo"; push?: boolean | "demo" } | null;

/** Algum canal entregou (ou o laboratório simulou a entrega)? */
export const algumCanalEntregou = (r: ResultadoDoEnvio | void) => !!r && [r.email, r.whatsapp, r.push].some((v) => v === true || v === "demo");

/**
 * O retrato dos avisos pendentes desta pessoa, deste evento e deste contrato (id → criado_em). Comparar o de antes com o
 * de depois do envio prova o aviso gravado ou renovado sem depender do relógio do banco (Lab da 7bddfdef0). Leitura
 * que falha: null (nenhuma prova).
 */
export async function retratoDoSino(admin: Leitor, p: { usuarioId: string; evento: NotificationEvent; refId: string }): Promise<Map<string, string> | null> {
  const { data, error } = await admin.from("avisos").select("id, criado_em").eq("usuario_id", p.usuarioId).eq("evento", p.evento).eq("ref_id", p.refId).is("resolvido_em", null);
  if (error) return null;
  return new Map(((data ?? []) as { id: string; criado_em: string }[]).map((a) => [a.id, String(a.criado_em)]));
}

/** O sino ganhou um aviso, ou renovou um (o criado_em mudou), entre os dois retratos. */
export const sinoMudou = (antes: Map<string, string> | null, depois: Map<string, string> | null) => !!antes && !!depois && [...depois].some(([id, criado]) => antes.get(id) !== criado);
