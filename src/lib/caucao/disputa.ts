/*
  E1261 PR 3 — a disputa dos descontos (PURO). Esta primeira peça: o intervalo que a disputa suspende no prazo dos 30 dias
  (ESPEC-E1261 v21, secção 6; PRONTIDAO-E1261-PR3-v7, 3.6; lote 28; I11 pelo lote 34).
  - Começa na primeira contestação (o envio com contestação, que o PR 2 grava em caucao_prazos.respostas_em).
  - Acaba no aceite do acordo, no registo do resultado, ou na retirada do último item contestado (I11), o que vier primeiro.
  - Aberta, só conta quando a rotina dá "hoje" (a pendência da parte indiscutível); sem ele, não conta, como no E1248.
  O resultado entra na mesma diasDeSuspensao do E1248 (prazos.ts), que soma os intervalos de todas as disputas.
  O relógio da disputa arquivada (pára no arquivamento, volta na retomada; lote 29) é do PR 4, com a prova dele.
*/
import { brl } from "./devolucao-maquina.ts";
import { instanteBRT } from "../datas-brasilia.ts";

export interface ItemDaDisputa {
  status: string;
  /** PR 2: a resposta do morador antes da retirada (caucao_desconto_itens.status_antes_retirada). */
  statusAntes?: string | null;
  retiradoEm?: string | null;
}

/** I11: com item contestado no início e nenhum contestado a ficar, a disputa acabou na retirada do último; senão, null. */
export function fimDaDisputaPelaRetirada(itens: readonly ItemDaDisputa[]): string | null {
  if (itens.some((i) => i.status === "contestado")) return null;
  const retirados = itens.filter((i) => i.status === "retirado" && i.statusAntes === "contestado" && i.retiradoEm).map((i) => i.retiradoEm as string);
  if (!retirados.length) return null;
  return retirados.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
}

/** O intervalo da disputa para diasDeSuspensao; null sem contestação, ou sem item contestado. */
export function intervaloDaDisputaDoDesconto(p: {
  contestadoEm: string | null;
  encerradaEm?: string | null;
  itens: readonly ItemDaDisputa[];
  /** yyyy-mm-dd de Brasília: com ele, a disputa aberta conta até hoje. */
  hoje?: string | null;
}): { contestadoEm: string | null; decididoEm: string | null } | null {
  if (!p.contestadoEm) return null;
  // Sem item contestado (agora, ou antes de ser retirado), não houve disputa: o envio com tudo aceito não suspende nada.
  if (!p.itens.some((i) => i.status === "contestado" || (i.status === "retirado" && i.statusAntes === "contestado"))) return null;
  const fins = [p.encerradaEm ?? null, fimDaDisputaPelaRetirada(p.itens)].filter((x): x is string => !!x);
  const fim = fins.length ? fins.reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a)) : null;
  // O meio-dia de Brasília: o dia de "hoje" não escorrega para o anterior na conta por dia de Brasília.
  const decididoEm = fim ?? (p.hoje ? (instanteBRT(p.hoje, "12:00")?.toISOString() ?? null) : null);
  return { contestadoEm: p.contestadoEm, decididoEm };
}

/**
 * E1261 PR 4 (PRONTIDAO-E1261-PR4-v4, 3.5; F10, F40): os intervalos da disputa para diasDeSuspensao — aberta, conta até hoje;
 * arquivada, até ao arquivamento; a retomada abre um intervalo novo, até ao encerramento seguinte (ou até hoje). Sem
 * arquivamentos, é o intervalo único de intervaloDaDisputaDoDesconto.
 */
export function intervalosDaDisputaDoDesconto(p: {
  contestadoEm: string | null;
  encerradaEm?: string | null;
  itens: readonly ItemDaDisputa[];
  hoje?: string | null;
  arquivamentos?: readonly { arquivadaEm: string; retomadaEm: string | null }[];
}): { contestadoEm: string | null; decididoEm: string | null }[] {
  const um = intervaloDaDisputaDoDesconto(p);
  if (!um) return [];
  const fim = um.decididoEm;
  const out: { contestadoEm: string | null; decididoEm: string | null }[] = [];
  let ini: string | null = um.contestadoEm;
  for (const a of [...(p.arquivamentos ?? [])].sort((x, y) => Date.parse(x.arquivadaEm) - Date.parse(y.arquivadaEm))) {
    if (!ini || (fim && Date.parse(a.arquivadaEm) >= Date.parse(fim))) break;
    if (Date.parse(a.arquivadaEm) < Date.parse(ini)) continue;
    out.push({ contestadoEm: ini, decididoEm: a.arquivadaEm });
    ini = a.retomadaEm;
  }
  if (ini) out.push({ contestadoEm: ini, decididoEm: fim });
  return out;
}

// ——— Os textos da disputa: lote 28, textos 1 a 5, na íntegra do coordenador ———
// (copiados de respostas-coordenador-28-11-lote-28.md; em diferença, vale o ficheiro)


type Papel = "dono" | "morador";
const diaBR = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const diaDeBrasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
const oPapel = (p: Papel) => (p === "dono" ? "O proprietário" : "O morador");
const doPapel = (p: Papel) => (p === "dono" ? "do proprietário" : "do morador");
const doResultado = (s: "vistoriador" | "juizado") => (s === "vistoriador" ? "do vistoriador parceiro" : "do Juizado Especial");

/** Texto 1: propor o acordo. */
export const CAMPO_DA_PROPOSTA = "Valor total a devolver ao morador";
export function textoAjudaDaProposta(p: { piso: number; caucao: number; devolvido: number }): string {
  return `Entre ${brl(p.piso)}, a parte que ninguém discute, e ${brl(p.caucao)}, a caução inteira. Já devolvido: ${brl(p.devolvido)}.`;
}
export const BOTAO_ENVIAR_PROPOSTA = "Enviar a proposta";
export function textoConfirmarProposta(p: { valor: number }): string {
  return `Enviar a proposta de devolução total de ${brl(p.valor)}? Você não poderá retirá-la: ela vale até a outra parte aceitar ou recusar.`;
}
export function textoPropostaEnviada(p: { para: Papel }): string {
  return `Proposta enviada. ${oPapel(p.para)} foi avisado.`;
}

/** Texto 2: a proposta aberta, por quem lê. */
export function textoPropostaPropria(p: { valor: number; data: string; espera: Papel }): string {
  return `A sua proposta: devolução total de ${brl(p.valor)}, enviada em ${diaBR(diaDeBrasilia(p.data))}. Aguardando a resposta ${doPapel(p.espera)}.`;
}
export function textoPropostaRecebida(p: { de: Papel; valor: number; data: string }): string {
  return `${oPapel(p.de)} propôs um acordo: devolução total de ${brl(p.valor)}, enviada em ${diaBR(diaDeBrasilia(p.data))}.`;
}
export const BOTOES_DA_PROPOSTA = ["Aceitar o acordo", "Recusar e propor outro valor"] as const;

/** Texto 3: aceitar e recusar. */
export function textoConfirmarAceite(p: { valor: number }): string {
  return `Aceitar o acordo de devolução total de ${brl(p.valor)}? A disputa se encerra, e isso não se desfaz.`;
}
export const TEXTO_ACORDO_ACEITO = "Acordo aceito. A disputa está encerrada.";
export function textoConfirmarRecusa(p: { valor: number }): string {
  return `Recusar a proposta de ${brl(p.valor)}? A disputa continua aberta, e a sua contraproposta vai a seguir.`;
}
export const TEXTO_PROPOSTA_RECUSADA = "Proposta recusada. A sua contraproposta foi enviada.";

/** Texto 4: registrar o resultado. Os rótulos são os de SAIDAS_DA_DISPUTA (prazos.ts). */
export const PERGUNTA_DO_RESULTADO = "De onde vem o resultado?";
export const ROTULOS_DO_RESULTADO = { vistoriador: "Vistoriador parceiro", juizado: "Juizado Especial" } as const;
export const CAMPO_DO_VALOR_DO_RESULTADO = "Valor total a devolver ao morador, pelo resultado";
export const CAMPO_DO_DOCUMENTO_DO_RESULTADO = "Documento do resultado (laudo ou decisão, em PDF ou imagem)";
export const BOTAO_REGISTRAR_RESULTADO = "Registrar o resultado";
export function textoConfirmarResultado(p: { saida: "vistoriador" | "juizado"; valor: number }): string {
  return `Registrar o resultado ${doResultado(p.saida)}: devolução total de ${brl(p.valor)}? A disputa se encerra, a outra parte é avisada e vê o documento, e isso não se desfaz.`;
}
export const TEXTO_RESULTADO_REGISTRADO = "Resultado registrado. A disputa está encerrada.";

/** Texto 5: as recusas. */
export function msgAbaixoDoPiso(p: { piso: number }): string {
  return `O valor não pode ficar abaixo de ${brl(p.piso)}, a parte que ninguém discute.`;
}
export function msgAcimaDaCaucao(p: { caucao: number }): string {
  return `O valor não pode passar da caução de ${brl(p.caucao)}.`;
}
export const MSG_JA_HA_PROPOSTA = "Já há uma proposta aberta. Aguarde a resposta, ou responda à que você recebeu.";
export const MSG_PROPRIA = "Quem fez a proposta não pode aceitá-la.";
export const MSG_JA_RESPONDIDA = "Esta proposta já foi respondida.";
export const MSG_DISPUTA_ENCERRADA = "Esta disputa já foi encerrada.";
export const MSG_RESULTADO_SEM_DOCUMENTO = "Anexe o documento do resultado (laudo ou decisão).";
export const MSG_SO_AS_PARTES = "Só o proprietário e o morador deste contrato agem nesta disputa.";
export const MSG_DESCONTOS_NAO_MUDAM = "Depois do acordo ou do resultado, os descontos não mudam mais: vale o valor registrado.";
export const MSG_NAO_REGISTROU = "Não foi possível registrar agora. Tente de novo.";
/** Lote 27, texto 13 (aprovado; o de src/components/caucao/parecer-dono.tsx): o arquivo que não subiu. */
export const MSG_ARQUIVO_NAO_SUBIU = "Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.";
/** Lote 35 (dúvida 9): o documento do resultado num arquivo que não serve (o texto 13 do lote 27 fica para o envio que caiu). */
export const MSG_DOCUMENTO_DO_RESULTADO_INVALIDO = "Envie o documento do resultado em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).";
/** Lote 35 (dúvida 9): com a chave desligada, sem prometer o que não acontece. */
export const MSG_DISPUTA_INDISPONIVEL = "A disputa da caução não está disponível agora.";
/** Lote 36, 3 (o texto genérico, que substitui o do lote 35): o aceite de uma proposta que ficou fora dos limites. */
export const MSG_PROPOSTA_SEM_EFEITO = "Esta proposta ficou sem efeito: a conta da caução mudou depois dela.";
/** Lote 38, 5: aceitar uma proposta já sem efeito (sem a causa: o aviso da hora já a disse). */
export const MSG_SEM_EFEITO_NAO_SE_ACEITA = "Esta proposta ficou sem efeito e já não pode ser aceita.";

/**
 * Lote 28, ponto 4 (F19): o valor do acordo e o do resultado são o total a devolver, da parte indiscutível à caução inteira,
 * os dois incluídos; em centavos (mais de dois decimais não é dinheiro). Null: o valor serve.
 */
export function recusaDoValor(p: { valor: number; piso: number; caucao: number }): string | null {
  if (!Number.isFinite(p.valor) || p.valor < 0 || Math.abs(Math.round(p.valor * 100) - p.valor * 100) > 1e-6) return msgAbaixoDoPiso({ piso: p.piso });
  const c = Math.round(p.valor * 100);
  if (c < Math.round(p.piso * 100)) return msgAbaixoDoPiso({ piso: p.piso });
  if (c > Math.round(p.caucao * 100)) return msgAcimaDaCaucao({ caucao: p.caucao });
  return null;
}

// ——— Os avisos 9 a 12 (secção 10.4, com o ajuste do lote 28: "devolução total de {valor}") ———

/** Nos assuntos, "Caução" leva maiúscula (lote 27); nenhum leva número de documento. São todos normais. */
export const ASSUNTOS_DA_DISPUTA = {
  caucao_proposta_acordo: "Proposta de acordo na Caução",
  caucao_acordo_registrado: "Acordo registrado",
  caucao_proposta_recusada: "Proposta de acordo recusada",
  caucao_resultado_registrado: "Resultado da disputa registrado",
  caucao_proposta_sem_efeito: "Proposta de acordo sem efeito",
} as const;
const PapelNoAviso = (p: Papel) => (p === "dono" ? "Proprietário" : "Morador");
/** Aviso 9, à outra parte. */
export function textoAvisoProposta(p: { de: Papel; valor: number }): string {
  return `${PapelNoAviso(p.de)} propôs um acordo: devolução total de ${brl(p.valor)}. Aceite ou recuse no contrato.`;
}
/** Aviso 10, aos dois (a frase confirmada na íntegra no lote 29). */
export function textoAvisoAcordo(p: { valor: number; devolverAte: string }): string {
  return `O acordo foi registrado: a devolução total é de ${brl(p.valor)}, até ${diaBR(p.devolverAte)}. A disputa está encerrada.`;
}
/** Aviso 11, a quem propôs. */
export function textoAvisoRecusada(p: { valor: number }): string {
  return `A proposta de acordo de ${brl(p.valor)} foi recusada. A disputa continua aberta.`;
}
/** Aviso 12, à outra parte. */
export function textoAvisoResultado(p: { de: Papel; saida: "vistoriador" | "juizado"; valor: number }): string {
  return `${PapelNoAviso(p.de)} registrou o resultado ${doResultado(p.saida)}: devolução total de ${brl(p.valor)}. O documento está no contrato. A disputa está encerrada.`;
}

/** Lote 35, ponto B: aos dois, quando a retirada de um desconto sobe o piso acima da proposta aberta. */
export function textoAvisoPropostaSemEfeito(p: { valor: number; piso: number }): string {
  return `A proposta de acordo de ${brl(p.valor)} ficou sem efeito: um desconto foi retirado, e a parte que ninguém discute passou a ${brl(p.piso)}. Se quiser, faça uma nova proposta.`;
}

/** Lote 36, 3: aos dois, quando o aceite encontra a proposta fora dos limites (a causa pode não ser uma retirada). */
export function textoAvisoPropostaSemEfeitoNoAceite(p: { valor: number; piso: number; caucao: number }): string {
  return `A proposta de acordo de ${brl(p.valor)} ficou sem efeito: a conta da caução mudou depois dela, e o valor saiu dos limites (${brl(p.piso)} a ${brl(p.caucao)}). Se quiser, faça uma nova proposta.`;
}

// ——— Os avisos 13 e 14 e o estado arquivado (secção 10.4) ———

export const ASSUNTOS_DO_ARQUIVAMENTO = {
  caucao_arquivamento_aviso: "A disputa será arquivada em 7 dias",
  caucao_disputa_arquivada: "Disputa arquivada",
} as const;
/** Aviso 13, aos dois: 83 dias sem movimento. */
export function textoAvisoArquivamento(p: { arquivaEm: string }): string {
  return `A disputa da caução está sem movimento há 83 dias. Se nada for registrado até ${diaBR(p.arquivaEm)}, ela será arquivada. Para mantê-la aberta, registre uma proposta de acordo ou o resultado externo.`;
}
/** Aviso 14, aos dois: o arquivamento. */
export const TEXTO_DISPUTA_ARQUIVADA =
  "A disputa da caução foi arquivada depois de 90 dias sem movimento. A Viva não decidiu nada: os itens contestados ficam como estavam, e o dossiê continua disponível no contrato. Para retomá-la, registre um acordo ou o resultado externo.";
/** O estado arquivado nas telas, para os dois. */
export const TITULO_ESTADO_ARQUIVADO = "Disputa arquivada";
export function textoEstadoArquivado(p: { data: string }): string {
  return `Arquivada em ${diaBR(diaDeBrasilia(p.data))}, depois de 90 dias sem movimento. A Viva não decidiu nada. Para retomá-la, registre um acordo ou o resultado externo.`;
}
/** Os dias do arquivamento (secção 6, saída (c)): o aviso aos 83, o arquivamento aos 90, em dias de calendário de Brasília. */
export const DIAS_DO_AVISO_DE_ARQUIVAMENTO = 83;
export const DIAS_DO_ARQUIVAMENTO = 90;

// ——— As telas da disputa (10.2, o estado em disputa; lote 28, texto 6; o estado arquivado) ———

/** 10.2: os três botões do estado em disputa, para as duas partes. */
export const BOTOES_DA_DISPUTA = ["Baixar o dossiê", "Propor um acordo", "Registrar o resultado"] as const;
/** Texto 6: só ao dono, enquanto falta valor. */
export const ROTULO_REGISTRAR_DEVOLUCAO = "Registrar a devolução";
export const TITULO_ENCERRADA_POR_ACORDO = "Disputa encerrada por acordo";
export function tituloEncerradaPeloResultado(p: { saida: "vistoriador" | "juizado" }): string {
  return `Disputa encerrada pelo resultado ${doResultado(p.saida)}`;
}
export function textoEncerradaPorAcordo(p: { data: string; valor: number; devolvido: number; falta: number; devolverAte: string }): string {
  return `Acordo aceito em ${diaBR(diaDeBrasilia(p.data))}: devolução total de ${brl(p.valor)}. Já devolvido: ${brl(p.devolvido)}. Falta devolver: ${brl(p.falta)}, até ${diaBR(p.devolverAte)}.`;
}
export function textoEncerradaPeloResultado(p: { data: string; papel: Papel; valor: number; devolvido: number; falta: number; devolverAte: string }): string {
  return `Resultado registrado em ${diaBR(diaDeBrasilia(p.data))} ${p.papel === "dono" ? "pelo proprietário" : "pelo morador"}: devolução total de ${brl(p.valor)}. Já devolvido: ${brl(p.devolvido)}. Falta devolver: ${brl(p.falta)}, até ${diaBR(p.devolverAte)}. O documento está no contrato.`;
}

/** O que a tela da disputa mostra a cada parte. */
export interface DisputaView {
  contratoId: string;
  papel: Papel;
  estado: "aberta" | "arquivada" | "acordo" | "resultado";
  caucao: number;
  piso: number;
  devolvido: number;
  /** O que falta devolver depois do fim (o valor devido menos o devolvido); null com a disputa aberta. */
  falta: number | null;
  devolverAte: string | null;
  fim: { em: string; valor: number; papel: Papel; saida: "acordo" | "vistoriador" | "juizado" } | null;
  arquivadaEm: string | null;
  proposta: { id: string; papel: Papel; valor: number; criadaEm: string } | null;
  documentoUrl: string | null;
  dossie: { versao: number; geradoEm: string } | null;
}

export function acoesDaDisputa(v: Pick<DisputaView, "papel" | "estado" | "proposta" | "falta">): { dossie: boolean; propor: boolean; responder: boolean; resultado: boolean; registrarDevolucao: boolean } {
  const aberta = v.estado === "aberta" || v.estado === "arquivada";
  return {
    dossie: true,
    propor: aberta && !v.proposta,
    responder: aberta && !!v.proposta && v.proposta.papel !== v.papel,
    resultado: aberta,
    registrarDevolucao: !aberta && v.papel === "dono" && (v.falta ?? 0) > 0,
  };
}
