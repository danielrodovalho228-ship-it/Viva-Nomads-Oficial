/*
  E1470 F2 — prazos e avisos dos chamados da estadia (PURO).
   - a primeira resposta em até 24 horas (normal) e 4 horas (urgente) — 72 h nos chamados antigos "baixa";
   - o chamado novo avisa o proprietário por push e no sino; o urgente também por WhatsApp (com o celular cadastrado e a
     preferência dele ligada) e fura o silêncio das 22h–7h;
   - sem resposta no prazo, o chamado marca "Prazo passado" e os dois lados podem pedir ajuda à Viva (uma vez cada).
*/
type Prioridade = "baixa" | "media" | "urgente";
export type Lado = "inquilino" | "proprietario";

export const HORAS_PRIMEIRA_RESPOSTA: Record<Prioridade, number> = { urgente: 4, media: 24, baixa: 72 };
const FECHADO = new Set(["resolvido", "encerrado"]);

export const TEXTO_PRAZO_PASSADO = "Prazo passado: o proprietário não respondeu a tempo. Os dois lados podem pedir ajuda à Viva.";
export const TEXTO_AJUDA_PEDIDA = "Pedido de ajuda enviado: a equipe da Viva foi avisada e acompanha este chamado.";

export interface OrdemComPrazo {
  priority: Prioridade;
  openedAt: string;
  status: string;
  firstResponseAt?: string | null;
}

/** Sem resposta do proprietário depois do prazo da primeira resposta (o chamado fechado já não conta). */
export function prazoPassado(o: OrdemComPrazo, agora: Date): boolean {
  if (FECHADO.has(o.status) || o.firstResponseAt) return false;
  const limite = +new Date(o.openedAt) + (HORAS_PRIMEIRA_RESPOSTA[o.priority] ?? 24) * 3_600_000;
  return agora.getTime() > limite;
}

export function podePedirAjuda(i: { ordem: OrdemComPrazo; agora: Date; papel: Lado; jaPediram: readonly Lado[] }): boolean {
  return prazoPassado(i.ordem, i.agora) && !i.jaPediram.includes(i.papel);
}

/** Os canais do aviso do chamado novo ao proprietário (push e sino seguem a matriz; aqui só o que muda por urgência). */
export function canaisDoAvisoNovo(
  prioridade: Prioridade,
  dono: { telefone: string | null | undefined; notifWhatsapp: boolean | null | undefined },
): { whatsapp: boolean; prazoHoje: boolean } {
  const urgente = prioridade === "urgente";
  const temCelular = String(dono.telefone ?? "").replace(/\D/g, "").length >= 10;
  return { whatsapp: urgente && temCelular && dono.notifWhatsapp !== false, prazoHoje: urgente };
}

/** O aviso à moradora quando o prazo da primeira resposta passa (o proprietário recebe o dele, manutencao_atrasada). */
export const TEXTO_PRAZO_PASSADO_MORADORA =
  "o proprietário não respondeu ao seu chamado no prazo. Abra o chamado e peça ajuda à Viva: a equipe acompanha.";
