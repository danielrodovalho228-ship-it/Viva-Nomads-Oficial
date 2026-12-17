/*
  E1418 F2 — a vida do pedido de moradia (PURO): a fase do pedido, o limite de 2 ativos, o resumo das telas "Pedido no
  ar", "O meu pedido", "Os meus pedidos", "Ainda sem respostas" e "Este pedido expirou", e os textos aprovados.
   - Os avisos são o modelo E1415, já em produção (não se redecide): sino na hora e e-mail no resumo das 9h para quem
     combina; mural sem aviso para quem quase combina.
   - Até 2 pedidos ativos; o pausado conta durante os primeiros 7 dias da pausa (pausar não abre vaga na hora).
   - Sem resposta: ativo há 7 dias ou mais e nenhuma resposta.
*/
import { MAX_PEDIDOS_ATIVOS, diasDesde } from "./pedidos.ts";

export const DIAS_SEM_RESPOSTA = 7;
export const DIAS_PAUSA_CONTA = 7;
const DIA_MS = 86_400_000;

/** E1418 conformidade (mockup …-desktop.html, d2): o cartão «Gerir o pedido» no computador. */
export const TEXTO_GERIR_PEDIDO =
  "Editar avisa outra vez só quem combina com a edição. Pausar tira o pedido do mural sem o apagar. Encerrar fecha o pedido e as conversas ficam guardadas.";

/** A linha «Publicado» do cartão do pedido (d2): Hoje, Ontem ou Há N dias. */
export function publicadoCurto(criadoEmISO: string, hojeISO: string): string {
  const d = diasDesde(criadoEmISO, hojeISO);
  return d === 0 ? "Hoje" : d === 1 ? "Ontem" : `Há ${d} dias`;
}

export const TEXTO_AVISOS_PUBLICADO =
  "Os proprietários com casas que combinam foram avisados no sino. O e-mail com o seu pedido entra no resumo das 9h. Quem quase combina vê o pedido no mural, sem aviso.";
export const TEXTO_O_QUE_ACONTECE =
  "Um proprietário interessado abre conversa consigo ou envia uma proposta. Tudo chega a Pedidos e a Mensagens, e a Viva avisa por notificação.";
export const TEXTO_EDITAR_AVISA =
  "Editar o orçamento ou as datas avisa só os proprietários que passam a combinar com a edição. Ninguém é avisado duas vezes do mesmo pedido.";
export const TEXTO_LIMITE = `Pode ter até ${MAX_PEDIDOS_ATIVOS} pedidos ativos ao mesmo tempo.`;
export const TEXTO_LIMITE_CHEIO = `Já tem ${MAX_PEDIDOS_ATIVOS} pedidos. Para publicar outro, encerre ou conclua um deles. Um pedido pausado conta nos primeiros ${DIAS_PAUSA_CONTA} dias da pausa.`;
export const TEXTO_SEM_RESPOSTA_FAZER =
  "Subir o orçamento ou alargar as datas costuma destravar respostas em poucos dias. Editar avisa só quem passa a combinar com a edição.";
export const TEXTO_SEM_RESPOSTA_CONTINUA =
  "O pedido continua ativo enquanto não o encerrar. A Viva volta a avisar se uma casa nova que combina entrar.";
export const TEXTO_EXPIRADO =
  "Quando a validade passa, o pedido fecha sozinho e sai do mural. As conversas que ele abriu ficam guardadas em Mensagens.";
export const TEXTO_PEDIR_DE_NOVO =
  "Pedir de novo abre um pedido novo, com os mesmos dados. Só muda as datas se quiser.";

export type FaseDoPedido =
  | "ativo"
  | "sem_resposta"
  | "pausado"
  | "expirado"
  | "concluido"
  | "fechado";

export function faseDoPedido(
  p: { status: string; criadoEm: string; respostas: number },
  hoje: Date,
): FaseDoPedido {
  if (p.status === "pausado") return "pausado";
  if (p.status === "expirado") return "expirado";
  if (p.status === "atendido") return "concluido";
  if (p.status !== "ativo") return "fechado";
  const dias = (hoje.getTime() - Date.parse(p.criadoEm)) / DIA_MS;
  return p.respostas === 0 && dias >= DIAS_SEM_RESPOSTA
    ? "sem_resposta"
    : "ativo";
}

/** Conta para o limite de 2: o ativo, e o pausado nos primeiros 7 dias da pausa. */
export function contaParaOLimite(
  p: { status: string; pausadoEm?: string | null },
  agora: Date,
): boolean {
  if (p.status === "ativo") return true;
  if (p.status !== "pausado" || !p.pausadoEm) return false;
  return agora.getTime() - Date.parse(p.pausadoEm) < DIAS_PAUSA_CONTA * DIA_MS;
}

export function podePublicarOutro(
  pedidos: readonly { status: string; pausadoEm?: string | null }[],
  agora: Date,
): boolean {
  return (
    pedidos.filter((p) => contaParaOLimite(p, agora)).length <
    MAX_PEDIDOS_ATIVOS
  );
}

const dm = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
const brl = (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`;

/** Fim do período: a entrada + N meses (o dia que não existe cai no último do mês). */
function fimDoPeriodo(inicioISO: string, meses: number): Date {
  const i = new Date(`${inicioISO.slice(0, 10)}T00:00:00Z`);
  const alvo = new Date(
    Date.UTC(i.getUTCFullYear(), i.getUTCMonth() + meses, 1),
  );
  const ultimo = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate();
  alvo.setUTCDate(Math.min(i.getUTCDate(), ultimo));
  return alvo;
}

export interface PedidoParaResumo {
  cidade: string;
  uf?: string | null;
  data_inicio: string;
  prazo_meses: number;
  orcamento_mensal: number;
  qtd_ocupantes: number;
  pets?: boolean | null;
  porte_pet?: string | null;
  criancas?: boolean | null;
}

export function resumoDoPedido(p: PedidoParaResumo): {
  cidade: string;
  periodo: string;
  ate: string;
  quemVai: string;
} {
  const n = Math.max(1, Math.floor(p.qtd_ocupantes || 1));
  const pessoas = p.criancas
    ? `${n} pessoas, com crianças`
    : `${n} ${n === 1 ? "adulto" : "adultos"}`;
  const pet = p.pets ? (p.porte_pet ? `pet ${p.porte_pet}` : "com pet") : null;
  const meses = Math.max(1, Math.floor(p.prazo_meses || 1));
  return {
    cidade: p.uf ? `${p.cidade} · ${p.uf}` : p.cidade,
    periodo: `${dm(new Date(`${p.data_inicio.slice(0, 10)}T00:00:00Z`))} a ${dm(fimDoPeriodo(p.data_inicio, meses))} · ${meses} ${meses === 1 ? "mês" : "meses"}`,
    ate: `${brl(p.orcamento_mensal)} por mês`,
    quemVai: pet ? `${pessoas} · ${pet}` : pessoas,
  };
}

export function textoRespostas(n: number): string {
  if (n <= 0) return "Ainda sem respostas.";
  return `${n} ${n === 1 ? "proprietário respondeu" : "proprietários responderam"}. As conversas estão em Mensagens, ligadas a este pedido.`;
}

/** A mediana do aluguel das casas da cidade: a do meio (com número par, a de baixo), só com preços válidos; sem casas, null. */
export function medianaDoAluguel(precos: readonly number[]): number | null {
  const v = precos.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
}

/** "O que costuma travar", pelos números da cidade (casas ativas e a mediana do aluguel); nunca a culpa da pessoa. */
export function textoDoTravao(i: {
  cidade: string;
  casas: number;
  mediana: number | null;
  orcamento: number;
}): string {
  const fecho = " Não é um erro seu: é o mercado desta procura.";
  if (i.casas === 0 || i.mediana == null)
    return `Em ${i.cidade}, ainda há poucas casas na Viva.${fecho}`;
  if (i.mediana > i.orcamento)
    return `Em ${i.cidade}, as casas pedem em média acima do seu orçamento.${fecho}`;
  return `Em ${i.cidade}, há casas dentro do seu orçamento, mas as suas datas ou o que pediu ainda não combinaram com nenhuma.${fecho}`;
}
