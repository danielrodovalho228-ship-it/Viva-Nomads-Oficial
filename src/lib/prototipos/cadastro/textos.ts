/*
  E1328 (Cadastro v2, etapa A) — os textos do protótipo. PURO.
  Todo texto NOVO está aqui e vai como PROPOSTA DE TEXTO na lista do PR: quem aprova é o coordenador. Os textos que já
  existem na casa (constantes importadas) NÃO estão aqui: o protótipo usa-os direto da fonte deles.
  Os textos que o coordenador já escreveu (secção 2 da resposta de 04/12; W-2, W-3, W-4) estão marcados "do coordenador".
*/

/*
  A moldura (barra do topo, rodapé, "Ver prévia", "Para publicar, falta:") é a mesma do assistente real (E1328, etapa C):
  os textos dela moram em src/lib/cadastro-v2/moldura.ts e chegam aqui por reexportação.
*/
import { PARA_PUBLICAR_FALTA, ROTULOS_RODAPE, VER_PREVIA, passoDoTopo, textoGuardado } from "../../cadastro-v2/moldura.ts";
import { ETAPAS_E1436 } from "../../anuncio/cadastro-e1436.ts";

const PORQUE_ENDERECO = ETAPAS_E1436.find((e) => e.id === "endereco")!.porque;

export { PARA_PUBLICAR_FALTA, VER_PREVIA, passoDoTopo };

/** Rodapé fixo (do coordenador: "Voltar", "Continuar", "Guardado há 2 s"). No protótipo, o salvamento é sempre de há 2 s. */
export const RODAPE = { ...ROTULOS_RODAPE, guardado: textoGuardado(2, null) } as const;

/** W-4 (do coordenador): a regra da identidade, igual no Passo 1 e na revisão. */
export const TEXTO_IDENTIDADE = "Verificar a sua identidade é opcional e não impede a publicação.";

export const ESTADO_IDENTIDADE = {
  nao_enviada: "Identidade não enviada",
  em_conferencia: "Identidade em conferência",
  verificada: "Identidade verificada",
  recusada: "Identidade recusada",
} as const;

/** As perguntas de cada etapa (PROPOSTA DE TEXTO, salvo as marcadas do coordenador). */
export const PERGUNTA = {
  1: "Que tipo de imóvel você vai anunciar?",
  2: "Fotos do imóvel",
  3: "Onde fica o imóvel?",
  4: "Como é o imóvel?",
  5: "O que o imóvel oferece?",
  6: "Regras da casa",
  7: "Título e descrição",
  8: "Quanto custa por mês?",
  /** W-3 (do coordenador). */
  9: "A partir de quando o imóvel está livre?",
  10: "Revise e publique",
} as const;

export const AJUDA = {
  /** Uma linha, no máximo (do coordenador: "uma pergunta por bloco, um rótulo real e no máximo uma linha de ajuda"). */
  1: "Escolha o que mais se parece com o imóvel.",
  2: "A primeira foto é a capa. Arraste para mudar a ordem.",
  /** Dúvida 10 do #4587 (Gerente, 14/12, opção (a)): o porquê do E1436, o mesmo cabeçalho do assistente real; a
   *  privacidade está no aviso que abre a etapa (E1432). */
  3: PORQUE_ENDERECO,
  4: "Conte só o que o morador vai usar.",
  7: "O título aparece na busca. A descrição, na página do anúncio.",
  8: "O valor que o morador paga por mês, antes de condomínio e contas.",
} as const;

/** Passo 2. */
/**
 * E1328, etapa D (regra W-1) — Passo 1: os opcionais do passo real em grupos fechados, depois da linha da identidade
 * (antes, o cartão "Para publicar, a Viva pede o documento do imóvel" acima dos tipos e a linha dos atalhos abaixo).
 * PROPOSTA DE TEXTO: os quatro títulos.
 */
export const TIPO = {
  grupos: {
    documento: "O que a publicação vai pedir",
    matricula: "Começar pela matrícula",
    importar: "Importar de outro site",
    ajuda: "Pedir ajuda para publicar",
  },
} as const;

export const FOTOS = {
  contador: (n: number, minimo: number) => `${n} de ${minimo} mínimas`,
  adicionar: "Adicionar fotos",
  capa: "Capa",
  /** E133/E164 no protótipo: a foto sinalizada "não é do imóvel" nunca leva o selo "Capa" (PROPOSTA DE TEXTO). */
  capaBloqueada: "Não pode ser a capa",
  dicaTitulo: "De dia e na horizontal",
  dicaEvite: "Evite",
  dicaAssim: "Assim",
  // E1328, etapa D (regra W-1): as ações de uma foto (só depois de a tocar) e os opcionais em grupos fechados.
  usarComoCapa: "Usar como capa",
  remover: "Remover",
  fechar: "Fechar",
  grupos: {
    sugestoes: "O que achamos nas fotos",
    avisos: "Avisos das fotos",
    dicas: "Dicas de foto",
    fotografo: "Fotógrafo profissional",
    video: "Vídeo do imóvel",
    ia: "Leitura das fotos",
  },
} as const;

/** Passo 3. */
export const ENDERECO = {
  /** E1432 (mockup aprovado): a ordem dos rótulos é a do desenho. */
  buscar: "CEP ou endereço",
  rua: "Rua",
  numero: "Número",
  complemento: "Complemento",
  cep: "CEP",
  bairro: "Bairro",
  cidade: "Cidade",
  estado: "Estado",
  /** E1432: o pino do real arrasta-se (o mapa não), por isso "arraste o pino". */
  pino: "O pino está no lugar certo? Se não estiver, arraste o pino até a porta do imóvel.",
  /** Grupo C (t614/t621): o estado da caixa sem mapa, declarado só ao leitor de ecrã (o desenho aprovado não muda). */
  mapaVazio: "O mapa aparece quando a rua e a cidade estiverem preenchidas.",
  /**
   * E1432: o aviso que abre a etapa. A regra é a de hoje (o endereço exato sai com o aceite da candidatura ou com a
   * visita presencial confirmada); o mockup fala de "reserva confirmada", ver Dúvidas do PR.
   */
  aviso: {
    titulo: "Seu endereço exato fica protegido.",
    texto: "Ele não aparece no anúncio. Só compartilhamos o endereço com o morador depois que você aceita a candidatura ou confirma uma visita presencial.",
  },
  /** E1432 (Tela 3): como o anúncio mostra o lugar. */
  publica: {
    titulo: "Como o anúncio aparece",
    nota: "É assim que todos veem o seu imóvel: o bairro e a região, nunca a rua e o número.",
  },
} as const;

/** Passo 4. */
export const DETALHES = { quartos: "Quartos", banheiros: "Banheiros", area: "Área (m²)", pessoas: "Pessoas", vagas: "Vagas" } as const;

/** Passo 5 (E1325, do coordenador: "Comodidades · 1 de 3" e a frase do padrão mínimo). */
export const COMODIDADES = {
  parte: (n: number) => `Comodidades · ${n} de 3`,
  quarto: (n: number) => `Quarto ${n}`,
  adicionarCama: "Adicionar outra cama",
  exigidos: "Estes itens são exigidos para publicar.",
  pular: "Pular",
  extrasAjuda: "Opcionais. Abra só as categorias que valem para o imóvel.",
  semQuartos: "Informe os quartos no Passo 4 para escolher as camas.",
  // E1328, etapa D (coordenador, 06/12): o tipo da cama é escolhido pelo dono — nunca posto pelo sistema (W-3).
  escolhaTipo: "Qual cama?",
  trocarTipo: "Trocar tipo",
  cancelar: "Cancelar",
  // W-1: os obrigatórios para publicar ao lado do padrão mínimo (5.2); os opcionais em grupos fechados (5.3).
  internet: "Velocidade da internet",
  grupos: { dentro: "O que tem dentro", nivel: "Nível do imóvel", perto: "O que há perto", acessibilidade: "Acessibilidade" },
  grupoNoRascunho: "Aparece aqui com o rascunho gravado.",
  // W-3 (coordenador, decisão do #4425): o que a foto sugere aparece por marcar; só o toque do proprietário marca.
  sugeridasFoto: "Pela sua foto, parece que o imóvel tem isto. Confirme o que estiver certo.",
  naoEIsso: "Não é isso",
} as const;

/** Passo 6 (do coordenador: "cada um com a consequência numa linha"). */
export const REGRAS = [
  { chave: "pets", rotulo: "Aceita pets", consequencia: "Aparece no filtro Aceita pets." },
  { chave: "criancas", rotulo: "Aceita crianças", consequencia: "Aparece para quem busca com crianças." },
  { chave: "fumar", rotulo: "Permite fumar", consequencia: "O anúncio mostra que é permitido fumar." },
  { chave: "festas", rotulo: "Permite festas", consequencia: "O anúncio mostra que festas são permitidas." },
] as const;
export const ENTRADA = { pergunta: "Como se entra no imóvel?", ajuda: "O morador recebe isso depois de fechar contrato." } as const;
/** E1328 (etapa D, Passo 6, W-1): os opcionais do passo real em grupos fechados — PROPOSTA DE TEXTO. */
export const REGRAS_GRUPOS = {
  pets: "Condições para pets",
  convivencia: "Convivência",
  pedido: "Para quem vai pedir",
} as const;

/** Passo 7. */
export const TITULO = {
  titulo: "Título",
  descricao: "Descrição",
  contador: (n: number, max: number) => `${n} de ${max}`,
  sugestao: "Sugestão",
  sugestaoAjuda: "Escrita a partir das suas respostas. Edite antes de usar.",
  usar: "Editar e usar",
  maxTitulo: 60,
  maxDescricao: 600,
} as const;

/** Passo 7 no assistente real: o grupo fechado depois do conteúdo (W-1) — a sugestão de descrição, que o desenho não tem. */
export const TITULO_GRUPOS = {
  sugestaoDescricao: "Sugestão para a descrição",
} as const;

/** Passo 8 (W-3, do coordenador: a sugestão ao lado, "Usar a sugestão" e a caução como informação). */
export const PRECO = {
  campo: "Valor mensal (R$)",
  sugestao: (valor: string) => `Sugestão para imóveis parecidos: ${valor}`,
  usar: "Usar a sugestão",
  condominio: "Condomínio (R$)",
  contas: "Água, luz e gás, estimativa (R$)",
  caucao: (regra: string) => `Caução: ${regra}`,
} as const;

/** Passo 9 (W-3, do coordenador: a opção explícita "Já está livre"). */
export const DISPONIBILIDADE = {
  data: "Escolher a data",
  livre: "Já está livre",
  /** A linha da estadia, com o prazo do anúncio (o aprovado: 30 a 180). */
  estadia: (min: number | string, max: number | string) => `Estadia de ${min} a ${max} dias`,
  /** E1328 (etapa D, Passo 9, W-1): os opcionais do passo real em grupos fechados — PROPOSTA DE TEXTO. */
  grupos: {
    ate: "Disponível até",
    prazo: "Duração da estadia",
    calendario: "Calendário",
    faixas: "Faixas de prazo aceitas",
  },
} as const;

/** Passo 10. */
export const REVISAO = {
  /** Etapa 10 (coordenador, 11/12): uma só lista do que impede publicar, "Para publicar, falta: {n}". */
  falta: (n: number) => `Para publicar, falta: ${n}`,
  pronto: "Tudo pronto para publicar",
  resolver: "Resolver",
  operacao: "Quem opera o imóvel?",
  declaracoes: "Declarações",
  /** E1328 (decisão de 06/12): o documento e o aceite resolvem-se aqui, depois das declarações (onde o E104 os pôs). */
  antes: "Antes de publicar",
  /** E1436 (fatia 1): o título do bloco do documento na etapa 9, "Documentos e confiança" (do mockup). */
  documentoImovel: "Documento do imóvel",
  publicar: "Publicar anúncio",
  publicarMotivo: (n: number) => (n === 1 ? "Resolva o item acima para publicar." : `Resolva os ${n} itens acima para publicar.`),
  /**
   * E1328 (etapa D, Passo 10): os opcionais em grupos fechados, depois do bloco (W-1). PROPOSTA DE TEXTO. Decisão de
   * 06/12: sem "Como fica o anúncio" — a prévia lateral (computador) é a prévia inteira; não há outra dentro da página.
   */
  grupos: {
    identidade: "Verificar a identidade",
    melhorar: "Para melhorar",
    chacara: "Dados da chácara",
    foto: "Foto de perfil",
  },
} as const;

/** Erro de gravação (Passo 5, partes 2 e 3, no estado "com erro"). */
export const ERRO_GUARDAR = "Não foi possível guardar a última alteração. Tente de novo.";

/** Estado "com erro" de cada etapa: o campo e a mensagem (PROPOSTA DE TEXTO). */
export const ERRO_DA_ETAPA: Record<number, { campo: string; mensagem: string }> = {
  1: { campo: "tipo", mensagem: "Escolha um tipo para continuar." },
  2: { campo: "fotos", mensagem: "1 foto não subiu: o arquivo passa de 20 MB." },
  3: { campo: "numero", mensagem: "Informe o número." },
  4: { campo: "area", mensagem: "A área precisa ser maior que 0 m²." },
  5: { campo: "camas", mensagem: "Cada quarto precisa de pelo menos uma cama." },
  6: { campo: "entrada", mensagem: "Escolha como se entra no imóvel." },
  7: { campo: "descricao", mensagem: "A descrição precisa de pelo menos 60 caracteres." },
  8: { campo: "preco", mensagem: "Digite um valor mensal maior que zero." },
  9: { campo: "data", mensagem: "A data não pode ser no passado." },
  10: { campo: "publicar", mensagem: "Não foi possível publicar agora. Tente de novo em instantes." },
};
