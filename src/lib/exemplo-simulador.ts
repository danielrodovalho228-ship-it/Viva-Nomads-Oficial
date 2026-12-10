/*
  E1361 — o exemplo preenchido e editável do simulador do imóvel. A tela ABRE com ele (perna de desenho, Gerente
  09/12/2026, pelo mockup aprovado), com o aviso de que é exemplo, e ele NUNCA entra no anúncio: só a tela do simulador lê este módulo (trava E2 em
  e1361-calculo-simulador.test.ts) e a tela não leva números para fora.
  De onde vêm os números: o valor mensal e o prazo são os do contrato de exemplo que a casa já usa (compare-precos:
  R$ 4.320 por 3 meses); o tradicional é o padrão que a casa já usa (PADROES_TRADICIONAL: 1 mês vazio, 10% de
  administração, 1 valor a cada 30 meses). Os restantes (ocupação, mobília, reposição, tradicional mensal e variação)
  são PROPOSTA DE NÚMEROS — a confirmar (Dúvidas do PR).
*/
import { COMPARE_ALUGUEL, COMPARE_MESES } from "../config/compare-precos.ts";
import { PADROES_TRADICIONAL } from "./simulador.ts";
import type { EntradaImovel, TradicionalDigitado } from "./calculo-imovel.ts";

// PROPOSTA DE TEXTO
// E1376 (10/12): "um exemplo", a fórmula da casa (a mesma do teaser público); saiu "números ilustrativos".
export const AVISO_EXEMPLO = "Este é um exemplo: mude qualquer número. Nada do exemplo vai para o seu anúncio.";

// E1361 (desenho): a linha que o Daniel pediu, à vista no resultado. O rodapé "Estimativa ilustrativa" não a substitui.
// Cada item é o que calcularImovel não conta (não há campo para ele).
// APROVADO (coordenador, 10/12, ORDEM-DUET-2253): só a linha do imposto, "imposto de renda sobre o que você recebe
// pelo imóvel" (saiu "sobre o aluguel": vocabulário da casa, t118).
// PROPOSTA DE TEXTO — as outras linhas do parágrafo, por aprovar.
export const O_QUE_NAO_INCLUI =
  "O que esta conta não inclui: imposto de renda sobre o que você recebe pelo imóvel, manutenção e reparos do imóvel (além da reposição da mobília), seguro, limpeza, valorização do imóvel e financiamento.";

/** Uma cópia nova do exemplo a cada chamada: editar a simulação nunca muda o exemplo. */
export function entradaDoExemplo(): EntradaImovel {
  return {
    valorMensal: COMPARE_ALUGUEL,
    condoIptu: 0,
    condoCobranca: "aparte",
    contas: 0,
    contasCobranca: "aparte",
    // PROPOSTA DE NÚMEROS (a confirmar)
    mesesOcupados: 10,
    prazoMedioMeses: COMPARE_MESES,
    valorImovel: 0,
    investimentoMobilia: 30000,
    reposicaoPct: 10,
    tradicional: {
      valorMensal: 3000,
      mesesVazios: PADROES_TRADICIONAL.mesesVazios,
      taxaAdmPct: PADROES_TRADICIONAL.taxaAdm * 100,
      intermediacaoACadaMeses: PADROES_TRADICIONAL.intermediacaoACadaMeses,
    },
    rendimentoPct: 0,
    variacaoValorPct: 10,
  };
}

/*
  E1361 (a2) — Gerente, 09/12/2026: a origem de cada número fica à vista. Cada campo que o exemplo preencheu leva o selo
  "do exemplo" enquanto tiver o número do exemplo (a mesma regra do "do seu anúncio", E1360); o aviso do exemplo só sai
  quando não restar nenhum. O anúncio troca só os campos dele — os outros seguem "do exemplo" (nada se inventa).
*/
export const MARCA_DO_EXEMPLO = "do exemplo";

export type CampoDoExemplo =
  | "valorMensal"
  | "mesesOcupados"
  | "prazoMedioMeses"
  | "variacaoValorPct"
  | "investimentoMobilia"
  | "reposicaoPct"
  | "trad.valorMensal"
  | "trad.mesesVazios"
  | "trad.taxaAdmPct"
  | "trad.intermediacaoACadaMeses";
export type ValoresDoExemplo = Partial<Record<CampoDoExemplo, number>>;

export const CAMPOS_DO_EXEMPLO: readonly CampoDoExemplo[] = [
  "valorMensal",
  "mesesOcupados",
  "prazoMedioMeses",
  "variacaoValorPct",
  "investimentoMobilia",
  "reposicaoPct",
  "trad.valorMensal",
  "trad.mesesVazios",
  "trad.taxaAdmPct",
  "trad.intermediacaoACadaMeses",
];

export function valorDoCampo(e: EntradaImovel, c: CampoDoExemplo): number {
  if (c.startsWith("trad.")) return e.tradicional[c.slice(5) as keyof TradicionalDigitado];
  return e[c as Exclude<CampoDoExemplo, `trad.${string}`>];
}

/** Os números com que a tela abre: só os campos que o exemplo preenche (valor acima de zero). */
export function marcadosDoExemplo(): ValoresDoExemplo {
  const ex = entradaDoExemplo();
  const out: ValoresDoExemplo = {};
  for (const c of CAMPOS_DO_EXEMPLO) if (valorDoCampo(ex, c) > 0) out[c] = valorDoCampo(ex, c);
  return out;
}

/** O campo segue "do exemplo" enquanto o número for o do exemplo; editado, o selo sai. */
export function campoDoExemplo(e: EntradaImovel, marcados: ValoresDoExemplo, c: CampoDoExemplo): boolean {
  return marcados[c] !== undefined && valorDoCampo(e, c) === marcados[c];
}

/** O aviso do exemplo fica enquanto restar algum número do exemplo. */
export function restaExemplo(e: EntradaImovel, marcados: ValoresDoExemplo): boolean {
  return CAMPOS_DO_EXEMPLO.some((c) => campoDoExemplo(e, marcados, c));
}

/** "Usar dados do meu imóvel": os campos que o anúncio trouxe deixam de ser do exemplo; os outros seguem. */
export function semCamposDoAnuncio(marcados: ValoresDoExemplo, doAnuncio: Partial<Record<string, number>>): ValoresDoExemplo {
  const out: ValoresDoExemplo = { ...marcados };
  for (const k of Object.keys(doAnuncio)) delete out[k as CampoDoExemplo];
  return out;
}
