/*
  Modelo de dados — Garantia locatícia + Serviços adicionais (orientado a dados).

  Decisões travadas:
  - Garantia: UMA só por contrato (Lei 8.245, art. 37). A seleção é única.
  - Duas trilhas por duração: < 90 dias (temporada) e 90–180 dias (residencial).
  - Caução e título: ATIVOS, cobrem 1..180 dias. A plataforma registra e
    documenta — não retém dinheiro, não é garantidora.
  - Garantidor digital (parceiro): slot "Em breve" controlado por feature flag —
    vira selecionável SEM mexer em código (mudar a flag + status para 'ativo').
  - Serviços (ex.: Aqui Resolve): NÃO são garantia — seção separada, opcional, a
    plataforma só indica o parceiro; o pagamento é direto ao prestador.

  Esta é a fonte de verdade do catálogo (mesmo formato da tabela em
  0014_guarantees_catalog.sql) — ligar um parceiro = editar um registro + flag.
*/
import { REGRA_CAUCAO } from "./caucao-regra.ts";

export type GarantiaTipo = "caucao" | "titulo" | "garantidor_digital";
export type CatalogStatus = "ativo" | "em_breve" | "inativo";
export type QuemPaga = "inquilino" | "proprietario";
export type ServicoCategoria = "assistencia_inquilino" | "manutencao_proprietario";

export interface Garantia {
  id: string;
  nome: string;
  tipo: GarantiaTipo;
  prazoMinDias: number;
  prazoMaxDias: number;
  quemPaga: QuemPaga;
  reembolsavel: boolean;
  status: CatalogStatus;
  parceiroNome: string | null;
  observacao: string | null;
}

export interface ServicoAdicional {
  id: string;
  nome: string;
  categoria: ServicoCategoria;
  quemPaga: QuemPaga;
  parceiroNome: string | null;
  status: CatalogStatus;
  descricao: string;
}

/**
 * Feature flag do garantidor digital. Desligada por padrão: o slot aparece como
 * "Em breve" e não é selecionável. Ligue (NEXT_PUBLIC_GARANTIDOR_DIGITAL_ATIVO=
 * true) + cadastre o parceiro (status 'ativo') para torná-lo selecionável, sem
 * mudar o fluxo.
 */
export const GARANTIDOR_DIGITAL_ATIVO =
  process.env.NEXT_PUBLIC_GARANTIDOR_DIGITAL_ATIVO === "true";

/**
 * Status do garantidor digital derivado da flag (puro e testável): ligada →
 * 'ativo' (selecionável); desligada → 'em_breve' (slot). É só virar a flag — o
 * fluxo da etapa de garantia não muda.
 */
export function garantidorStatus(flagAtiva: boolean): CatalogStatus {
  return flagAtiva ? "ativo" : "em_breve";
}

/**
 * Faixa de prazo (dias) em que o seguro-fiança pode ser escolhido. CONFIGURÁVEL
 * sem PR: NEXT_PUBLIC_FIANCA_PRAZO_MIN_DIAS / _MAX_DIAS (padrão 90 a 180). Ex.:
 * a Chubb aceita temporada até 90 dias com concordância prévia → min 1, max 90.
 * Sempre dentro de 1..180 (teto do produto); valor inválido volta ao padrão.
 */
export function faixaFianca(env: { min?: string; max?: string } = {}): { minDias: number; maxDias: number } {
  const num = (v: string | undefined, padrao: number) => {
    const n = Math.round(Number(v));
    return v !== undefined && v !== "" && Number.isFinite(n) && n >= 1 && n <= 180 ? n : padrao;
  };
  const minDias = num(env.min, 90);
  const maxDias = num(env.max, 180);
  return minDias <= maxDias ? { minDias, maxDias } : { minDias: 90, maxDias: 180 };
}
export const FIANCA_PRAZO = faixaFianca({
  min: process.env.NEXT_PUBLIC_FIANCA_PRAZO_MIN_DIAS,
  max: process.env.NEXT_PUBLIC_FIANCA_PRAZO_MAX_DIAS,
});

/** Chave gravada em contratos.garantia (0076). Uma só por contrato. */
export type GarantiaContrato = "caucao" | "seguro_fianca";
export function garantiaDoContrato(garantiaId: string | null | undefined): GarantiaContrato {
  return garantiaId === "garantidor_digital" ? "seguro_fianca" : "caucao";
}

/**
 * O servidor confere a escolha: seguro-fiança só com a flag ligada e o prazo
 * dentro da faixa configurada. Caução vale de 1 a 180 dias.
 */
export function validarGarantia(
  garantia: GarantiaContrato,
  prazoDias: number,
  opts: { fiancaAtiva: boolean; faixa: { minDias: number; maxDias: number } } = { fiancaAtiva: GARANTIDOR_DIGITAL_ATIVO, faixa: FIANCA_PRAZO }
): { ok: true } | { ok: false; error: string } {
  if (garantia === "caucao") return { ok: true };
  if (!opts.fiancaAtiva) return { ok: false, error: "O seguro-fiança ainda não está disponível. Escolha a caução." };
  if (prazoDias < opts.faixa.minDias || prazoDias > opts.faixa.maxDias)
    return { ok: false, error: `O seguro-fiança vale para contratos de ${opts.faixa.minDias} a ${opts.faixa.maxDias} dias.` };
  return { ok: true };
}

/** Texto jurídico canônico — sempre visível na etapa de garantia. */
export const REGRA_DE_OURO =
  "A plataforma conecta, verifica, documenta e registra — não é locadora, fiadora, garantidora nem executora.";

export const GARANTIAS: Garantia[] = [
  {
    id: "caucao",
    nome: "Caução",
    tipo: "caucao",
    prazoMinDias: 1,
    prazoMaxDias: 180,
    quemPaga: "inquilino",
    reembolsavel: true,
    status: "ativo",
    parceiroNome: null,
    observacao:
      "Depósito em conta poupança (art. 38, §2º), devolvido ao fim. A plataforma registra; nunca recebe nem retém o valor.",
  },
  {
    id: "titulo",
    nome: "Título de capitalização",
    tipo: "titulo",
    prazoMinDias: 1,
    prazoMaxDias: 180,
    quemPaga: "inquilino",
    reembolsavel: true,
    // Onda 1 (Dra. Beatriz): APOSENTADO — não é mais oferecido. Mantido no
    // catálogo como 'inativo' (garantiasElegiveis o exclui) para preservar
    // referência histórica sem quebrar contratos antigos.
    status: "inativo",
    parceiroNome: null,
    observacao: "Resgatável ao fim do contrato. A plataforma documenta o número do título.",
  },
  {
    id: "garantidor_digital",
    nome: "Seguro-fiança",
    tipo: "garantidor_digital",
    prazoMinDias: FIANCA_PRAZO.minDias,
    prazoMaxDias: FIANCA_PRAZO.maxDias,
    quemPaga: "inquilino",
    reembolsavel: false,
    // Selecionável só quando a flag liga E um parceiro estiver cadastrado.
    status: garantidorStatus(GARANTIDOR_DIGITAL_ATIVO),
    // Em produção, o nome do parceiro vem do catálogo no Supabase (migração
    // 0014). A env abaixo serve só para testar a exibição "via {parceiro}"
    // localmente — fica null quando não definida.
    parceiroNome: process.env.NEXT_PUBLIC_GARANTIDOR_PARCEIRO_NOME ?? null,
    observacao: null,
  },
];

export const SERVICOS_ADICIONAIS: ServicoAdicional[] = [
  {
    id: "assistencia_24h",
    nome: "Assistência 24h",
    categoria: "assistencia_inquilino",
    quemPaga: "inquilino",
    parceiroNome: null,
    // Sem parceiro real hoje (ordem 3e2b7030): aparece como "Em breve", sem poder contratar.
    status: "em_breve",
    descricao:
      "Chaveiro, encanador, elétrica e mais, com prestador parceiro independente. Você contrata e paga direto ao prestador; a Viva não recebe esse valor nem executa o serviço.",
  },
  {
    id: "plano_manutencao",
    nome: "Plano de manutenção",
    categoria: "manutencao_proprietario",
    quemPaga: "proprietario",
    parceiroNome: null,
    // E688 (Daniel, 08/11): sem a saída AquiResolve, aparece como "Em breve", sem poder contratar (espelha a 0333).
    status: "em_breve",
    descricao:
      "Manutenção preventiva e corretiva do imóvel, com prestador parceiro independente. Você contrata e paga direto ao prestador; a Viva não recebe esse valor nem executa o serviço.",
  },
];

/**
 * Garantias ELEGÍVEIS para a duração da estadia (em dias): o prazo da garantia
 * cobre a duração. Inclui "em_breve" (mostradas como slot desabilitado);
 * exclui "inativo". Ex.: < 90 dias → caução e título; 90–180 → + garantidor.
 */
export function garantiasElegiveis(duracaoDias: number): Garantia[] {
  return GARANTIAS.filter(
    (g) =>
      g.status !== "inativo" &&
      g.prazoMinDias <= duracaoDias &&
      duracaoDias <= g.prazoMaxDias
  );
}

/**
 * E1317 (decisão do coordenador, 04/12) — o que a etapa da garantia do Fechamento DESENHA: só o que se pode escolher
 * para a duração. O seguro-fiança "Em breve" era uma promessa por provar: com a flag desligada não se desenha em
 * duração nenhuma (nem desativado); com a flag ligada ("true" exato) aparece escolhível, dentro da faixa de hoje.
 * O catálogo (garantiasElegiveis) não muda; a validação do servidor (validarGarantia) também não.
 */
/**
 * E1317 (ORDEM-DUET-1861): a frase acima dos cartões da etapa da garantia. Com a flag desligada é uma só, dentro e
 * fora da faixa, e não nomeia o seguro-fiança; com a flag ligada ficam as duas frases de antes.
 */
export function fraseDaGarantia(duracaoDias: number, fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO, faixa: { minDias: number; maxDias: number } = FIANCA_PRAZO): string {
  if (!fiancaAtiva) return `A garantia é a caução: ${REGRA_CAUCAO}.`;
  return duracaoDias < faixa.minDias || duracaoDias > faixa.maxDias
    ? `Para este prazo, a garantia é a caução. O seguro-fiança vale de ${faixa.minDias} a ${faixa.maxDias} dias.`
    : `De ${faixa.minDias} a ${faixa.maxDias} dias: caução ou seguro-fiança.`;
}

export function garantiasNaEtapa(duracaoDias: number, fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO): Garantia[] {
  return GARANTIAS.map((g) => (g.tipo === "garantidor_digital" ? { ...g, status: garantidorStatus(fiancaAtiva) } : g)).filter(
    (g) => garantiaSelecionavel(g) && g.prazoMinDias <= duracaoDias && duracaoDias <= g.prazoMaxDias
  );
}

/** Uma garantia pode ser SELECIONADA? (somente status 'ativo'). */
export function garantiaSelecionavel(g: Garantia): boolean {
  return g.status === "ativo";
}

/** Serviços adicionais disponíveis (status 'ativo'); opcionais e combináveis. */
export function servicosDisponiveis(): ServicoAdicional[] {
  return SERVICOS_ADICIONAIS.filter((s) => s.status === "ativo");
}

/**
 * Serviços VISÍVEIS: mostra também os "em_breve" (como slot desabilitado, para
 * sinalizar o que vem); esconde só os "inativo". Simétrico a garantiasElegiveis.
 */
export function servicosVisiveis(): ServicoAdicional[] {
  return SERVICOS_ADICIONAIS.filter((s) => s.status !== "inativo");
}

/** Um serviço pode ser SELECIONADO/contratado? (somente status 'ativo'). */
export function servicoSelecionavel(s: ServicoAdicional): boolean {
  return s.status === "ativo";
}
