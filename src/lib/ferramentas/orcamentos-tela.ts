/*
  E1474 (Pista 4, ronda 6 sobre a F0, tela 14 "Orçamentos"). PURO. A lista dos orçamentos que o dono enviou: o número,
  "quem · a casa · o total por mês" e o estado (a etiqueta da casa, StatusChip). O nome de quem recebe só aparece depois
  do aceite (Prompt 56, D4): sem nome, a linha começa na casa.
*/
import type { StatusProposta } from "../propostas/regras.ts";
import { formatBRL } from "../utils.ts";

export const CTX_ORCAMENTOS = "As propostas numeradas que você montou e enviou, com o estado de cada uma.";
export const REGRA_ORCAMENTOS = "O orçamento nasce da conversa ou do pedido de moradia. Quem recebe vê o total completo antes de aceitar, sem custos escondidos.";
export const CTA_ORCAMENTOS = "Novo orçamento";
/** PROPOSTA DE TEXTO: a lista vazia (o mockup só mostra a lista cheia). */
export const SEM_ORCAMENTOS = "Nenhum orçamento enviado ainda.";

export interface OrcamentoDaLista {
  id: string;
  numero: string;
  papel: "owner" | "tenant";
  outraParte: string;
  imovel: string;
  totalPorMes: number;
  status: StatusProposta;
}

export function linhasOrcamentos(propostas: readonly OrcamentoDaLista[]): { id: string; numero: string; detalhe: string; status: StatusProposta; href: string }[] {
  return propostas
    .filter((p) => p.papel === "owner")
    .map((p) => ({
      id: p.id,
      numero: p.numero,
      detalhe: [p.outraParte, p.imovel, p.totalPorMes > 0 ? `${formatBRL(p.totalPorMes).replace(/\u00a0/g, " ")} por mês` : ""].filter(Boolean).join(" · "),
      status: p.status,
      href: `/dashboard/propostas/${p.id}`,
    }));
}
