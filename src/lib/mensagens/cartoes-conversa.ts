/*
  Mensagens, fatia 1 (mockups aprovados pelo Daniel, 12/12: mensagens-sequencia-completa-celular.html, telas 5, 6, 12 e
  13) — os cartões dentro da conversa. PURO: o servidor lê (cartoesDaConversa) e esta regra monta o que a tela mostra.
  - Pedido fixo no topo: período, pessoas e o motivo SÓ quando partilhado (a leitura do cartão do interessado,
    motivoParaDono: saúde nunca vira diagnóstico).
  - Cartão da proposta: a versão VIGENTE (a de número maior); numa contraproposta, o "Era" da versão anterior fica
    dentro do mesmo cartão. As contas são as da proposta (calcularTotais, caucaoDaProposta): nada é recalculado aqui.
  - Ficha "Sobre esta conversa": a mesma para os dois lados, só com o que passou pelos cartões (pedido e proposta).
  Os textos não presumem o género de ninguém (o nome entra como "de Marina").
*/
import { MAX_VERSOES, calcularTotais, diasDosTermos, estaAberta, type StatusProposta, type TermosProposta } from "../propostas/regras.ts";
import { caucaoDaProposta } from "../propostas/caucao-da-proposta.ts";
import { motivoParaDono } from "../pedidos/pedidos.ts";
import { diasDoPeriodo } from "../estadia/prazo-do-pedido.ts";

export type Lado = "dono" | "morador";
type Autor = "owner" | "tenant";

export interface LeadDaConversa {
  id: string;
  criadoEm: string;
  inicio: string | null;
  fim: string | null;
  ocupantes: number | null;
  /** A chave gravada no lead (motivo_estadia); vira rótulo só pela regra do dono. */
  motivo: string | null;
}

export interface VersaoDaConversa {
  versao: number;
  autor: Autor;
  termos: TermosProposta;
  pessoas: number | null;
}

export interface PropostaDaConversa {
  id: string;
  numero: string;
  status: StatusProposta;
  versoes: VersaoDaConversa[];
}

/** O que o servidor devolve para a conversa (cartoesDaConversa). */
export interface DadosDosCartoes {
  lado: Lado;
  imovel: { titulo: string; cidade: string | null };
  pedido: LeadDaConversa | null;
  proposta: PropostaDaConversa | null;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})/;

function partes(iso: string | null | undefined): { a: number; m: number; d: number } | null {
  const x = ISO.exec(String(iso ?? ""));
  return x ? { a: Number(x[1]), m: Number(x[2]), d: Number(x[3]) } : null;
}
/** "10 de dezembro" (sem fuso: a data do calendário). */
function porExtenso(iso: string | null | undefined): string | null {
  const p = partes(iso);
  return p ? `${p.d} de ${MESES[p.m - 1]}` : null;
}
/** "10/12". */
function curta(iso: string | null | undefined): string | null {
  const p = partes(iso);
  return p ? `${String(p.d).padStart(2, "0")}/${String(p.m).padStart(2, "0")}` : null;
}
/** A data do calendário `dias` depois de `iso` (sem fuso). */
function somarDias(iso: string, dias: number): string | null {
  const p = partes(iso);
  if (!p) return null;
  return new Date(Date.UTC(p.a, p.m - 1, p.d + dias, 12)).toISOString().slice(0, 10);
}
/** "4 meses" em meses cheios de 30 dias; fora disso, "45 dias". */
function duracao(dias: number): string {
  if (dias > 0 && dias % 30 === 0) return dias === 30 ? "1 mês" : `${dias / 30} meses`;
  return dias === 1 ? "1 dia" : `${dias} dias`;
}
function reais(v: number): string {
  return `R$ ${Math.round(v).toLocaleString("pt-BR")}`;
}
function pessoas(n: number | null | undefined): string | null {
  if (!n || n < 1) return null;
  return n === 1 ? "1 pessoa" : `${n} pessoas`;
}
function motivoPartilhado(chave: string | null): string | null {
  return motivoParaDono(chave) || null;
}

// ── A conversa de onde vêm os cartões ────────────────────────────────────────────────────────────────────────────────

/**
 * Pista 3 (K1): os cartões guardam de que conversa (imóvel + pessoa) vieram. Trocar de conversa nunca mostra os da
 * anterior — nem enquanto a resposta nova não chega: dados de outra chave, ou sem chave, dão nada.
 */
export function dadosDaConversaAtual<T>(carregado: { chave: string; dados: T | null } | null, chave: string | null): T | null {
  if (!chave || !carregado || carregado.chave !== chave) return null;
  return carregado.dados;
}

// ── Pedido fixo (tela 5) ─────────────────────────────────────────────────────────────────────────────────────────────

export interface PedidoFixo {
  titulo: string;
  periodo: string | null;
  detalhes: string[];
  motivo: string | null;
  href: string;
}

function periodoDoLead(l: LeadDaConversa): string | null {
  const de = porExtenso(l.inicio);
  if (!de) return null;
  const ate = porExtenso(l.fim);
  const dias = diasDoPeriodo(l.inicio, l.fim);
  if (!ate || dias === null || dias <= 0) return `A partir de ${de}`;
  return `${de} a ${ate} · ${duracao(dias)}`;
}

export function montarPedidoFixo(l: LeadDaConversa, lado: Lado): PedidoFixo {
  const p = pessoas(l.ocupantes);
  return {
    titulo: lado === "morador" ? "O seu pedido" : "O pedido",
    periodo: periodoDoLead(l),
    detalhes: p ? [p] : [],
    motivo: motivoPartilhado(l.motivo),
    href: lado === "morador" ? `/dashboard/candidaturas#candidatura-${l.id}` : `/dashboard/leads/${l.id}`,
  };
}

// ── Cartão da proposta e contraproposta (telas 6 e 12) ───────────────────────────────────────────────────────────────

export interface CartaoProposta {
  id: string;
  rotulo: string;
  contraproposta: boolean;
  linhas: { rotulo: string; valor: string }[];
  nota: string;
  /** A resposta é minha (proposta aberta e a versão vigente é do outro lado). */
  minhaVez: boolean;
  /** Tela 12: a contraproposta vigente é minha e ainda não teve resposta — posso retirá-la. */
  podeRetirar: boolean;
  href: string;
}

const autorDoLado = (lado: Lado): Autor => (lado === "dono" ? "owner" : "tenant");

function ordenadas(p: PropostaDaConversa): VersaoDaConversa[] {
  return [...p.versoes].sort((a, b) => a.versao - b.versao);
}

function periodoDaVersao(t: TermosProposta, comDuracao: boolean): string | null {
  const dias = diasDosTermos(t);
  const de = curta(t.dataEntrada);
  const saida = somarDias(t.dataEntrada, dias);
  if (!de || !saida) return null;
  return `${de} a ${curta(saida)}${comDuracao ? ` · ${duracao(dias)}` : ""}`;
}

const DESFECHO: Record<Exclude<StatusProposta, "enviada" | "vista" | "contraproposta">, string> = {
  aceita: "Proposta aceita.",
  recusada: "Proposta recusada.",
  expirada: "O prazo da proposta acabou.",
  em_contrato: "Proposta aceita · contrato em preparação.",
  contrato_assinado: "Contrato assinado.",
};

export function montarCartaoProposta(p: PropostaDaConversa, lado: Lado, nomeOutro: string): CartaoProposta | null {
  const vs = ordenadas(p);
  // Pista 3 (S9): proposta sem versões não tem o que mostrar — nunca rebenta a conversa.
  if (vs.length === 0) return null;
  const atual = vs[vs.length - 1];
  const anterior = vs.length > 1 ? vs[vs.length - 2] : null;
  const eu = autorDoLado(lado);
  const contra = !!anterior;
  const tot = calcularTotais(atual.termos);
  const linhas: { rotulo: string; valor: string }[] = [];
  const periodo = periodoDaVersao(atual.termos, contra);
  if (periodo) linhas.push({ rotulo: "Período", valor: periodo });
  linhas.push({ rotulo: "Total por mês", valor: reais(tot.totalMensal) });
  if (anterior) {
    const era = calcularTotais(anterior.termos);
    linhas.push({ rotulo: "Era", valor: `${reais(era.totalMensal)} por ${duracao(diasDosTermos(anterior.termos))}` });
  }
  if (Number(atual.termos.limpezaUnica) > 0) linhas.push({ rotulo: "Limpeza de preparo", valor: `${reais(atual.termos.limpezaUnica)} · uma vez` });
  const caucao = caucaoDaProposta(atual.termos, tot.valorMensal);
  if (caucao) linhas.push({ rotulo: "Caução", valor: reais(caucao.valor) });

  const aberta = estaAberta(p.status);
  const minhaVez = aberta && atual.autor !== eu;
  let nota: string;
  if (!aberta) nota = DESFECHO[p.status as keyof typeof DESFECHO] ?? "";
  else if (minhaVez) nota = "Aguardando a sua resposta.";
  else {
    const proximo = atual.versao >= MAX_VERSOES ? " Agora é aceitar ou recusar." : contra ? " Pode aceitar ou fazer outra contraproposta." : "";
    nota = `Aguardando a resposta de ${nomeOutro}.${proximo}`;
  }
  return {
    id: p.id,
    rotulo: !contra ? `Proposta · ${p.numero}` : atual.autor === eu ? "Contraproposta · a sua oferta" : `Contraproposta · oferta de ${nomeOutro}`,
    contraproposta: contra,
    linhas,
    nota,
    minhaVez,
    // Tela 12 (decisão do Gerente sobre o #4602): quem fez a contraproposta retira-a enquanto a outra parte não respondeu.
    podeRetirar: aberta && p.status === "contraproposta" && contra && atual.autor === eu,
    href: `/dashboard/propostas/${p.id}`,
  };
}

// ── Ficha "Sobre esta conversa" (tela 13) ────────────────────────────────────────────────────────────────────────────

export interface FichaDaConversa {
  imovel: string[];
  passos: { rotulo: string; estado: string }[];
  combinado: string[];
}

function estadoDaProposta(p: PropostaDaConversa | null): string {
  if (!p) return "Ainda não";
  if (estaAberta(p.status)) return p.versoes.length > 1 ? "Em negociação" : "Enviada";
  if (p.status === "recusada") return "Recusada";
  if (p.status === "expirada") return "Expirada";
  return "Aceita";
}

function estadoDoContrato(p: PropostaDaConversa | null, contratoFechado: boolean): string {
  if (contratoFechado || p?.status === "contrato_assinado") return "Assinado";
  if (p?.status === "aceita" || p?.status === "em_contrato") return "Em preparação";
  return "Ainda não";
}

export function montarFicha(d: DadosDosCartoes, o: { nomeOutro: string; contratoFechado: boolean }): FichaDaConversa {
  const imovel = [[d.imovel.titulo, d.imovel.cidade].filter(Boolean).join(", "), d.lado === "dono" ? "O seu anúncio" : `Anúncio de ${o.nomeOutro}`];
  const enviado = d.pedido ? curta(d.pedido.criadoEm) : null;
  const passos = [
    { rotulo: "Pedido", estado: d.pedido ? (enviado ? `Enviado em ${enviado}` : "Enviado") : "Sem pedido" },
    { rotulo: "Proposta", estado: estadoDaProposta(d.proposta) },
    { rotulo: "Contrato", estado: estadoDoContrato(d.proposta, o.contratoFechado) },
  ];
  const combinado: string[] = [];
  if (d.pedido) {
    const per = periodoDoLead(d.pedido);
    if (per) combinado.push(per);
    const mot = motivoPartilhado(d.pedido.motivo);
    const linha = [pessoas(d.pedido.ocupantes), mot ? `motivo: ${mot}` : null].filter(Boolean).join(" · ");
    if (linha) combinado.push(linha);
  }
  if (d.proposta && d.proposta.versoes.length > 0) {
    const vs = ordenadas(d.proposta);
    const atual = vs[vs.length - 1];
    const per = periodoDaVersao(atual.termos, true);
    const tot = calcularTotais(atual.termos);
    combinado.push(`Proposta ${d.proposta.numero}, rodada ${atual.versao}: ${[per, `${reais(tot.totalMensal)} por mês`].filter(Boolean).join(" · ")}`);
  }
  return { imovel, passos, combinado };
}
