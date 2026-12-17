/*
  E1261 PR 2 — a resposta do morador, item a item, e o item retirado pelo dono (ESPEC-E1261 v18, secções 4.2, 4.3 e 10;
  PRONTIDAO-E1261-PR2-v6). PURO. Os textos do coordenador, letra a letra: a linha da fronteira (10.1), a tela da resposta
  (10.3), os avisos 6, 7 e 8 (10.4), os do lote 25 (10.8: a recusa fora do prazo, o item retirado, todos retirados, a lista
  mudada) e os do lote 26 (10.9: o item retirado durante a resposta; a frase do plural é a da leitura 26, confirmada no
  lote 27). As recusas que o coordenador não escreveu estão marcadas como PROPOSTA DE TEXTO.
*/
import { plural } from "../plural.ts";
import { brl, horaAnunciada } from "./devolucao-maquina.ts";

const diaBR = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const diaDeBrasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

// ——— a tela da resposta (10.1 e 10.3) ———

/** 10.1: fixa acima dos botões, na tela da resposta. */
export const LINHA_DA_FRONTEIRA =
  'Se o dinheiro não chegou, use "Não recebi este valor": a equipe confere pelo comprovante. Se você discorda de um desconto, use "Contesto este desconto": a Viva não decide o desconto, mas registra a sua resposta no dossiê.';
export const BOTOES_DA_RESPOSTA = ["Aceito este desconto", "Contesto este desconto"] as const;
/** Lote 21: o rótulo do campo do motivo. */
export const ROTULO_DO_MOTIVO = "Por que você contesta este desconto? Isso vai para o proprietário e fica no dossiê.";
/** Lote 22 (ORDEM-1370): a recusa do motivo, com a regra de 5 a 500 do E1248. */
export const MSG_MOTIVO_DA_CONTESTACAO = "Escreva o motivo da contestação (pelo menos 5 letras): ele vai para o proprietário e fica no dossiê.";
export function textoBotaoEnviarRespostas(p: { aceitos: number; contestados: number }): string {
  return `Enviar as respostas (${p.aceitos} ${plural(p.aceitos, "aceito", "aceitos")}, ${p.contestados} ${plural(p.contestados, "contestado", "contestados")})`;
}
export const TEXTO_RESPOSTAS_ENVIADAS = "Respostas enviadas. O proprietário foi avisado.";
/**
 * Lote 34 (dúvida 3): a resposta já dada, com a frase de quem lê — e não com o rótulo do botão, que na tela do dono
 * pareceria dito por ele. Sem resposta (proposto), nada.
 */
export function textoRespostaDada(p: { papel: "dono" | "morador"; status: string | null | undefined; motivo?: string | null }): string {
  const quem = p.papel === "morador" ? "Você" : "O morador";
  if (p.status === "aceito") return `${quem} aceitou este desconto.`;
  if (p.status === "contestado") return `${quem} contestou este desconto: ${p.motivo ?? ""}`;
  return "";
}

// ——— lote 25 (10.8) ———

/** Texto 1: a resposta que chega depois do fim da janela (com ou sem retirada). {contestarAte} com o dia e a hora. */
export function msgRespostaForaDoPrazo(p: { contestarAte: Date }): string {
  return `O prazo para responder aos descontos terminou no dia ${horaAnunciada(p.contestarAte)}. Os itens sem resposta passaram a valer como aceitos.`;
}
export const ROTULO_RETIRAR = "Retirar este desconto";
export function textoConfirmarRetirada(p: { valor: number; tipo: string; comodo: string }): string {
  return `Retirar o desconto de ${brl(p.valor)} (${p.tipo}, ${p.comodo})? Ele sai da conta da caução, e isso não se desfaz.`;
}
export const BOTOES_DA_RETIRADA = ["Retirar", "Manter"] as const;
export const TEXTO_DESCONTO_RETIRADO = "Desconto retirado. O morador foi avisado.";
/** O item, depois de retirado, para os dois e no dossiê: o valor riscado e esta linha, com o dia de Brasília. */
export function linhaRetiradoEm(p: { data: string }): string {
  return `Retirado pelo proprietário em ${diaBR(diaDeBrasilia(p.data))}`;
}
/** Texto 3: a confirmação no último item, no lugar da do ponto 2. */
export function textoConfirmarUltimaRetirada(p: { caucao: number }): string {
  return `Este é o último desconto. Ao retirá-lo, a caução de ${brl(p.caucao)} fica liberada por inteiro, e isso não se desfaz.`;
}
/** O {motivo} novo da liberação integral, nas telas dos dois. */
export const MOTIVO_DESCONTOS_RETIRADOS = "O proprietário retirou todos os descontos.";
/** Texto 4: a recusa do envio com a lista mudada de outra forma (lote 26: só esse caso, I38). */
export const MSG_LISTA_MUDADA =
  "O proprietário retirou um desconto enquanto você respondia. Nada foi enviado ainda: a lista foi atualizada, e as suas respostas aos outros itens continuam marcadas. Confira e envie de novo.";

// ——— lote 26 (10.9) ———

/** No lugar do feito, quando o envio só diferia por itens retirados: um, ou alguns (a frase do plural, leitura 26). */
export function textoRespostasComRetirados(p: { retirados: readonly { valor: number; tipo: string; comodo: string }[] }): string {
  const fim = "As respostas aos outros itens foram gravadas, e o proprietário foi avisado.";
  if (p.retirados.length === 1) {
    const [i] = p.retirados;
    return `Respostas enviadas. Enquanto você respondia, o proprietário retirou o desconto de ${brl(i.valor)} (${i.tipo}, ${i.comodo}): a sua resposta a ele não conta, porque ele saiu da caução. ${fim}`;
  }
  const soma = Math.round(p.retirados.reduce((s, i) => s + Number(i.valor), 0) * 100) / 100;
  return `Respostas enviadas. Enquanto você respondia, o proprietário retirou ${p.retirados.length} descontos, somando ${brl(soma)}: as suas respostas a eles não contam, porque eles saíram da caução. ${fim}`;
}
/** Todos os itens retirados enquanto o morador respondia: nada se grava. */
export function textoTodosRetiradosNaResposta(p: { caucao: number }): string {
  return `Enquanto você respondia, o proprietário retirou todos os descontos: a caução de ${brl(p.caucao)} está liberada por inteiro. Não há mais nada a responder.`;
}

// ——— os avisos 6, 7, 8, 15 e 16 ———

/** Os assuntos dos avisos 6, 7, 8 e 15. O 16 usa o dos avisos 3 e 4, "Caução liberada por inteiro". */
export const ASSUNTOS_DA_RESPOSTA = {
  lembreteResposta: "Falta menos de 24 horas para responder aos descontos",
  respostasDoMorador: "O morador respondeu aos descontos",
  descontosValendo: "Descontos valendo",
  descontoRetirado: "Um desconto foi retirado",
} as const;
/** Aviso 6 (crítico): o lembrete ao morador, nas últimas 24 horas da resposta. */
export function textoLembreteResposta(p: { contestarAte: Date }): string {
  return `Faltam menos de 24 horas para você responder aos descontos da caução. Depois de ${horaAnunciada(p.contestarAte)}, os itens sem resposta valem como aceitos.`;
}
/** Aviso 7: as respostas, ao proprietário. A parte indiscutível só com contestação, e só quando passa de zero (3.8). */
export function textoRespostasDoMorador(p: { aceitos: number; contestados: number; contestado: number; indiscutivel: number }): string {
  const base = `O morador aceitou ${p.aceitos} e contestou ${p.contestados} ${plural(p.contestados, "desconto", "descontos")}.`;
  return p.contestados > 0 && p.indiscutivel > 0 ? `${base} Os contestados somam ${brl(p.contestado)}; a parte que ninguém discute, ${brl(p.indiscutivel)}, está liberada.` : base;
}
/** Aviso 8: o fim da janela sem envio, aos dois. */
export function textoDescontosValendo(p: { devolver: number; devolverAte: string }): string {
  return `O prazo de resposta terminou: os descontos valem. A devolução é de ${brl(p.devolver)}, até ${diaBR(p.devolverAte)}.`;
}
/** Aviso 15: um item retirado, ao morador (menos no último: aí sai só o 16). */
export function textoDescontoRetirado(p: { valor: number; tipo: string; comodo: string; pleiteado: number }): string {
  return `O proprietário retirou o desconto de ${brl(p.valor)} (${p.tipo}, ${p.comodo}). Os descontos que restam somam ${brl(p.pleiteado)}.`;
}
/** Aviso 16: todos os itens retirados, aos dois. */
export function textoLiberacaoRetirados(p: { caucao: number; devolverAte: string }): string {
  return `O proprietário retirou todos os descontos: a caução de ${brl(p.caucao)} está liberada por inteiro e deve ser devolvida até ${diaBR(p.devolverAte)}.`;
}

// ——— as recusas que o coordenador não escreveu ———

// PROPOSTA DE TEXTO: o segundo envio das respostas (I23).
export const MSG_JA_RESPONDIDO = "As suas respostas a estes descontos já foram enviadas e não podem ser mudadas.";
// PROPOSTA DE TEXTO: a ação indisponível (a chave desligada, a leitura falhou, ou o contrato sem parecer com desconto).
export const MSG_RESPOSTA_INDISPONIVEL = "A resposta aos descontos não está disponível agora.";
// PROPOSTA DE TEXTO: quem não é o morador do contrato.
export const MSG_SO_O_MORADOR = "Só o morador do contrato responde aos descontos.";
// PROPOSTA DE TEXTO: a gravação falhou.
export const MSG_RESPOSTAS_NAO_GRAVARAM = "Não foi possível enviar as respostas agora. Tente de novo.";
// PROPOSTA DE TEXTO: a retirada indisponível (a chave desligada, a leitura falhou, a caução já devolvida).
export const MSG_RETIRADA_INDISPONIVEL = "Não é possível retirar este desconto agora.";
// PROPOSTA DE TEXTO: quem não é o dono (I33).
export const MSG_SO_O_DONO_RETIRA = "Só o proprietário do imóvel retira um desconto.";
// PROPOSTA DE TEXTO: o item já retirado (I33).
export const MSG_JA_RETIRADO = "Este desconto já foi retirado.";
// PROPOSTA DE TEXTO: a gravação da retirada falhou.
export const MSG_RETIRADA_NAO_GRAVOU = "Não foi possível retirar o desconto agora. Tente de novo.";

// ——— a regra pura do envio, na ação (antes da função do banco) ———

export type Resposta = { id: string; resposta: "aceito" | "contestado"; motivo?: string | null };

/** Os itens que contam (não retirados): para as somas do aviso 7 e do aviso 8 e para a parte indiscutível. */
export const itensQueContam = <T extends { status: string }>(itens: readonly T[]): T[] => itens.filter((i) => i.status !== "retirado");

// ——— o que as telas mostram (puro; a leitura vive em src/lib/data/descontos-dados.ts) ———

export interface ItemDaTela {
  id: string;
  valor: number;
  /** O rótulo do tipo (TIPOS_DO_DESCONTO). */
  tipo: string;
  comodo: string;
  descricao?: string | null;
  status: string;
  /** A resposta que o item tinha antes de ser retirado (leitura 19). */
  statusAntes?: string | null;
  retiradoEm: string | null;
  contestacao?: string | null;
  fotoEntradaUrl?: string | null;
  fotoSaidaUrl?: string | null;
  comprovanteUrl?: string | null;
}
export interface DescontosView {
  contratoId?: string;
  papel: "dono" | "morador";
  caucao: number;
  /** A janela da resposta ainda corre (sem a hora do aviso, corre sempre: I27). */
  janelaAberta: boolean;
  /** {contestarAte}, a hora; null sem a hora do aviso. */
  contestarAte?: string | null;
  respondido: boolean;
  devolvida: boolean;
  /** E1261 PR 3 (F27; lote 28, ponto 6): depois do acordo ou do resultado, os descontos não mudam mais. */
  disputaEncerrada?: boolean;
  itens: ItemDaTela[];
}

/** O que a tela do morador mostra: o formulário, as respostas dadas, o prazo encerrado, ou a liberação pela retirada. */
export function oQueOMoradorVe(v: Pick<DescontosView, "janelaAberta" | "respondido" | "devolvida" | "itens">): "nada" | "responder" | "respondido" | "prazo_encerrado" | "liberado_por_retirada" {
  if (!v.itens.length) return "nada";
  if (!itensQueContam(v.itens).length) return "liberado_por_retirada";
  if (v.respondido || v.devolvida) return "respondido";
  return v.janelaAberta ? "responder" : "prazo_encerrado";
}

/** I33: só o dono, só o que ainda não foi retirado, até a caução ficar devolvida nos prazos. */
export function podeRetirar(v: Pick<DescontosView, "papel" | "devolvida" | "disputaEncerrada">, i: Pick<ItemDaTela, "status">): boolean {
  return v.papel === "dono" && !v.devolvida && !v.disputaEncerrada && i.status !== "retirado";
}

/** I32: a confirmação do último item que conta é a do ponto 3 do lote 25; as outras, a do ponto 2. */
export function confirmacaoDaRetirada(v: Pick<DescontosView, "caucao" | "itens">, i: Pick<ItemDaTela, "id" | "valor" | "tipo" | "comodo">): string {
  const restam = itensQueContam(v.itens).filter((x) => x.id !== i.id);
  return restam.length ? textoConfirmarRetirada({ valor: i.valor, tipo: i.tipo, comodo: i.comodo }) : textoConfirmarUltimaRetirada({ caucao: v.caucao });
}
