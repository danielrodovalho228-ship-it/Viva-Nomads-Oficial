/*
  Dados estruturados da página de cidade (e a descrição do preço da oferta do anúncio, usada em marcacao-anuncio.ts) — construtores PUROS e testáveis.
  Só fatos que o site já publica. Localização aproximada: cidade/bairro, NUNCA endereço
  completo nem coordenada (o endereço só é liberado após o aceite).
*/

import { PRECOS_VISIVEL } from "../../config/precos-visivel.ts";
import { REGRA_CAUCAO } from "../caucao-regra.ts";
import { escadaTaxasCurta } from "../cobranca/regra.ts";

/** O que o preço da oferta inclui (E98-A). */
export const DESCRICAO_PRECO_MES = "Valor do mês com condomínio e contas fixas incluídos";

// E1326: a oferta do anúncio passou para marcacao-anuncio.ts (Offer → imóvel, especificação do coordenador, 04/12).

export interface PerguntaCidade {
  pergunta: string;
  resposta: string;
}

/**
 * Perguntas da página de cidade. A MESMA lista aparece na tela e no FAQPage. Texto fixo, sem número de mercado.
 * A-110 (RELATORIO-021): com /precos suspensa (E563), a resposta da taxa aponta para "Para proprietários", que tem a taxa.
 */
export function perguntasCidade(cidade: string, precosVisivel: boolean = PRECOS_VISIVEL): PerguntaCidade[] {
  return [
    {
      pergunta: `Por quanto tempo posso ficar em ${cidade}?`,
      resposta: "As estadias vão de 30 a 180 dias, com contrato registrado na plataforma.",
    },
    {
      pergunta: `Os imóveis em ${cidade} são mobiliados?`,
      resposta: "Sim. Todos os anúncios são de imóveis mobiliados, e o anúncio mostra o que está incluso.",
    },
    {
      pergunta: "Como funciona a garantia?",
      resposta:
        `A garantia é a caução, de ${REGRA_CAUCAO}, paga dentro da Viva, que a guarda durante toda a estadia e a devolve no fim, depois da conferência de saída, com desconto só do que essa conferência provar.`,
    },
    {
      pergunta: "Vejo o endereço completo antes de fechar?",
      resposta: "Não. O anúncio mostra cidade e bairro. O endereço completo é liberado só depois do aceite.",
    },
    {
      pergunta: "Quanto custa anunciar?",
      resposta:
        `Anunciar não tem mensalidade. A taxa é cobrada só do proprietário, sobre o valor total do contrato fechado, pela faixa de imóveis ativos: ${escadaTaxasCurta()}. ` +
        (precosVisivel ? "Veja os detalhes em Preços." : "Veja os detalhes em Para proprietários."),
    },
  ];
}

/** FAQPage da cidade, montado a partir de `perguntasCidade`. */
export function faqPageCidade(cidade: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage" as const,
    // E84 (micro): nome em português — sem ele, as ferramentas mostram "Frequently Asked Questions".
    name: `Perguntas frequentes · ${cidade}`,
    inLanguage: "pt-BR",
    mainEntity: perguntasCidade(cidade).map((p) => ({
      "@type": "Question" as const,
      name: p.pergunta,
      acceptedAnswer: { "@type": "Answer" as const, text: p.resposta },
    })),
  };
}
