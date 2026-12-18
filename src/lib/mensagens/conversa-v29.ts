/*
  §29 Mensagens, fatia 2 — a conversa nova (mockup mensagens-sequencia-completa-celular-17-12, telas 7, 9 e 14).
  As telas 3, 4 e 10 estão no #4612 e as 11 e 15 no #4615 (a pista das Mensagens, em pausa); as 5, 6, 12 e 13 já
  estão na main (cartoes-conversa). Aqui ficam só as regras e os textos destas três telas e da moldura comum da conversa.
  Os textos são os do mockup, por constante; o nome e as datas vêm da conversa. PURO (node --test).
*/
import { DIAS_PRAZO_AVALIACAO } from "../avaliacoes.ts";
import { DIAS, diaEm, diasAtras } from "./lista-v29.ts";

export interface AcaoV29 {
  rotulo: string;
  href: string;
}

export type ItemDoFio =
  | { tipo: "bolha"; id: string; lado: "minha" | "dele"; texto: string; hora: string }
  | { tipo: "linha"; id: string; texto: string }
  | { tipo: "cartao"; id: string; titulo: string; texto: string; acao: AcaoV29; acaoSecundaria?: AcaoV29 };

export interface PinoV29 {
  rotulo: string;
  linha: string;
  texto: string;
  acao: AcaoV29;
}

export const TEXTOS_CONVERSA_V29 = {
  voltar: "← Voltar",
  estadiaEmCurso: "Estadia em curso",
  textoDoChamado: "Para problemas na casa, abra um chamado: ele tem prazo de resposta e fica tudo tratado por escrito.",
  abrirChamado: "Abrir um chamado",
  perguntaFechada: "Pergunta fechada sem resposta",
  linhaPerguntaFechada: "O prazo de resposta passou e a pergunta foi fechada",
  textoSemResposta:
    "Pode acontecer: férias, casa já tratada, ou ele só responde a pedidos completos. Um pedido tem tudo o que ele precisa para decidir e costuma ter resposta mais rápida.",
  enviarPedido: "Enviar um pedido",
  verParecidas: "Ver casas parecidas",
  avalieEstadia: "Avalie a sua estadia",
  avaliarAgora: "Avaliar agora",
  conversaEncerrada: "Esta conversa foi encerrada",
  notaEncerrada: "As mensagens ficam guardadas e ligadas aos documentos do contrato.",
} as const;

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;

const hm = (x: { hora: number; minuto: number }) => `${x.hora}:${String(x.minuto).padStart(2, "0")}`;

/** A hora de cada bolha (fuso de Brasília): "9:12" hoje; "ontem, 18:30"; "ter, 15:40" na semana; "10/04, 11:20" antes. */
export function horaDaBolhaV29(iso: string | null | undefined, agora: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const m = diaEm(d);
  const h = diaEm(agora);
  const dias = diasAtras(m, h);
  if (dias <= 0) return hm(m);
  if (dias === 1) return `ontem, ${hm(m)}`;
  if (dias < 7) return `${DIAS[new Date(Date.UTC(m.ano, m.mes - 1, m.dia)).getUTCDay()]}, ${hm(m)}`;
  const dm = `${String(m.dia).padStart(2, "0")}/${String(m.mes).padStart(2, "0")}`;
  return `${m.ano === h.ano ? dm : `${dm}/${m.ano}`}, ${hm(m)}`;
}

/** A linha do dia no meio da conversa: "Hoje, 9:12 · …", "Ontem · …"; antes, "10/12 · …"; sem data, só o texto. */
export function linhaDoDia(iso: string | null | undefined, texto: string, agora: Date = new Date()): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return texto;
  const m = diaEm(d);
  const dias = diasAtras(m, diaEm(agora));
  const quando = dias <= 0 ? `Hoje, ${hm(m)}` : dias === 1 ? "Ontem" : `${String(m.dia).padStart(2, "0")}/${String(m.mes).padStart(2, "0")}`;
  return `${quando} · ${texto}`;
}

/** "2027-04-10" → "10 de abril" (a data civil, sem fuso). */
export function dataLonga(dataIso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dataIso ?? "");
  if (!m) return "";
  const mes = MESES[Number(m[2]) - 1];
  return mes ? `${Number(m[3])} de ${mes}` : "";
}

export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] ?? "";
}

/** Tela 7: o pino da estadia em curso, no topo da conversa. Sem código do contrato, a linha não inventa um. */
export function pinoDaEstadia(e: { fim: string; codigo: string | null | undefined }): { rotulo: string; linha: string; texto: string; acao: string } {
  const ate = `Até ${dataLonga(e.fim)}`;
  return {
    rotulo: TEXTOS_CONVERSA_V29.estadiaEmCurso,
    linha: e.codigo ? `${ate} · Contrato ${e.codigo}` : ate,
    texto: TEXTOS_CONVERSA_V29.textoDoChamado,
    acao: TEXTOS_CONVERSA_V29.abrirChamado,
  };
}

/** Telas 9 e 14: a pílula do estado da conversa, debaixo do nome. Sem estado, nenhuma. */
export function pilulaDaConversa(e: { estadiaTerminadaEm?: string | null; perguntaFechadaSemResposta?: boolean }): string | null {
  if (e.estadiaTerminadaEm) return `Estadia terminada em ${dataLonga(e.estadiaTerminadaEm)}`;
  if (e.perguntaFechadaSemResposta) return TEXTOS_CONVERSA_V29.perguntaFechada;
  return null;
}

/** Tela 9: o cartão da avaliação, com o prazo da regra (DIAS_PRAZO_AVALIACAO, o mesmo da migração 0089). */
export function avaliacaoDaEstadia(nomeDoDono: string): { titulo: string; texto: string; acao: string } {
  return {
    titulo: TEXTOS_CONVERSA_V29.avalieEstadia,
    texto: `Conte como foi morar na casa do ${primeiroNome(nomeDoDono)}. A sua avaliação aparece quando os dois avaliarem, ou em ${DIAS_PRAZO_AVALIACAO} dias.`,
    acao: TEXTOS_CONVERSA_V29.avaliarAgora,
  };
}

/** Tela 14: a pergunta que ficou sem resposta — a linha do meio e o cartão com o pedido e as casas parecidas. */
export function semRespostaDaPergunta(nomeDoDono: string): { linha: string; titulo: string; texto: string; acao: string; acaoSecundaria: string } {
  return {
    linha: TEXTOS_CONVERSA_V29.linhaPerguntaFechada,
    titulo: `O ${primeiroNome(nomeDoDono)} não respondeu`,
    texto: TEXTOS_CONVERSA_V29.textoSemResposta,
    acao: TEXTOS_CONVERSA_V29.enviarPedido,
    acaoSecundaria: TEXTOS_CONVERSA_V29.verParecidas,
  };
}

/** O campo de escrever: "Escrever ao Paulo…"; encerrada (tela 9), desligado e com a nota de baixo. */
export function compositorDaConversa(e: { nome: string; encerrada: boolean }): { placeholder: string; desligado: boolean; nota: string | null } {
  if (e.encerrada) return { placeholder: TEXTOS_CONVERSA_V29.conversaEncerrada, desligado: true, nota: TEXTOS_CONVERSA_V29.notaEncerrada };
  return { placeholder: `Escrever ao ${primeiroNome(e.nome)}…`, desligado: false, nota: null };
}
