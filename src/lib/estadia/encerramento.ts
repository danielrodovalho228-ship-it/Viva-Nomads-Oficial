/*
  Encerrar contrato (Prompt 32, item 7) — tela pronta, cálculo desligado.
  Fluxo: motivo → consequências → confirmar na página. Com ENCERRAMENTO_REGRAS_ATIVO desligada (padrão), a Viva
  recebe o pedido e conduz o encerramento com as partes: nenhum valor de multa ou devolução é calculado nem mostrado.
  Ligada (depois do parecer jurídico), consequenciasDoEncerramento passa a calcular — hoje ela existe e não tem regras.
*/

import { plural } from "../plural.ts";
import type { LinhaCentral } from "../admin/central-pendencias.ts";
import { numeroPublicoContrato } from "../contrato-ref.ts";

export const MOTIVOS_ENCERRAMENTO = [
  { id: "mudanca_planos_morador", rotulo: "Mudança de planos do morador" },
  { id: "imovel_indisponivel", rotulo: "Imóvel indisponível (proprietário)" },
  { id: "problema_no_imovel", rotulo: "Problema no imóvel" },
  { id: "acordo_entre_partes", rotulo: "Acordo entre as partes" },
  { id: "outro", rotulo: "Outro" },
] as const;

export type MotivoEncerramento = (typeof MOTIVOS_ENCERRAMENTO)[number]["id"];

export const TEXTO_REGRAS_DESLIGADAS =
  "As regras de encerramento estão sendo finalizadas. Ao confirmar, a Viva recebe o pedido e conduz o encerramento com vocês.";

export const ROTULO_STATUS_ENCERRAMENTO: Record<string, string> = {
  aberto: "Pedido recebido",
  em_conducao: "A Viva está conduzindo",
  concluido: "Concluído",
  // E1260 (PROPOSTA DE TEXTO; só na Central — as partes não veem o pedido resolvido sem encerramento).
  sem_efeito: "Sem efeito",
  arquivado: "Arquivado",
};

export function rotuloMotivo(id: string): string {
  return MOTIVOS_ENCERRAMENTO.find((m) => m.id === id)?.rotulo ?? "Outro";
}

export function validarPedidoEncerramento(p: { motivo: string; texto?: string | null }): { ok: true; motivo: MotivoEncerramento; texto: string | null } | { ok: false; erro: string } {
  const m = MOTIVOS_ENCERRAMENTO.find((x) => x.id === p.motivo);
  if (!m) return { ok: false, erro: "Escolha um motivo." };
  const texto = (p.texto ?? "").trim().slice(0, 1000);
  if (m.id === "outro" && texto.length < 5) return { ok: false, erro: "Conte em poucas palavras o motivo." };
  return { ok: true, motivo: m.id, texto: texto || null };
}

export interface ConsequenciasEncerramento {
  multa: number;
  devolucaoCaucao: number;
  datasLiberadas: { inicio: string; fim: string } | null;
}

/**
 * Consequências do encerramento: multa, devolução da Caução e datas que voltam a ficar livres. Criada e SEM regras
 * até o parecer jurídico: com a chave desligada devolve null (a tela não mostra valor nenhum).
 */
export function consequenciasDoEncerramento(chaveLigada: boolean): ConsequenciasEncerramento | null {
  if (!chaveLigada) return null;
  // As regras entram aqui depois do parecer (multa, devolução da Caução, datas livres). Até lá, nada calculado.
  return null;
}

/*
  E1289 (ORDEM-DUET 1646, frases do coordenador à letra): o contrato que ainda não foi assinado pelas duas partes é
  cancelado pela equipe, nunca encerrado.
*/
/** A recusa na Central quando o não assinado tem dinheiro registado (R-DINHEIRO). */
export const MSG_CANCELAR_COM_DINHEIRO =
  "Este contrato ainda não foi assinado e tem dinheiro registrado: não pode ser cancelado aqui. Ele aparece na Central para a equipe tratar.";
/** O motivo do evento contrato_cancelado e do pedido concluído (o mesmo texto da função cancelar_contrato_pela_equipe, 0381). */
export const MOTIVO_CANCELADO_PELA_EQUIPE = "cancelado pela equipe antes das assinaturas";
/** O aviso às duas partes, uma vez, só no contrato real (AVISO-EQUIPE). */
export function textoCanceladoPelaEquipe(imovel: string): string {
  return `O contrato de ${imovel} foi cancelado pela equipe da Viva antes de ser assinado pelas duas partes.`;
}
/** PROPOSTA DE TEXTO (vai ao coordenador no PR): os contratos de teste que a jornada não cancela por terem dinheiro. */
export function textoRetidos(n: number): string {
  return `${n} ${plural(n, "contrato de teste ficou ativo: tem", "contratos de teste ficaram ativos: têm")} dinheiro registrado.`;
}

/*
  E1288 (ESPEC-E1288-v2, ORDEM-DUET 1690): a linha calculada "Contrato encerrado sem ENC" da Central — o contrato em
  encerrado_em_acerto sem ENC válido com a referência certa, ou com a conferência de saída aberta. O detalhe diz qual das
  duas. Os textos foram decididos pelo coordenador.
*/
export const ROTULO_ENCERRADO_SEM_ENC = "Contrato encerrado sem ENC";
export const DETALHE_ENC_NAO_EMITIDO = "ENC não emitido";
export const DETALHE_SAIDA_ABERTA = "vistoria de saída aberta";
/** D1 (ORDEM-DUET 1691, decisão do coordenador): as duas recusas permanentes do botão "Emitir o ENC" — o contrato real
 *  sem pedido concluído e o de mais de um pedido concluído — dizem o mesmo. A falha de leitura e o estado mudado
 *  ficam com a frase de hoje (MSG_ENCERRAMENTO_SEM_LEITURA). */
export const MSG_ENC_SEM_PEDIDO_UNICO = "O ENC deste contrato não pode ser emitido por aqui: falta um pedido de encerramento concluído, ou há mais de um. Trate este caso à mão.";

export function linhaEncerradoSemEnc(c: { id: string; imovel: string; desde: string; semEnc: boolean; saidaAberta: boolean; teste: boolean }): LinhaCentral {
  return {
    filtro: "contrato_encerrado_sem_enc",
    id: `encerrado-sem-enc:${c.id}`,
    titulo: ROTULO_ENCERRADO_SEM_ENC,
    detalhe: [numeroPublicoContrato(c.id), c.imovel, c.semEnc ? DETALHE_ENC_NAO_EMITIDO : null, c.saidaAberta ? DETALHE_SAIDA_ABERTA : null].filter(Boolean).join(" · "),
    desde: c.desde,
    prazoAte: null,
    gravidade: "alta",
    acao: { rotulo: "Ver o contrato", href: `/admin/contratos/${c.id}` },
    teste: c.teste,
    ref: { contrato: c.id },
  };
}
