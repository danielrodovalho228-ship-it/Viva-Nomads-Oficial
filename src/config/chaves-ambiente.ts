/*
  ADMIN-3 — as chaves de AMBIENTE (src/lib/flags.ts) com rótulo humano, para a lista SÓ DE LEITURA de /admin/sistema.
  Cada uma muda na Vercel (Daniel); a tela não tem botão. Só o estado ligada/desligada aparece — nunca o valor de um
  segredo. O teste confere que toda exportação de flags.ts está aqui. PURO.
*/
export interface ChaveAmbiente {
  /** Nome da exportação em src/lib/flags.ts. */
  nome: string;
  rotulo: string;
  /** Variável da Vercel que liga a chave. */
  variavel: string;
}

export const CHAVES_AMBIENTE: readonly ChaveAmbiente[] = [
  { nome: "PRE_LANCAMENTO", rotulo: "Pré-lançamento (aviso de 2027 e assinatura travada)", variavel: "NEXT_PUBLIC_PRE_LANCAMENTO" },
  { nome: "PROGRAMA_INDICACAO", rotulo: "Programa de indicação", variavel: "NEXT_PUBLIC_PROGRAMA_INDICACAO" },
  { nome: "NFSE_ATIVA", rotulo: "Nota fiscal de serviço da Viva", variavel: "NEXT_PUBLIC_NFSE_ATIVA" },
  { nome: "PLANO_FUNDADOR", rotulo: "Plano Fundador em /precos", variavel: "NEXT_PUBLIC_PLANO_FUNDADOR" },
  { nome: "KYC_PORTAO_RIGIDO", rotulo: "Verificação obrigatória no Fechamento", variavel: "NEXT_PUBLIC_KYC_PORTAO_RIGIDO" },
  { nome: "IDENTIDADE_FORNECEDOR_CONTRATADO", rotulo: "Linha da identidade em Conta › Documentos (só com fornecedor de verificação contratado)", variavel: "NEXT_PUBLIC_IDENTIDADE_FORNECEDOR_CONTRATADO" },
  { nome: "PEDIDOS_LISTA_NOVA", rotulo: "Lista nova dos Pedidos do morador (§30, mockup e1422 de 17/12; só depois de o Daniel a ver na prévia)", variavel: "NEXT_PUBLIC_PEDIDOS_LISTA_NOVA" },
  { nome: "GERACAO_IA_ATIVA", rotulo: "Título e descrição do anúncio por IA", variavel: "NEXT_PUBLIC_GERACAO_IA" },
  { nome: "LOGIN_GOOGLE_ATIVO", rotulo: "Entrar com Google", variavel: "NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO" },
  { nome: "LOGIN_APPLE_ATIVO", rotulo: "Continuar com a Apple", variavel: "NEXT_PUBLIC_LOGIN_APPLE_ATIVO" },
  { nome: "PAGAMENTO_PARCEIROS_ATIVO", rotulo: "Pagamento de parceiros pela plataforma", variavel: "NEXT_PUBLIC_PAGAMENTO_PARCEIROS_ATIVO" },
  { nome: "ENCERRAMENTO_REGRAS_ATIVO", rotulo: "Regras de encerramento de contrato", variavel: "NEXT_PUBLIC_ENCERRAMENTO_REGRAS_ATIVO" },
  { nome: "VISTORIA_ATIVA", rotulo: "Avaliação do imóvel por avaliador credenciado", variavel: "NEXT_PUBLIC_VISTORIA_ATIVA" },
  { nome: "AVALIADOR_ATIVACAO_AUTOMATICA_ATIVA", rotulo: "Ativação automática do avaliador (teste e ativo, sem passar pelo admin)", variavel: "NEXT_PUBLIC_AVALIADOR_ATIVACAO_AUTOMATICA_ATIVA" },
  { nome: "MATRICULA_OBRIGATORIA", rotulo: "Matrícula atualizada obrigatória para publicar (só com a confirmação da Dra. Beatriz)", variavel: "NEXT_PUBLIC_MATRICULA_OBRIGATORIA" },
  { nome: "FICHA_RESUMO_ATIVA", rotulo: "Ficha-resumo do contrato (entra com o modelo de contrato da Dra. Beatriz)", variavel: "NEXT_PUBLIC_FICHA_RESUMO_ATIVA" },
  { nome: "COBRANCA_MENSAL_ATIVA", rotulo: "Cobrança mensal de contratos de 91 a 180 dias: cronograma, livro e lembretes (só com o parecer da Dra. Beatriz)", variavel: "NEXT_PUBLIC_COBRANCA_MENSAL_ATIVA" },
  { nome: "FORMA_PAGAMENTO_DONO_ATIVA", rotulo: "Forma de pagamento (bloco, mensal ou ambos) escolhida pelo dono no anúncio, nas faixas de 30–90 e 91–180 dias (só a parte neutra; atraso e encargos seguem travados até o parecer da Dra. Beatriz)", variavel: "NEXT_PUBLIC_FORMA_PAGAMENTO_DONO_ATIVA" },
  { nome: "CAUCAO_PRAZOS_ATIVA", rotulo: "Prazos da caução: parecer em 7 dias, devolução em 30 (só com o parecer da Dra. Beatriz)", variavel: "NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA" },
  { nome: "CAUCAO_CUSTODIA_ATIVA", rotulo: "Caução guardada e devolvida pelo termo do acerto: lugar da cláusula e ordem de libertação (só com o parecer jurídico)", variavel: "NEXT_PUBLIC_CAUCAO_CUSTODIA_ATIVA" },
  { nome: "DIVISAO_NA_ORIGEM_ATIVA", rotulo: "Pagamento pela plataforma com divisão na origem: lugar da cláusula e plano das parcelas (só com o CNPJ e os pareceres)", variavel: "NEXT_PUBLIC_DIVISAO_NA_ORIGEM_ATIVA" },
  { nome: "PRE_ACEITACAO_72H_ATIVA", rotulo: "Pré-aceitação de 72 horas para concluir o contrato (lembretes, expiração sem punição, até 2 reaberturas)", variavel: "NEXT_PUBLIC_PRE_ACEITACAO_72H_ATIVA" },
  { nome: "VISTORIA_PARECER_14", rotulo: "Parecer jurídico do item 14 (avaliação do imóvel)", variavel: "NEXT_PUBLIC_VISTORIA_PARECER_14" },
  { nome: "LINKEDIN_CONECTAR_ATIVO", rotulo: "Conectar LinkedIn (selo de confiança)", variavel: "NEXT_PUBLIC_LINKEDIN_CONECTAR_ATIVO" },
  { nome: "REDES_USUARIO_ATIVO", rotulo: "Redes sociais da própria pessoa", variavel: "NEXT_PUBLIC_REDES_USUARIO_ATIVO" },
  { nome: "JULIA_ATIVA", rotulo: "Júlia, assistente virtual por voz, em /para-proprietarios (ligada na prévia)", variavel: "NEXT_PUBLIC_JULIA_ATIVA" },
  { nome: "TRIAGEM_VINCULO_ATIVA", rotulo: "Triagem do morador (comprovante de vínculo)", variavel: "NEXT_PUBLIC_TRIAGEM_VINCULO_ATIVA" },
  { nome: "DETECCAO_FOTOS_ATIVO", rotulo: "Sugestões a partir das fotos do anúncio", variavel: "DETECCAO_FOTOS_ATIVO" },
  { nome: "ENQUADRAMENTO_REFORMA", rotulo: "Reforma tributária: \"Você entra na regra nova?\" (Ganhos do dono)", variavel: "NEXT_PUBLIC_ENQUADRAMENTO_REFORMA" },
  { nome: "RESUMO_SEMANAL_ATIVO", rotulo: "Resumo semanal de recomendações (e-mail às terças)", variavel: "RESUMO_SEMANAL_ATIVO" },
  { nome: "SELETOR_IDIOMA", rotulo: "Seletor de idioma (globo PT/EN) no topo público", variavel: "NEXT_PUBLIC_SELETOR_IDIOMA" },
  { nome: "PRECO_JUSTO_COMPARADOR", rotulo: "Selo \"Preço justo\" pelo link do Airbnb (dados simulados)", variavel: "NEXT_PUBLIC_PRECO_JUSTO_COMPARADOR" },
  { nome: "FAIXA_91_180_ATIVA", rotulo: "Estadias de 91 a 180 dias (desligada: propostas e contratos novos até 90 dias)", variavel: "NEXT_PUBLIC_FAIXA_91_180_ATIVA" },
];

export const ONDE_MUDA_AMBIENTE = "Muda na Vercel (Daniel)";

/** As chaves da PLATAFORMA (tabela chaves_plataforma): mudam aqui, com confirmação. */
export const CHAVES_PLATAFORMA = [
  { chave: "SMS_ATIVO", rotulo: "Telefone confirmado nos pedidos de moradia (SMS)" },
  { chave: "PARCEIRO_GERAL_FALLBACK", rotulo: "Cartão do parceiro geral na busca vazia" },
] as const;

export const HREF_SISTEMA = "/admin/sistema";
