/*
  E1283 (lotes 58, 60, 61 e 62; ORDENS-DUET 1577, 1582, 1583 e 1585) — as regras PURAS do contrato que ninguém assinou até
  à entrada: o aviso crítico das 24 h antes da âncora, uma vez por parte em falta; o cancelamento pela rotina, só sem
  dinheiro (a escrita e as guardas vivem na função cancelar_contrato_morto da 0377); e as duas linhas calculadas da
  Central. A âncora é a da conferência (E1238): ancoraConferencia("entrada", …).
*/
import type { LinhaCentral } from "../admin/central-pendencias.ts";
import { horaAnunciada } from "../caucao/devolucao-maquina.ts";
import { numeroPublicoContrato } from "../contrato-ref.ts";

export type ParteDoContrato = "proprietario" | "inquilino";

/** A janela do aviso crítico: as 24 h antes da âncora da entrada. */
export const JANELA_AVISO_ASSINATURA_MS = 24 * 3_600_000;

/** O aviso cai a partir de âncora − 24 h (inclusive) e até à âncora (exclusive: na âncora a assinatura fecha). */
export function avisoDeAssinaturaDevido(ancora: Date | null, agora: number): boolean {
  if (!ancora) return false;
  const t = ancora.getTime();
  return agora >= t - JANELA_AVISO_ASSINATURA_MS && agora < t;
}

/** Quem ainda não assinou (o contrato meio assinado avisa só a outra parte). */
export function partesEmFalta(c: { assinado_proprietario_em: string | null; assinado_inquilino_em: string | null }): ParteDoContrato[] {
  const out: ParteDoContrato[] = [];
  if (!c.assinado_proprietario_em) out.push("proprietario");
  if (!c.assinado_inquilino_em) out.push("inquilino");
  return out;
}

/** O texto do aviso crítico das 24 h (literal do coordenador, lote 58). */
export function textoAvisoAssinatura(imovel: string, ancora: Date): string {
  return `O contrato de ${imovel} ainda não foi assinado e a entrada é em ${horaAnunciada(ancora)}. Assine antes disso: depois da entrada, este contrato não pode mais ser assinado.`;
}

/** O aviso do cancelamento às duas partes, uma vez (lote 60). */
export const ASSUNTO_CONTRATO_CANCELADO = "Contrato cancelado";
export function textoContratoCancelado(imovel: string): string {
  return `O contrato de ${imovel} foi cancelado porque a entrada passou sem as duas assinaturas. Para seguir, combinem uma nova data de entrada e façam um novo fechamento.`;
}

/**
 * O dinheiro que impede o cancelamento (lotes 60 e 62): um pagamento do bloco não anulado, um acerto de caução, ou a
 * taxa de serviço (comissao) PAGA. A taxa pendente ou vencida é uma cobrança aberta, não dinheiro recebido.
 * (A mesma regra vive, para a escrita, na função cancelar_contrato_morto da 0377.)
 */
export function temDinheiro(d: { pagamentos: { anulado_em: string | null }[]; acertos: number; taxa: string | null }): boolean {
  return d.pagamentos.some((p) => !p.anulado_em) || d.acertos > 0 || d.taxa === "pago";
}

const diaBRT = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/** Linha 1 da Central: o contrato não assinado com a entrada passada e dinheiro registrado — a equipe trata à mão. */
export function linhaNaoAssinadoComPagamento(c: { id: string; imovel: string; ancora: string; motivo: "pagamento" | "acerto" | "taxa"; teste: boolean }): LinhaCentral {
  const porque = { pagamento: "pagamento do bloco registrado", acerto: "acerto de caução registrado", taxa: "taxa de serviço paga" }[c.motivo];
  return {
    filtro: "contrato_nao_assinado_com_pagamento",
    id: `nao-assinado:${c.id}`,
    titulo: "Contrato não assinado com pagamento registrado",
    detalhe: [numeroPublicoContrato(c.id), c.imovel, `entrada em ${diaBRT(c.ancora)}`, porque].join(" · "),
    desde: c.ancora,
    prazoAte: null,
    gravidade: "alta",
    acao: { rotulo: "Ver o contrato", href: `/admin/contratos/${c.id}` },
    teste: c.teste,
  };
}

/**
 * Linha 2 da Central, "taxas a cancelar" (E1289, acréscimo T; PROPOSTA DE TEXTO no título): a taxa pendente ou vencida
 * de um contrato cancelado sem as duas assinaturas — o cancelamento da cobrança falhou. A ação é a página do contrato,
 * onde o botão "Cancelar a cobrança da taxa" faz a escrita deliberada (cancelarTaxaPelaCentral).
 */
export function linhaTaxaACancelar(c: { id: string; imovel: string; status: string; desde: string; teste: boolean }): LinhaCentral {
  return {
    filtro: "taxa_em_aberto_contrato_cancelado",
    id: `taxa-cancelado:${c.id}`,
    titulo: "Taxa a cancelar de um contrato cancelado",
    detalhe: [numeroPublicoContrato(c.id), c.imovel, c.status === "vencido" ? "cobrança vencida" : "cobrança pendente"].join(" · "),
    desde: c.desde,
    prazoAte: null,
    gravidade: "media",
    acao: { rotulo: "Ver o contrato", href: `/admin/contratos/${c.id}` },
    teste: c.teste,
  };
}
