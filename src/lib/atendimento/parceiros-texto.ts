/*
  Textos oficiais sobre PARCEIROS (ordem 7b7eaca9). FONTE ÚNICA para o chat da Viva
  (viva-prompt.ts), a Central de Ajuda (faq.ts) e os testes. Puro (node --test).
  Taxa: a taxa fixa por pedido (11/10) saiu no complemento do Prompt 29. Vale a taxa de serviço de 10%
  sobre o valor do serviço, para todas as categorias (texto único em config/taxa-servico-parceiros.ts).
*/
import { TEXTO_TAXA_SERVICO_PARCEIROS } from "../../config/taxa-servico-parceiros.ts";
import { TEXTO_CARTEIRAS } from "../../config/planos.ts";
import { escadaTaxasCurta } from "../cobranca/regra.ts";
import { TEXTO_PRAZO_PARCERIA } from "../../config/prazos-canais.ts";

export const TIPOS_PARCEIRO =
  `Categorias abertas: Fotografia, mudança, limpeza, lavanderia, montagem de móveis, manutenção e outros serviços para imóveis mobiliados. Empresas que hospedam equipes seguem por /empresas. ${TEXTO_CARTEIRAS}`;

export const MODOS_CONTA =
  "Uma conta só: quem aluga ou anuncia pode ser parceiro na mesma conta. O pedido é feito em /parceiros (\"Seja parceiro\") ou na Conta (\"Quero ser parceiro\"), com o e-mail da conta confirmado. Aprovado, o item \"Parceiro\" aparece no menu do painel.";

// E860: o prazo da análise é o do canal parceiro (o mesmo de /parceiros), pela fonte única.
export const CADASTRO_PARCEIRO =
  `O pedido pede nome, empresa com CNPJ (MEI, onde a atividade permite; o CPF não é aceito), categorias, cidades e uma descrição; para fotografia, o link do portfólio; para mudança, a empresa e o veículo. A equipe confere identidade e documento. ${TEXTO_PRAZO_PARCERIA} Aprovado, chega um link para ativar a página (vale 7 dias, uma vez): foto, capa, descrição, serviços com preço ou \"sob consulta\", galeria, redes, cidades e agenda. A página só vai ao ar quando o parceiro publica.`;

export const TAXA_PARCERIA_TEXTO = `${TEXTO_TAXA_SERVICO_PARCEIROS} Sem mensalidade e sem exclusividade. Enquanto o pagamento pela plataforma não estiver ativo, o valor do serviço é combinado e pago direto entre parceiro e proprietário.`;

export const CONTATO_NO_ACEITE =
  "O contato direto do proprietário não é trocado: a conversa com o parceiro fica nas mensagens da Viva. O endereço do imóvel só chega ao parceiro depois que ele aceita o pedido.";

export const REGRAS_ENTREGA =
  "A contratação pela plataforma (orçamento, conversa, entrega e avaliação) chega em breve. Até lá, a página mostra os serviços e o parceiro é avaliado só por avaliações reais.";

export const BUSCA_FOTOGRAFOS =
  "Começamos por Uberlândia (MG) e avisamos quando chegarmos a outras cidades. A busca de parceiros é em /parceiros/buscar (categoria, cidade ou CEP); a de fotógrafos, em /parceiros/fotografos. Sem parceiro na cidade, dá para pedir aviso.";

export const CONTRATAR_FOTOGRAFO =
  "No passo Fotos do cadastro do imóvel, toque em \"Quer um fotógrafo profissional?\" para ver os fotógrafos parceiros da cidade do imóvel e a página de cada um. Você combina tudo pelas mensagens da Viva, e o seu contato não é trocado.";

export const EMPRESAS_E_GESTORES =
  `Empresa que quer moradia para funcionários: /empresas. Empresa que quer ser parceira (mudança, limpeza, montagem, manutenção): peça a parceria em /parceiros. Proprietário que quer anunciar imóveis mobiliados: crie a conta em /auth. Gestor ou administradora de imóveis: não é parceria separada; a taxa de serviço cai com o volume (${escadaTaxasCurta()}). ${TEXTO_CARTEIRAS}`;

/*
  E1368 (Daniel, 09/12; Gerente, 09/12): no lançamento, a única parceria aberta ao público é a do avaliador. A resposta
  "Como virar parceiro" da Ajuda remete à entrada do avaliador e não aos parceiros de serviços (/parceiros, fotógrafos,
  mudança, limpeza). Requisitos do avaliador pelo artigo "Como ser avaliador credenciado".
*/
export const VIRAR_PARCEIRO_LANCAMENTO =
  "No lançamento, a parceria aberta é a de avaliador credenciado: o pedido de credenciamento é feito em /parceiros/avaliadores, com a identidade verificada e CNPJ válido (o CPF não é aceito).";

export const EMPRESAS_E_GESTORES_LANCAMENTO =
  `Empresa que quer moradia para funcionários: /empresas. Proprietário que quer anunciar imóveis mobiliados: crie a conta em /auth. Gestor ou administradora de imóveis: não é parceria separada; a taxa de serviço cai com o volume (${escadaTaxasCurta()}). ${TEXTO_CARTEIRAS}`;

/** Bloco para o prompt da Viva. */
export function blocoParceirosPrompt(): string {
  return [
    TIPOS_PARCEIRO,
    MODOS_CONTA,
    CADASTRO_PARCEIRO,
    TAXA_PARCERIA_TEXTO,
    CONTATO_NO_ACEITE,
    REGRAS_ENTREGA,
    EMPRESAS_E_GESTORES,
    BUSCA_FOTOGRAFOS,
  ].join(" ");
}
