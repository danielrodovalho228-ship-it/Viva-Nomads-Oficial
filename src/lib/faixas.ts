/*
  Catálogo único das faixas de prazo e das garantias aceitas. Fonte usada pelo
  cadastro, pela busca e pelo fechamento — mesmos valores e rótulos em todo lugar.
  Os avisos por faixa são CONFIGURÁVEIS aqui (texto, não regra fixa em UI); o
  texto jurídico dos contratos vem depois, via tabela modelos_contrato.
*/

export type FaixaPrazo = "temporada" | "media_estadia" | "longa";

export interface FaixaDef {
  key: FaixaPrazo;
  label: string;
  min: number; // dias
  max: number; // dias (no máximo 180)
  resumo: string; // faixa de dias, curto
  aviso: string; // explicação do regime (configurável)
}

export const FAIXAS: FaixaDef[] = [
  {
    key: "temporada",
    label: "Estadia curta",
    min: 30,
    max: 90,
    resumo: "30 a 90 dias",
    aviso:
      "Estadia de 30 a 90 dias. Ao fim do prazo, proprietário e morador combinam a saída ou um novo contrato pela plataforma — não há prorrogação automática.",
  },
  {
    key: "media_estadia",
    label: "Média duração",
    min: 90,
    max: 180,
    resumo: "90 a 180 dias",
    aviso:
      "Locação de média duração (90 a 180 dias): contrato próprio para o período, diferente da locação de curta duração.",
  },
];
// "Longa duração (180+ dias)" saiu: a plataforma é de 30 a 180 dias. A chave
// 'longa' fica no TIPO só para não quebrar registros antigos.

const FAIXA_BY_KEY: Record<string, FaixaDef> = Object.fromEntries(FAIXAS.map((f) => [f.key, f]));

export function faixaLabel(key: string): string {
  if (key === "longa") return "Média duração";
  return FAIXA_BY_KEY[key]?.label ?? key;
}

/** Faixa “natural” para um prazo mínimo em dias (para sugestão no cadastro). */
export function faixaForDays(dias: number): FaixaPrazo {
  if (dias < 90) return "temporada";
  return "media_estadia"; // o máximo da plataforma é 180 dias
}

// ── Garantias aceitas ──
// Onda 1 (Dra. Beatriz): o "título de capitalização" foi APOSENTADO — não é
// mais oferecido. A chave 'titulo' permanece no TIPO e no banco só para não
// quebrar histórico (imóveis antigos que já a tinham); ela apenas não aparece
// no catálogo `GARANTIAS_CADASTRO`, então não é mais selecionável no cadastro. A chave 'caucao_parcelada' fica no
// mesmo regime (ORDEM-DUET-2124): só no tipo e no banco, sem texto próprio em nenhuma superfície.

import { REGRA_CAUCAO } from "./caucao-regra.ts";

export type GarantiaKey = "caucao_avista" | "caucao_parcelada" | "titulo" | "seguro_fianca";

/**
 * Frase ÚNICA da caução em todo o site (nome: só "Caução", sem a marca — a
 * plataforma não guarda nem garante o dinheiro; ver CDC). Mudar aqui muda em
 * todo lugar. TODO(juridico): redação validada com a Dra. Beatriz.
 */
export const CAUCAO_FRASE =
  "Caução de até 3 vezes o valor mensal, paga direto ao proprietário — a Viva não recebe nem segura esse dinheiro.";

/**
 * ORDEM-DUET-1786 (P2): a regra da caução dita nas páginas públicas — FIXA (E1061/E1225), lida de REGRA_CAUCAO (a mesma
 * constante do anúncio). Quando vence: à vista, no início de cada bloco (ORDEM-DUET-2139), até ao teto (E1225; ORDEM-DUET-1826). A
 * devolução: no fim, após a vistoria de saída. Nenhum prazo em
 * dias (atrás de CAUCAO_PRAZOS_ATIVA) e nenhuma retenção (à espera do parecer da Dra. Beatriz).
 */
export const CAUCAO_REGRA_PUBLICA = `A caução é de ${REGRA_CAUCAO}, paga à vista, no início de cada bloco do contrato, até chegar a esse teto. A devolução acontece no fim, depois da vistoria de saída.`;

/**
 * FONTE ÚNICA da frase do passo 3 da home ("Assine com segurança"). Gerente, 14/12/2026: a frase oscilou entre rondas
 * (com e sem a cláusula de devolução); fica aqui, numa constante só, e a home importa-a. A devolução segue a regra do
 * Gerente de 12/12/2026 (#4594): paga direto ao proprietário, que a devolve no fim da estadia, depois da vistoria de saída.
 * Mudar a frase é mudar esta constante e a trava src/lib/caucao-passo3-home-guardas.test.ts, no mesmo PR.
 */
export const PASSO_ASSINATURA_HOME = `Caução de ${REGRA_CAUCAO}, paga direto ao proprietário, que a devolve no fim da estadia, depois da vistoria de saída. Contrato assinado digitalmente, com validade jurídica.`;

export interface GarantiaCadastro {
  key: GarantiaKey;
  label: string;
  microtext?: string;
  disabled?: boolean;
  badge?: string;
}

/**
 * Garantias oferecidas no CADASTRO do anúncio (estados honestos — ADENDO
 * garantias). TODO(juridico): redação final da caução e do seguro.
 *  • Caução renomeada e explicada (depósito devolvível, poupança da caução).
 *  • A caução a prazo saiu (E1322): nenhuma cobrança a cumpre.
 *  • Seguro-fiança fora do cadastro (E110): o produto ainda não existe e um "Em breve" promete sem data; volta
 *    para cá quando existir.
 */
export const GARANTIAS_CADASTRO: GarantiaCadastro[] = [
  {
    key: "caucao_avista",
    label: "Caução (depósito devolvível)",
    // E1110 (ORDEM-494): a regra da caução vem da frase-fonte (E1061/E1082) — toda antes da entrada, não "metade antes".
    microtext: `${CAUCAO_FRASE} ${CAUCAO_REGRA_PUBLICA}`,
  },
  // E1322: a caução a prazo saiu do cadastro (e da busca e dos alertas): o fechamento regista a forma
  // (contrato_blocos.caucao_forma = 'preauth_cartao'), mas nenhuma cobrança parcelada nem pré-autorização a cumpre.
];

/** Garantias exibidas no filtro PÚBLICO da busca (caução unificada + seguro). */
export const GARANTIAS_PUBLICAS: { key: string; label: string }[] = [
  { key: "caucao", label: "Caução" },
  { key: "seguro_fianca", label: "Seguro-fiança" },
];

/** Rótulo mesmo para chaves aposentadas (histórico), como 'titulo'. */
const GARANTIA_LABELS: Record<string, string> = {
  caucao_avista: "Caução à vista",
  // ORDEM-DUET-2124: a chave gravada de antes (E1322) diz só "Caução" — nenhuma superfície promete o parcelamento.
  caucao_parcelada: "Caução",
  titulo: "Título de capitalização",
  seguro_fianca: "Seguro-fiança",
};

export function garantiaLabel(key: string): string {
  return GARANTIA_LABELS[key] ?? key;
}
