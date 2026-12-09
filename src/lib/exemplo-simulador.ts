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
import type { EntradaImovel } from "./calculo-imovel.ts";

// PROPOSTA DE TEXTO
export const AVISO_EXEMPLO = "Exemplo com números ilustrativos: mude qualquer um. Nada deste exemplo vai para o seu anúncio.";

// E1361 (desenho): a linha que o Daniel pediu, à vista no resultado. O rodapé "Estimativa ilustrativa" não a substitui.
// PROPOSTA DE TEXTO — cada item é o que calcularImovel não conta (não há campo para ele).
export const O_QUE_NAO_INCLUI =
  "O que esta conta não inclui: imposto de renda sobre o aluguel, manutenção e reparos do imóvel (além da reposição da mobília), seguro, limpeza, valorização do imóvel e financiamento.";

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
