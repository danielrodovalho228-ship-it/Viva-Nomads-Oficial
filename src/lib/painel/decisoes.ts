/*
  "Hoje você tem N decisões" (Prompt 42, item 1) — PURO.

  A Visão geral abre com as decisões que esperam a pessoa, montadas SÓ com dados que já existem e com as regras que já
  existem (nada é decidido aqui de novo):
    • proposta → aguardandoVoce (listarPropostas, regra aguardandoResposta das propostas);
    • contrato → estadoDoContratoUnico(...).faltaVoce (fonte única do estado do contrato);
    • visita   → podeTransicionar(status, "confirmado", quem) (regras das visitas);
    • manutenção → prazoDaOrdem (prazo do proprietário; "vencido" = atrasada);
    • estadia  → decisoesDaEstadia (card do Prompt 32, a mesma lista da folha do 41);
    • candidatura nova → leads.status "new" (a mesma de Interessados);
    • documento reprovado → item "documento" da prontidão do rascunho (fonte única do anúncio);
    • pedido compatível (E1391) → pedidosNovosCompativeis (a mesma regra do sino do dono: avisado, ativo, sem resposta
      dele, não ignorado);
    • oferta de pedido (E1391) → ofertaAguardaMorador (a mesma condição do "Aceitar para conversa" de Meus pedidos).
  Cada linha é um LINK para a tela onde a decisão é tomada — nunca se decide aqui.
  Ordem: prazo mais próximo primeiro (vencidos no topo); sem prazo depois; empate pela prioridade do tipo.
  Roda: node --test src/lib/painel/decisoes.test.ts
*/
import { rotuloItem, type Nivel } from "../../config/niveis.ts";
import { textoQueda } from "../niveis/exibicao.ts";
import { destinoNivel } from "../niveis/destino-nivel.ts";
import { estadoDoContratoUnico, type LinhaEstadoContrato } from "../contrato-estado.ts";
import { podeTransicionar, formatarHorario, type StatusVisita } from "../visitas-video.ts";
import { prazoDaOrdem } from "../manutencao-solicitacoes.ts";
import { estadoSolucao } from "../manutencao-solucao.ts";
import { dataHoraBrasilia } from "../../config/atendimento.ts";
import type { SOPriority, SOStatus } from "../service-orders.ts";
import { textoVencimento } from "../propostas/regras.ts";
import { HREF_CONTRATO_DA_ESTADIA } from "../estadia/estadia.ts";
import type { DecisaoEstadia } from "../estadia/estadia.ts";
import type { Prontidao } from "../anuncio/prontidao.ts";
import { ofertaAguardaMorador } from "../pedidos/pedidos.ts";
import { chegaAosDonos, faltaConfirmar, PRAZO_CONFIRMAR_TELEFONE_DIAS, tituloFaltaConfirmar, type ChaveSms, type SituacaoContato } from "../pedidos/confirmacao.ts";
import { passoQueTravaOPedido } from "../perfil/passos-do-perfil.ts";

/** E176 (papel persiste): as visitas do dono abrem o lado do dono; a aba "Visitas" do morador mostra só as dele. */
export const HREF_VISITAS_DONO = "/dashboard/visitas?de=dono";

export type TipoDecisao =
  | "contrato"
  | "proposta"
  | "manutencao"
  | "estadia"
  | "visita"
  | "documento"
  | "candidatura"
  | "conforto"
  | "pedido"
  | "oferta"
  | "perfil";

/** Prioridade do tipo no empate (menor = antes). */
export const PRIORIDADE_TIPO: Record<TipoDecisao, number> = {
  contrato: 0,
  proposta: 1,
  manutencao: 2,
  estadia: 3,
  visita: 4,
  documento: 5,
  candidatura: 6,
  conforto: 3,
  pedido: 6,
  oferta: 6,
  // E1501: o passo do perfil que trava a porta do pedido — antes das ofertas, depois de contrato e proposta.
  perfil: 1,
};

export interface Decisao {
  id: string;
  tipo: TipoDecisao;
  /** Uma linha, com a coisa concreta ("Contraproposta de R$ 3.200 por mês para Studio Centro"). */
  texto: string;
  /** Tela onde a decisão é tomada. */
  href: string;
  /** Prazo (ISO) quando o dado tem um; null quando não tem. */
  prazo: string | null;
  /** Frase curta do prazo ("vence em 3 dias", "responder até …"); null sem prazo. */
  prazoTexto: string | null;
  /** O prazo já passou. */
  atrasada: boolean;
}

export interface PropostaParaDecisao {
  id: string;
  imovel: string;
  valorMensal: number;
  validaAte: string;
  papel: "owner" | "tenant";
  aguardandoVoce: boolean;
}

export interface ContratoParaDecisao extends LinhaEstadoContrato {
  id: string;
  imovel: string;
}

export interface VisitaParaDecisao {
  id: string;
  imovel: string;
  status: StatusVisita;
  modalidade: "video" | "presencial";
  horarios: string[];
  horarioProposto: string | null;
}

export interface ManutencaoParaDecisao {
  id: string;
  imovel: string;
  priority: SOPriority;
  status: SOStatus;
  openedAt: string;
  firstResponseAt?: string | null;
  // Prompt 59: prazo de solução (entra no painel só quando vence).
  provisoriaEm?: string | null;
  solucaoMarcadaEm?: string | null;
  resolvedAt?: string | null;
}

/** Prompt 59: anúncio publicado sem o padrão mínimo confirmado (prazo de adequação, D4). */
export interface ConfortoPrazoParaDecisao {
  propertyId: string;
  imovel: string;
  prazoAte: string;
  pausado: boolean;
}

/** Prompt 59: pendência do padrão mínimo (dono corrige; morador confirma a correção). */
export interface PendenciaParaDecisao {
  id: string;
  contratoId: string;
  imovel: string;
  chave: string;
  status: string;
  prazoAte: string;
  corrigidaEm?: string | null;
  confirmadaEm?: string | null;
}

export interface EstadiaParaDecisao {
  contratoId: string;
  imovel: string;
  decisoes: DecisaoEstadia[];
}

export interface CandidaturaParaDecisao {
  id: string;
  imovel: string;
  propertyId: string;
  status: string;
}

/** E1391 (D1): pedidos compatíveis novos do dono — o resultado de pedidosNovosCompativeis (a regra do sino). */
export interface PedidosCompativeisParaDecisao {
  total: number;
  recentes: { id: string; cidade: string; criadoEm: string }[];
}

/** E1391 (D2): uma oferta recebida num pedido do morador (respostas_pedido). */
export interface OfertaPedidoParaDecisao {
  id: string;
  imovel: string | null;
  status: string;
}

export interface RascunhoParaDecisao {
  id: string;
  titulo: string;
  prontidao: Prontidao | null;
}

export interface DadosDecisoes {
  propostas?: PropostaParaDecisao[];
  contratos?: ContratoParaDecisao[];
  visitas?: VisitaParaDecisao[];
  manutencoes?: ManutencaoParaDecisao[];
  estadias?: EstadiaParaDecisao[];
  candidaturas?: CandidaturaParaDecisao[];
  rascunho?: RascunhoParaDecisao | null;
  confortoPrazos?: ConfortoPrazoParaDecisao[];
  pendenciasDono?: PendenciaParaDecisao[];
  pendenciasMorador?: PendenciaParaDecisao[];
  /** Adendo 59.1: fotos de item de nível recusadas pelo atendimento (o item não conta até uma foto nova). */
  fotosNivelRecusadas?: { propertyId: string; imovel: string | null; chave: string; motivo: string | null; status?: string | null }[];
  /** Adendo 59.1, Parte A: o nível caiu por pendência aberta ("não confere" na entrada) — o que corrigir para voltar. */
  quedasNivel?: { propertyId: string; imovel: string | null; de: Nivel; para: Nivel; itens: string[]; contratoId: string | null; prazoAte: string | null }[];
  /** E1391 (D1): pedidos de moradia compatíveis à espera do dono. */
  pedidosCompativeis?: PedidosCompativeisParaDecisao | null;
  /** E1391 (D2): ofertas recebidas nos pedidos do morador. */
  ofertasPedido?: OfertaPedidoParaDecisao[];
  /** E1501: a porta do pedido de moradia ativo do morador (a mesma fonte de avisarCompativeisDoPedido). */
  portaDoPedido?: PortaDoPedidoParaDecisao | null;
}

/** E1501: o pedido ativo e os fatos da porta (situacaoDoInquilino + lerChaveSms). */
export interface PortaDoPedidoParaDecisao {
  pedidoId: string;
  criadoEm: string | null;
  situacao: SituacaoContato;
  sms: ChaveSms;
}

const rotuloConforto = (chave: string) => rotuloItem(chave);
const H48 = 48 * 3_600_000;

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const reais = (v: number) => BRL.format(v);
const nomeImovel = (t: string | null | undefined) => (t ?? "").trim() || "seu imóvel";

function comPrazo(prazo: string | null, agora: Date): { prazo: string | null; atrasada: boolean } {
  if (!prazo) return { prazo: null, atrasada: false };
  const t = new Date(prazo).getTime();
  if (!Number.isFinite(t)) return { prazo: null, atrasada: false };
  return { prazo: new Date(t).toISOString(), atrasada: t < agora.getTime() };
}

function propostas(d: DadosDecisoes, papel: "owner" | "tenant", agora: Date): Decisao[] {
  return (d.propostas ?? [])
    .filter((p) => p.papel === papel && p.aguardandoVoce)
    .map((p) => {
      const pz = comPrazo(p.validaAte, agora);
      const valor = Number.isFinite(p.valorMensal) && p.valorMensal > 0 ? ` de ${reais(p.valorMensal)} por mês` : "";
      return {
        id: `proposta-${p.id}`,
        tipo: "proposta" as const,
        texto: `${papel === "owner" ? "Contraproposta" : "Proposta"}${valor} para ${nomeImovel(p.imovel)}`,
        href: `/dashboard/propostas/${p.id}`,
        prazoTexto: pz.prazo ? textoVencimento(pz.prazo, agora) : null,
        ...pz,
      };
    });
}

function contratos(d: DadosDecisoes, papel: "proprietario" | "inquilino"): Decisao[] {
  return (d.contratos ?? [])
    .filter((c) => estadoDoContratoUnico(c, papel).faltaVoce)
    .map((c) => ({
      id: `contrato-${c.id}`,
      tipo: "contrato" as const,
      texto: `Contrato de ${nomeImovel(c.imovel)} aguarda sua assinatura`,
      href: `/dashboard/contratos/${c.id}`,
      prazo: null,
      prazoTexto: null,
      atrasada: false,
    }));
}

function estadias(d: DadosDecisoes): Decisao[] {
  return (d.estadias ?? []).flatMap((e) =>
    e.decisoes.map((x) => ({
      id: `estadia-${e.contratoId}-${x.id}`,
      tipo: "estadia" as const,
      texto: `${x.rotulo} — ${nomeImovel(e.imovel)}`,
      href: x.href,
      prazo: null,
      prazoTexto: null,
      atrasada: false,
    })),
  );
}

/** Decisões do PROPRIETÁRIO (a Visão geral no modo proprietário). */
export function decisoesDoProprietario(d: DadosDecisoes, agora: Date = new Date()): Decisao[] {
  const out: Decisao[] = [...contratos(d, "proprietario"), ...propostas(d, "owner", agora), ...estadias(d)];

  for (const o of d.manutencoes ?? []) {
    const p = prazoDaOrdem({ priority: o.priority, openedAt: o.openedAt, firstResponseAt: o.firstResponseAt ?? undefined, status: o.status }, agora);
    if (p.estado === "respondida") {
      // Prompt 59: respondida e ainda sem solução depois do prazo — entra como "fora do prazo de solução".
      const s = estadoSolucao({ priority: o.priority, openedAt: o.openedAt, status: o.status, provisoriaEm: o.provisoriaEm, solucaoMarcadaEm: o.solucaoMarcadaEm, resolvedAt: o.resolvedAt }, agora);
      if (s.estado === "vencido") {
        out.push({
          id: `manutencao-${o.id}`,
          tipo: "manutencao",
          texto: `Manutenção fora do prazo de solução em ${nomeImovel(o.imovel)}`,
          href: "/dashboard/solicitacoes",
          prazo: s.ate.toISOString(),
          prazoTexto: `Era para ${s.texto}`,
          atrasada: true,
        });
      }
      continue;
    }
    const atrasada = p.estado === "vencido";
    out.push({
      id: `manutencao-${o.id}`,
      tipo: "manutencao",
      texto: `${atrasada ? "Manutenção atrasada" : "Manutenção pedida"} em ${nomeImovel(o.imovel)}`,
      href: "/dashboard/solicitacoes",
      prazo: p.ate.toISOString(),
      prazoTexto: p.texto,
      atrasada,
    });
  }

  // Prompt 59: padrão mínimo de conforto (prazo de adequação e pendências da entrada).
  for (const c of d.confortoPrazos ?? []) {
    const pz = comPrazo(c.prazoAte, agora);
    out.push({
      id: `conforto-${c.propertyId}`,
      tipo: "conforto",
      // Prompt 59-A: o aviso de adequação numa frase só, com a data ("Confirme o padrão mínimo de X até 21/11/2026").
      texto: c.pausado
        ? `${nomeImovel(c.imovel)} saiu da busca: confirme o padrão mínimo`
        : `Confirme o padrão mínimo de ${nomeImovel(c.imovel)} até ${new Date(c.prazoAte).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`,
      href: `/dashboard/imoveis/${c.propertyId}/conforto`,
      prazoTexto: null,
      ...pz,
    });
  }
  for (const f of d.fotosNivelRecusadas ?? []) {
    out.push({
      id: `foto-nivel-${f.propertyId}-${f.chave}`,
      tipo: "conforto",
      texto: `Envie outra foto de "${rotuloItem(f.chave)}" em ${nomeImovel(f.imovel)}`,
      href: destinoNivel(f.propertyId, f.status),
      prazoTexto: f.motivo ? `Recusada: ${f.motivo}` : null,
      prazo: null,
      atrasada: false,
    });
  }
  // A queda de nível vem antes da pendência que a causou, e a substitui na lista (uma decisão, não duas).
  const causasDeQueda = new Set<string>();
  for (const q of d.quedasNivel ?? []) {
    for (const k of q.itens) causasDeQueda.add(`${q.contratoId}|${k}`);
    const pz = comPrazo(q.prazoAte, agora);
    out.push({
      id: `nivel-queda-${q.propertyId}`,
      tipo: "conforto",
      texto: textoQueda(nomeImovel(q.imovel), q, q.itens.map(rotuloItem)),
      // Queda de nível só acontece com anúncio publicado: sem contrato, a seção do nível na edição (E143).
      href: q.contratoId ? `/dashboard/contratos/${q.contratoId}#pendencias-conforto` : destinoNivel(q.propertyId, null),
      prazoTexto: q.prazoAte ? `Corrija até ${dataHoraBrasilia(new Date(q.prazoAte))}` : null,
      ...pz,
    });
  }
  for (const p of d.pendenciasDono ?? []) {
    if (p.status !== "aberta") continue;
    if (causasDeQueda.has(`${p.contratoId}|${p.chave}`)) continue;
    const pz = comPrazo(p.prazoAte, agora);
    out.push({
      id: `pendencia-${p.id}`,
      tipo: "conforto",
      texto: `Corrigir "${rotuloConforto(p.chave)}" em ${nomeImovel(p.imovel)}`,
      href: `/dashboard/contratos/${p.contratoId}#pendencias-conforto`,
      prazoTexto: `Até ${dataHoraBrasilia(new Date(p.prazoAte))}`,
      ...pz,
    });
  }

  for (const v of d.visitas ?? []) {
    if (!podeTransicionar(v.status, "confirmado", "dono")) continue;
    const futuros = v.horarios.map((h) => new Date(h).getTime()).filter((t) => Number.isFinite(t) && t > agora.getTime()).sort((a, b) => a - b);
    const primeiro = futuros.length ? new Date(futuros[0]).toISOString() : null;
    out.push({
      id: `visita-${v.id}`,
      tipo: "visita",
      texto: `Pedido de visita ${v.modalidade === "presencial" ? "presencial" : "por vídeo"} para ${nomeImovel(v.imovel)}`,
      href: HREF_VISITAS_DONO,
      prazo: primeiro,
      prazoTexto: primeiro ? `1º horário: ${formatarHorario(primeiro)}` : null,
      atrasada: false,
    });
  }

  const r = d.rascunho;
  const doc = r?.prontidao?.obrigatorios.find((i) => i.key === "documento");
  if (r && doc && !doc.ok && /^reprovado/.test(doc.detalhe ?? "")) {
    out.push({
      id: `documento-${r.id}`,
      tipo: "documento",
      texto: `Documento de ${nomeImovel(r.titulo)} reprovado — envie de novo`,
      href: `/dashboard/imoveis/novo?draft=${encodeURIComponent(r.id)}&etapa=${doc.etapa}`,
      prazo: null,
      prazoTexto: null,
      atrasada: false,
    });
  }

  // Candidaturas novas: uma linha por imóvel (várias no mesmo imóvel viram "3 candidaturas novas").
  const porImovel = new Map<string, { imovel: string; n: number }>();
  for (const c of d.candidaturas ?? []) {
    if (c.status !== "new") continue;
    const atual = porImovel.get(c.propertyId) ?? { imovel: c.imovel, n: 0 };
    porImovel.set(c.propertyId, { imovel: atual.imovel, n: atual.n + 1 });
  }
  for (const [propertyId, { imovel, n }] of porImovel) {
    out.push({
      id: `candidatura-${propertyId}`,
      tipo: "candidatura",
      texto: n === 1 ? `Nova candidatura para ${nomeImovel(imovel)}` : `${n} candidaturas novas para ${nomeImovel(imovel)}`,
      href: "/dashboard/leads",
      prazo: null,
      prazoTexto: null,
      atrasada: false,
    });
  }

  // E1391 (D1): pedidos compatíveis novos — uma linha só (com o número quando são vários), para o mural.
  const pc = d.pedidosCompativeis;
  if (pc && pc.total > 0) {
    const cidade = pc.recentes[0]?.cidade?.trim();
    out.push({
      id: "pedidos-compativeis",
      tipo: "pedido",
      texto:
        pc.total === 1
          ? `Pedido de moradia compatível com o seu imóvel${cidade ? ` em ${cidade}` : ""}`
          : `${pc.total} pedidos de moradia compatíveis com os seus imóveis`,
      href: "/dashboard/pedidos-cidade",
      prazo: null,
      prazoTexto: null,
      atrasada: false,
    });
  }

  return ordenarDecisoes(out);
}

/** Decisões do MORADOR (a Visão geral no modo inquilino). */
export function decisoesDoMorador(d: DadosDecisoes, agora: Date = new Date()): Decisao[] {
  const out: Decisao[] = [...contratos(d, "inquilino"), ...propostas(d, "tenant", agora), ...estadias(d)];
  // E1391 (D2): cada oferta recebida que ainda espera aceite ou recusa.
  for (const o of d.ofertasPedido ?? []) {
    if (!ofertaAguardaMorador(o.status)) continue;
    out.push({
      id: `oferta-${o.id}`,
      tipo: "oferta",
      texto: `Oferta de ${(o.imovel ?? "").trim() || "um imóvel"} para o seu pedido de moradia`,
      href: "/dashboard/pedidos",
      prazo: null,
      prazoTexto: null,
      atrasada: false,
    });
  }
  // E1501 (decisão de 15/12): o passo do perfil que trava a porta do pedido é uma decisão do Início, com o link do passo no
  // Perfil. A regra é a da porta (faltaConfirmar / chegaAosDonos); na graça dos 7 dias, o prazo é o fim da graça.
  const porta = d.portaDoPedido;
  if (porta) {
    const falta = faltaConfirmar(porta.situacao, porta.sms);
    const acao = passoQueTravaOPedido(falta);
    if (acao) {
      const naGraca = chegaAosDonos(porta.situacao, porta.sms, porta.criadoEm, agora) && !!porta.sms.ligadaEm;
      const ate = naGraca ? new Date(Date.parse(porta.sms.ligadaEm!) + PRAZO_CONFIRMAR_TELEFONE_DIAS * 86_400_000) : null;
      out.push({
        id: `perfil-pedido-${porta.pedidoId}`,
        tipo: "perfil",
        texto: tituloFaltaConfirmar(falta),
        href: acao.href,
        prazo: ate ? ate.toISOString() : null,
        prazoTexto: ate ? `Até ${dataHoraBrasilia(ate)}` : null,
        atrasada: false,
      });
    }
  }
  // Prompt 59: o dono marcou um item do padrão mínimo como corrigido — confirme ou reabra em 48 h.
  for (const p of d.pendenciasMorador ?? []) {
    if (p.status !== "corrigida" || p.confirmadaEm || !p.corrigidaEm) continue;
    const ate = new Date(new Date(p.corrigidaEm).getTime() + H48);
    if (ate.getTime() <= agora.getTime()) continue;
    out.push({
      id: `pendencia-${p.id}`,
      tipo: "conforto",
      texto: `Confirme a correção de "${rotuloConforto(p.chave)}" em ${nomeImovel(p.imovel)}`,
      href: `${HREF_CONTRATO_DA_ESTADIA(p.contratoId)}#pendencias-conforto`,
      prazo: ate.toISOString(),
      prazoTexto: `Até ${dataHoraBrasilia(ate)}`,
      atrasada: false,
    });
  }
  for (const v of d.visitas ?? []) {
    if (!podeTransicionar(v.status, "confirmado", "morador")) continue;
    const pz = comPrazo(v.horarioProposto, agora);
    out.push({
      id: `visita-${v.id}`,
      tipo: "visita",
      texto: `Novo horário para a visita em ${nomeImovel(v.imovel)}`,
      href: "/dashboard/visitas",
      prazoTexto: pz.prazo ? `Horário proposto: ${formatarHorario(pz.prazo)}` : null,
      ...pz,
    });
  }
  return ordenarDecisoes(out);
}

/** Prazo mais próximo primeiro (vencidos no topo), sem prazo depois; empate pela prioridade do tipo e pelo texto. */
export function ordenarDecisoes(itens: Decisao[]): Decisao[] {
  const t = (d: Decisao) => (d.prazo ? new Date(d.prazo).getTime() : Number.POSITIVE_INFINITY);
  return [...itens].sort((a, b) => t(a) - t(b) || PRIORIDADE_TIPO[a.tipo] - PRIORIDADE_TIPO[b.tipo] || a.texto.localeCompare(b.texto, "pt-BR"));
}

/**
 * E1500: a decisão mais urgente é a PRIMEIRA da lista que já sai ordenada por ordenarDecisoes (prazo mais próximo pelo
 * instante, vencidas no topo). Sem regra nova e sem reordenar: a faixa do proprietário e o cartão do morador leem aqui.
 */
export function decisaoMaisUrgente<T>(decisoes: readonly T[]): T | null {
  return decisoes.length ? decisoes[0] : null;
}

/**
 * E1500, cura DU-1 da Pista 4 (15/12): que linhas da lista vêm destacadas. Com `destacarPrimeira`, só a mais urgente
 * (a primeira da fonte); sem ele (o resto recolhido), nenhuma. Nunca todas, nunca a última.
 */
export function destaquesDaLista<T>(decisoes: readonly T[], destacarPrimeira: boolean): boolean[] {
  const maisUrgente = destacarPrimeira ? decisaoMaisUrgente(decisoes) : null;
  return decisoes.map((d, i) => maisUrgente !== null && i === 0 && d === maisUrgente);
}

/**
 * E1500, cura DU-1/DU-2 da Pista 4 (15/12): a borda de cada linha de decisão — o único sinal visível do destaque (sem
 * texto novo). Destacada: forest no prazo, red-700 atrasada, e SEM hover que a troque (o hover:border-sage vencia o
 * destaque). As outras: sage-200, com o hover de sempre.
 */
export function bordaDaLinhaDecisao(urgente: boolean, atrasada: boolean): string {
  if (urgente) return atrasada ? "border-red-700" : "border-forest";
  return "border-sage-200 hover:border-sage";
}

/** Decisão com o rótulo do papel em que ela é tomada (Prompt 43: o Início junta os papéis ativos). */
export type DecisaoDoPapel = Decisao & { papel: "proprietario" | "morador" };

/**
 * Prompt 43 (conta única): o Início junta as decisões de todos os papéis ativos, cada uma com o rótulo do papel, na
 * mesma ordem de sempre (prazo mais próximo primeiro). Uma decisão que apareça nos dois papéis (mesmo id) entra uma vez.
 */
export function juntarDecisoes(doDono: Decisao[], doMorador: Decisao[]): DecisaoDoPapel[] {
  const vistos = new Set<string>();
  const todas: DecisaoDoPapel[] = [];
  for (const [lista, papel] of [[doDono, "proprietario"], [doMorador, "morador"]] as const) {
    for (const d of lista) {
      if (vistos.has(d.id)) continue;
      vistos.add(d.id);
      todas.push({ ...d, papel });
    }
  }
  return ordenarDecisoes(todas) as DecisaoDoPapel[];
}

/** O título da Visão geral: "Hoje você tem 1 decisão" / "… N decisões" / "Nada pede sua decisão hoje". */
export function tituloDecisoes(n: number): string {
  if (n <= 0) return "Nada pede sua decisão hoje";
  return n === 1 ? "Hoje você tem 1 decisão" : `Hoje você tem ${n} decisões`;
}
