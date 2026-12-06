/*
  E637 — prazos da CAUÇÃO (desenho FECHADO pelo coordenador em 05/11/2026). PURO. ATRÁS DE TRAVA DESLIGADA
  (CAUCAO_PRAZOS_ATIVA) até o parecer da Dra. Beatriz.
   • parecer do dono = 7 dias CORRIDOS após o check-out;
   • silêncio no dia 7 → o sistema registra "liberação integral" e avisa os dois; a devolução integral vence no dia 30;
   • contestação do morador = 5 dias, item a item;
   • desconto só com prova (foto de entrada × saída lado a lado + valor + comprovante); desgaste natural NUNCA desconta;
   • dia 30 sem devolução → pendência no painel do dono + bloqueio de novos anúncios até regularizar;
   • a Viva NUNCA decide a disputa: entrega o dossiê em PDF e oferece acordo, vistoriador parceiro ou Juizado.
  Datas em AAAA-MM-DD (calendário de Brasília); "corridos" = calendário, sem pular fim de semana.
*/

import { PRAZO_REEMBOLSO_DIAS, addDiasCorridos, tetoExternoDevolucao } from "../caucao.ts";
import { disputaAberta, fimDoPrazoDeResposta } from "./devolucao-maquina.ts";
import { instanteBRT } from "../datas-brasilia.ts";

export const PRAZO_PARECER_DIAS = 7;
export const PRAZO_CONTESTACAO_DIAS = 5;
/** E707: os 30 dias são o TETO EXTERNO contado do check-out confirmado — o mesmo marco de lib/caucao.ts. */
export const PRAZO_DEVOLUCAO_DIAS = PRAZO_REEMBOLSO_DIAS;

/** E940: o dossiê da disputa (fragmento único — o artigo "Algo quebrou" da Ajuda usa o mesmo). */
export const DOSSIE_EM_PDF = "o dossiê em PDF (fotos de entrada e saída lado a lado, valores e comprovantes)";
export const TEXTO_VIVA_NAO_DECIDE = `A Viva não decide a disputa. Ela entrega ${DOSSIE_EM_PDF} e oferece as saídas: acordo entre as partes, vistoriador parceiro ou Juizado Especial.`;

export const SAIDAS_DA_DISPUTA = [
  { chave: "acordo", rotulo: "Acordo entre as partes" },
  { chave: "vistoriador_parceiro", rotulo: "Vistoriador parceiro" },
  { chave: "juizado", rotulo: "Juizado Especial" },
] as const;

/** Soma `n` dias corridos a uma data AAAA-MM-DD (UTC, sem fuso: a conta é de calendário). */
export const addDias = addDiasCorridos;

export function prazosDaSaida(saida: string): { parecerAte: string; devolucaoAte: string } {
  return { parecerAte: addDias(saida, PRAZO_PARECER_DIAS), devolucaoAte: tetoExternoDevolucao(saida) };
}

/** O que PODE virar desconto. Desgaste natural não está na lista, de propósito: nunca desconta. */
export const CATEGORIAS_DE_DESCONTO = ["dano", "sujeira_excessiva", "item_faltando"] as const;

export interface ItemDesconto {
  id: string;
  valor: number;
  categoria: string;
  comodo: string;
  fotoEntrada: string | null;
  fotoSaida: string | null;
  comprovante: string | null;
  /** E1261 PR 2 (lote 31): "retirado" pelo dono — sai das quatro contas da regra, e a resposta anterior fica guardada à parte. */
  status: "proposto" | "aceito" | "contestado" | "retirado";
  /** Quando o dono o retirou (só no retirado). */
  retiradoEm?: string | null;
}

/** Desconto só com prova: valor, foto de entrada e de saída (lado a lado) e comprovante. Desgaste natural nunca. */
export function descontoValido(i: Pick<ItemDesconto, "valor" | "categoria" | "comodo" | "fotoEntrada" | "fotoSaida" | "comprovante">): { ok: true } | { ok: false; motivo: string } {
  if (i.categoria === "desgaste_natural") return { ok: false, motivo: "Desgaste natural nunca desconta da caução." };
  if (!(CATEGORIAS_DE_DESCONTO as readonly string[]).includes(i.categoria)) return { ok: false, motivo: "Escolha o tipo do problema: dano, sujeira excessiva ou item faltando." };
  if (!i.comodo?.trim()) return { ok: false, motivo: "Diga em qual cômodo está o problema." };
  if (!(Number(i.valor) > 0)) return { ok: false, motivo: "Informe o valor do desconto." };
  if (!i.fotoEntrada) return { ok: false, motivo: "Falta a foto de entrada, para ver lado a lado." };
  if (!i.fotoSaida) return { ok: false, motivo: "Falta a foto de saída, para ver lado a lado." };
  if (!i.comprovante) return { ok: false, motivo: "Falta o comprovante do valor (orçamento ou nota)." };
  return { ok: true };
}

export interface FatosPrazo {
  /** Dia do check-out (último dia do último bloco). */
  saida: string;
  /** Quando o dono deu o parecer (AAAA-MM-DD), se deu. */
  parecerEm: string | null;
  descontos: readonly ItemDesconto[];
  /** Quando a devolução foi feita e confirmada, se foi. */
  devolvidaEm: string | null;
  hoje: string;
  /**
   * E1261 PR 2 (ORDEM-DUET 1328, o relógio único): a hora do aviso do parecer (caucao_prazos.aviso_parecer_em). A janela da
   * resposta é ela mais 5 vezes 24 horas (fimDoPrazoDeResposta, do E1248). Sem ela, o prazo não corre (I27).
   */
  avisoParecerEm?: string | null;
  /** A hora de agora, para a janela; sem ela, o meio-dia de Brasília de `hoje`. */
  agora?: Date;
  /** E707: valor da caução, para calcular a parte indiscutível (sem ele, nada é calculado). */
  caucao?: number;
  /** E1248: dias suspensos pelas disputas decididas (diasDeSuspensao); empurram o dia 30. */
  suspensaoDias?: number;
  /**
   * ORDEM-DUET 1379: o contrato do regime antigo (sem a marca do aviso da foto) NÃO entra no silêncio do dia 7 — nem
   * liberação, nem aviso. O teto dos 30 dias continua a valer: a pendência nasce do dia 31, sem passar pela liberação.
   */
  regimeAntigo?: boolean;
  /**
   * E1261 PR 4 (PRONTIDAO-E1261-PR4-v4, 3.4): no regime dos itens, o devido agora (devidoAgora). Com ele, a pendência segue-o:
   * nasce depois do dia 30 empurrado se há valor a devolver agora — também com a disputa aberta ou arquivada (a parte
   * indiscutível) e depois do acordo (o que falta) — e não nasce com zero. Ausente: a regra de antes.
   */
  devidoAgora?: number | null;
}

export type ChavePrazo = "aguardando_parecer" | "liberacao_integral" | "em_contestacao" | "desconto_valendo" | "em_disputa" | "devolvida";

export interface EstadoPrazos {
  chave: ChavePrazo;
  /** Como a liberação integral nasceu (só em liberacao_integral). E1261 PR 2: o terceiro, todos os itens retirados (lote 25). */
  motivo: "silencio" | "parecer_sem_desconto" | "descontos_retirados" | null;
  /** Até quando o dono precisa dar o parecer / o morador precisa contestar / a devolução precisa sair. */
  parecerAte: string;
  contestarAte: string | null;
  devolverAte: string;
  /** O sistema acabou de entrar em liberação integral: avisa os dois (uma vez). */
  avisarOsDois: boolean;
  /** Passou do dia 30 sem devolução: pendência no painel do dono e bloqueio de novos anúncios. */
  pendenciaDevolucao: boolean;
  /** E707 (a): teto externo (30 dias do check-out confirmado). Igual a `devolverAte`. */
  tetoExterno: string;
  /** E707 (a): liberação integral (silêncio no 7º dia ou parecer sem desconto) = devolução devida de imediato. */
  devolucaoDevida: boolean;
  /** Desde quando a devolução é devida (AAAA-MM-DD), se já é. */
  devidaDesde: string | null;
  /**
   * E707 (c): ao fim da janela de contestação, a parte que ninguém discute é liberada mesmo com disputa no resto. E1261 PR 2:
   * `desde` é uma hora (o fim da janela, ou a hora em que todos responderam), como {contestarAte}.
   */
  liberarParteIndiscutivel: { valor: number; desde: string } | null;
  /** Sempre falso: a Viva nunca decide a disputa. */
  vivaDecide: false;
}

/** E707 (c) — o que sobra da caução depois de tudo o que o dono pleiteia (aceito, proposto ou contestado). Nunca negativo. */
export function parteIndiscutivel<T extends { valor: number }>(caucao: number, descontos: readonly T[]): number {
  const pleiteado = descontos.reduce((s, d) => s + Math.max(0, Number(d.valor) || 0), 0);
  return Math.max(0, Math.round((caucao - pleiteado) * 100) / 100);
}

export function estadoDosPrazos(f: FatosPrazo): EstadoPrazos {
  const e = estadoDosPrazosSemODevido(f);
  if (f.devidoAgora == null || f.regimeAntigo) return e;
  if (e.chave !== "liberacao_integral" && e.chave !== "desconto_valendo" && e.chave !== "em_disputa") return e;
  const atrasada = f.hoje > e.devolverAte && !f.devolvidaEm;
  return { ...e, pendenciaDevolucao: atrasada && Math.round(f.devidoAgora * 100) > 0 };
}

function estadoDosPrazosSemODevido(f: FatosPrazo): EstadoPrazos {
  const { parecerAte, devolucaoAte: semSuspensao } = prazosDaSaida(f.saida);
  const devolucaoAte = f.suspensaoDias ? addDias(semSuspensao, f.suspensaoDias) : semSuspensao;
  const agora = f.agora ?? instanteBRT(f.hoje, "12:00") ?? new Date(NaN);
  // E1261 PR 2 (I28): o item retirado sai das quatro contas — o desconto, o "todos responderam", a disputa e a parte indiscutível.
  const ativos = f.descontos.filter((d) => d.status !== "retirado");
  const comDesconto = ativos.length > 0;
  // O relógio único (ORDEM-DUET 1328): 5 vezes 24 horas da hora do aviso do parecer; sem ela, o prazo não corre (I27).
  const fimDaJanela = f.parecerEm && comDesconto && f.avisoParecerEm ? fimDoPrazoDeResposta(f.avisoParecerEm) : null;
  const contestarAte = fimDaJanela ? fimDaJanela.toISOString() : null;
  const atrasada = f.hoje > devolucaoAte && !f.devolvidaEm;
  const base = { parecerAte, contestarAte, devolverAte: devolucaoAte, tetoExterno: devolucaoAte, vivaDecide: false as const };
  const de = (chave: ChavePrazo, extra: Partial<EstadoPrazos> = {}): EstadoPrazos => ({
    ...base, chave, motivo: null, avisarOsDois: false, pendenciaDevolucao: false, devolucaoDevida: false, devidaDesde: null, liberarParteIndiscutivel: null, ...extra,
  });

  if (f.devolvidaEm) return de("devolvida");
  // Pendência só em quem deve devolver: liberação integral ou desconto valendo (com disputa a Viva não cobra devolução).
  if (!f.parecerEm) {
    if (f.hoje <= parecerAte) return de("aguardando_parecer");
    // ORDEM-1379: "o silêncio só vale contra quem teve a quem responder" — no regime antigo, o dia 7 passa sem liberação.
    if (f.regimeAntigo) return de("aguardando_parecer", { pendenciaDevolucao: atrasada });
    return de("liberacao_integral", { motivo: "silencio", avisarOsDois: true, pendenciaDevolucao: atrasada, devolucaoDevida: true, devidaDesde: addDias(parecerAte, 1) });
  }
  // E1261 PR 2 (I25, lote 25): havia itens e foram todos retirados — o terceiro motivo, devida desde o dia (Brasília) da
  // última retirada. O teto dos 30 dias não muda.
  if (!comDesconto && f.descontos.length) {
    const ultima = f.descontos.map((d) => d.retiradoEm ?? "").sort().at(-1) || null;
    return de("liberacao_integral", { motivo: "descontos_retirados", avisarOsDois: true, pendenciaDevolucao: atrasada, devolucaoDevida: true, devidaDesde: ultima ? diaDeBrasilia(ultima) : f.parecerEm });
  }
  if (!comDesconto) return de("liberacao_integral", { motivo: "parecer_sem_desconto", avisarOsDois: true, pendenciaDevolucao: atrasada, devolucaoDevida: true, devidaDesde: f.parecerEm });
  // E707 (c): a janela termina ao fim das 5 × 24 horas OU antes, quando o morador já respondeu a TODOS os itens.
  const janelaTerminou = !!fimDaJanela && agora.getTime() >= fimDaJanela.getTime();
  const todosResponderam = ativos.every((d) => d.status !== "proposto");
  const janelaEncerrada = janelaTerminou || todosResponderam;
  const libera = f.caucao != null && janelaEncerrada ? { valor: parteIndiscutivel(f.caucao, ativos), desde: janelaTerminou ? fimDaJanela!.toISOString() : agora.toISOString() } : null;
  if (ativos.some((d) => d.status === "contestado")) return de("em_disputa", { liberarParteIndiscutivel: libera });
  if (!janelaTerminou) return de("em_contestacao", { liberarParteIndiscutivel: libera });
  // E1261 PR 4 (lote 36, 2): com os descontos valendo a cobrir a caução, o devido é zero — a caução fecha, sem pendência.
  const devidoZero = f.caucao != null && Math.round(f.caucao * 100) - ativos.reduce((s, d) => s + Math.round(Number(d.valor) * 100), 0) <= 0;
  return de("desconto_valendo", { pendenciaDevolucao: atrasada && !devidoZero, liberarParteIndiscutivel: libera });
}

const diaDeBrasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/**
 * ORDEM-DUET 1379 e 1380 — o regime antigo: o contrato cuja conferência de ENTRADA não abriu com o texto da foto visível
 * (a marca `conferencias.aviso_foto_em`, decisão do lote 15). A coluna nasce no E1261; até lá, nenhum contrato a tem, e
 * todos são do regime antigo.
 */
export const contratoDoRegimeAntigo = (marcaDoAvisoDaFoto: string | null | undefined): boolean => !marcaDoAvisoDaFoto;

/**
 * E1248 (decisão 7) — o dia da saída, uma conta só para a rotina e para a escrita: o fim do último bloco, ou o dia do
 * encerramento (Brasília), quando o contrato encerrou antes.
 */
export function saidaDoContrato(fins: readonly string[], encerradoEm: string | null | undefined): string | null {
  const ultimo = [...fins].sort().at(-1) ?? null;
  if (!ultimo) return null;
  const encerrado = encerradoEm ? diaDeBrasilia(encerradoEm) : null;
  return encerrado && encerrado < ultimo ? encerrado : ultimo;
}

/**
 * E1248 — a suspensão do prazo do dono: dias de calendário de Brasília entre a contestação e a decisão da Central, somados
 * pelas disputas do contrato. A disputa ainda aberta não entra (com ela a pendência não nasce); a contestada antes da 0371
 * (sem a hora) também não.
 */
export function diasDeSuspensao(disputas: readonly { contestadoEm: string | null; decididoEm: string | null }[]): number {
  let total = 0;
  for (const d of disputas) {
    if (!d.contestadoEm || !d.decididoEm) continue;
    const de = Date.parse(diaDeBrasilia(d.contestadoEm) + "T00:00:00Z");
    const ate = Date.parse(diaDeBrasilia(d.decididoEm) + "T00:00:00Z");
    total += Math.max(0, Math.round((ate - de) / 86_400_000));
  }
  return total;
}

/**
 * E1248 — a pendência pelo acerto MAIS RECENTE do contrato: nenhum, ou a Central disse "não vale" → pode nascer; à espera do
 * morador ou com a disputa aberta → não nasce; confirmado (pelo morador, pela falta de resposta ou pela Central) → a rotina
 * repara a linha dos prazos (P11), sem pendência.
 */
export function pendenciaPeloAcerto(a: { status: string; contestado_em?: string | null; central_decisao?: string | null } | null): "pode_nascer" | "nao_nasce" | "reparar" {
  if (!a) return "pode_nascer";
  if (a.status === "devolvida_integral" || a.status === "desconto_confirmado") return "reparar";
  if (a.status === "aguardando_confirmacao") return "nao_nasce";
  if (disputaAberta(a)) return "nao_nasce";
  return "pode_nascer";
}

/** Qualquer contrato do dono em pendência de devolução trava a publicação de anúncio novo, até regularizar. */
export const bloqueiaNovosAnuncios = (estados: readonly Pick<EstadoPrazos, "pendenciaDevolucao">[]): boolean => estados.some((e) => e.pendenciaDevolucao);

/**
 * E642 — garantia ÚNICA (Lei 8.245/91, art. 37): caução OU seguro-fiança, nunca os dois. Contrato com seguro-fiança não tem
 * caução; os prazos, avisos, devolução e o bloqueio de anúncio da caução só valem para contrato com caução. Contrato sem a
 * coluna preenchida é caução (o padrão do banco, 0076).
 */
export const contratoTemCaucao = (garantia: string | null | undefined): boolean => garantia !== "seguro_fianca";

export const ROTULO_CAUCAO_PENDENTE = "Regularizar a devolução da caução";
export const DETALHE_CAUCAO_PENDENTE = "a devolução de um contrato passou de 30 dias; devolva e confirme para voltar a publicar";
