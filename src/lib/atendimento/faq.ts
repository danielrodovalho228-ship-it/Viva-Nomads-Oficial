/*
  Perguntas frequentes da Central de Ajuda. FONTE ÚNICA das respostas: as
  regras do produto (config/planos.ts, REGRAS_CONTRATO, CAUCAO_FRASE). A IA do
  PR 2 também responde a partir daqui. Puro (testável com node --test).
*/
import { REGRAS_CONTRATO, TEXTO_CARTEIRAS } from "../../config/planos.ts";
import { PALAVRA_CONFIRMACAO, PRAZOS, listaGuardadoPorLei, DIAS_DOS_BACKUPS } from "../conta/apagar-conta.ts";
import { comPortasDePrecos } from "../../config/precos-visivel.ts";
import { frasePrazo, frasePrazosManutencao } from "../../config/atendimento.ts";
import { TEXTO_REGRA_UNICA, TEXTO_RENOVACAO_COMISSAO, escadaTaxasCurta, escadaTaxasTexto, exemploCobranca } from "../cobranca/regra.ts";

/** E1111: o exemplo da cobrança, calculado pela regra. */
const EXEMPLO = exemploCobranca();
import { DOSSIE_EM_PDF } from "../caucao/prazos.ts";
import { ESPERA_REENVIO_S, TAMANHO_CODIGO, TEXTO_VALIDADE_CODIGO } from "../seguranca/codigo-acesso.ts";
import { PERDI_CELULAR, RECUPERAR_ACESSO, respostaDosPassos } from "../seguranca/portas-dificeis.ts";
import { HREF_NUNCA_PEDE_CODIGO, TITULO_NUNCA_PEDE_CODIGO } from "../seguranca/nunca-pede-codigo.ts";
import { REGRA_CAUCAO } from "../caucao-regra.ts";
import { REGRA_ANTIGOLPE } from "../seguranca/antigolpe.ts";
import {
  CONTRATAR_FOTOGRAFO,
  EMPRESAS_E_GESTORES_LANCAMENTO,
  VIRAR_PARCEIRO_LANCAMENTO,
} from "./parceiros-texto.ts";
import { OBRIGATORIOS_ROTULOS } from "../anuncio/prontidao.ts";
import { CONFERENCIA_PARTES, CONFERENCIA_VALIDADE, fraseConferenciaDevolve } from "../fiscal/conferir.ts";

export interface Pergunta {
  id: string;
  pergunta: string;
  resposta: string;
  /** Palavras que a busca também reconhece. */
  termos: string[];
  /** Resposta diferente conforme quem lê (ex.: só quem tem contrato ativo vê a opção de manutenção). */
  porPerfil?: Partial<Record<PerfilAjuda, string>>;
  /** E71 (lacuna da varredura de 23/10): para onde a resposta leva quando o tema tem página própria. */
  links?: { rotulo: string; href: string }[];
}

const LINK_PRECOS = { rotulo: "Ver os preços e a taxa de serviço", href: "/precos" };
const LINK_SEGURANCA = { rotulo: "Como a Viva protege você", href: "/seguranca" };
/** Segurança F3c: a página do código. */
const LINK_NUNCA_PEDE_CODIGO = { rotulo: TITULO_NUNCA_PEDE_CODIGO, href: HREF_NUNCA_PEDE_CODIGO };

/** Quem está lendo a Central de Ajuda. */
/** E1365/E1378 — definição validada pelo coordenador (corrigida a 10/12/2026), à letra. Não mudar sem nova validação. */
export const LIMPEZA_DO_PROPRIETARIO =
  "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída ou durante a estadia, o que cada uma inclui e quanto custa: à parte ou já dentro do valor mensal. Tudo aparece no anúncio antes de você pedir para morar. A Viva não faz limpeza.";

export type PerfilAjuda = "visitante" | "sem_contrato" | "com_contrato";

// Prazos e exemplos da manutenção: fonte única em config/atendimento.ts (o seletor do formulário usa os mesmos).
const PRAZOS_MANUTENCAO = frasePrazosManutencao();
// E940: o destino do dano — o dossiê (a Viva não decide) e a seguradora de quem tiver seguro próprio. A Viva ainda não
// oferece seguro (config/situacao-viva.ts): nada aqui promete esse produto. O mesmo dossiê de TEXTO_VIVA_NAO_DECIDE.
const DESTINO_DO_DANO = `Se o dano virar desconto na caução e as partes não concordarem, a Viva não decide: entrega ${DOSSIE_EM_PDF} às duas partes. Quem tiver seguro próprio usa o mesmo dossiê com a sua seguradora (a Viva ainda não oferece seguro).`;

export const FAQ: Pergunta[] = [
  {
    id: "caucao",
    pergunta: "Como funciona a caução?",
    // ORDEM-DUET-1826 (coordenador): a regra pública, só pela constante (fonte única com as páginas).
    resposta: `A caução é de ${REGRA_CAUCAO}, paga direto ao proprietário, à vista, no início de cada bloco do contrato.`,
    termos: ["caucao", "deposito", "garantia", "poupanca", "devolucao"],
  },
  {
    id: "custo-anunciar",
    pergunta: "Quanto custa anunciar?",
    resposta: `${TEXTO_REGRA_UNICA} Faixas por imóveis ativos (publicados, com documento aprovado e calendário em dia): ${escadaTaxasCurta()}. ${TEXTO_CARTEIRAS} Exemplo: contrato de ${EXEMPLO.meses} meses a ${EXEMPLO.aluguel} por mês, na faixa de ${EXEMPLO.pct}: valor mensal × meses = ${EXEMPLO.total}, taxa ${EXEMPLO.comissao}. ${TEXTO_RENOVACAO_COMISSAO}`, // E836/E906: sem remissão a /precos (página suspensa).
    termos: ["preco", "taxa", "anunciar", "comissao", "mensalidade", "quanto custa", "airbnb", "12"],
    links: comPortasDePrecos([LINK_PRECOS]),
  },
  {
    id: "como-virar-parceiro",
    pergunta: "Como posso virar parceiro da Viva?",
    // E1368 (09/12): remete à entrada do avaliador; antes, tipos de serviço, modo parceiro e o pedido em /parceiros. Os
    // termos dos serviços (fotografo, servico, limpeza, seguro, mobilia) saem junto: a resposta já não fala deles.
    resposta: `${VIRAR_PARCEIRO_LANCAMENTO} ${EMPRESAS_E_GESTORES_LANCAMENTO}`,
    termos: ["parceiro", "parceria", "virar parceiro", "modo parceiro", "cadastro", "cnpj", "mei", "empresa", "gestor"],
  },
  {
    // Correção 62-B3: a entrada do avaliador credenciado. E1365 (Gerente, 09/12/2026): avalia ANTES de o anúncio ganhar o
    // selo; a verificação do estado à entrada é entre morador e proprietário, não do avaliador.
    id: "como-ser-avaliador",
    pergunta: "Como ser avaliador credenciado",
    resposta:
      "O avaliador credenciado avalia o imóvel pelo checklist da Viva antes de o anúncio ganhar o selo. É independente: a Viva sugere os avaliadores da cidade, o dono escolhe quem quer e o avaliador define o próprio valor e prazo. Para pedir o credenciamento, abra a página Seja avaliador credenciado (em Parceiros) e toque em Pedir credenciamento: é um só pedido, mesmo para quem ainda não é parceiro. A Viva pede a identidade verificada, quando a verificação estiver disponível (está em preparação), CNPJ válido (CPF não é aceito), experiência comprovada, o aceite do código de conduta e uma avaliação de teste revisada antes da primeira real.",
    termos: ["avaliador", "avaliador credenciado", "credenciamento", "avaliacao de imovel", "avaliar imoveis", "laudo"],
  },
  // E1368 (Gerente, 09/12): saiu o artigo "Taxa de serviço dos parceiros" (taxa-parceria). Descrevia publicamente o
  // modelo da parceria de serviços (10% sobre o serviço), que não existe no lançamento.
  {
    id: "contratar-fotografo",
    pergunta: "Contratar um fotógrafo para o meu imóvel",
    // E1368 (09/12): sem a remissão a /parceiros/buscar e /parceiros/fotografos (fotografia é serviço, fora do lançamento).
    resposta: CONTRATAR_FOTOGRAFO,
    termos: ["fotografo", "fotografos", "contratar fotografo", "fotos profissionais", "cep", "ensaio"],
  },
  {
    id: "inquilino-paga",
    pergunta: "O morador paga alguma taxa para a plataforma?",
    resposta:
      // E939: a taxa do proprietário é a escada (fonte única das taxas), não um número fixo.
      `Não. Buscar, se candidatar, publicar um Pedido de Moradia e conversar não têm custo para o morador. A taxa de serviço é cobrada só do proprietário, sobre o valor mensal × os meses do período, uma vez por contrato e uma vez por renovação, e diminui com o número de imóveis ativos dele (${escadaTaxasTexto()}). O valor mensal e a caução não passam pela plataforma.`,
    termos: ["taxa", "inquilino", "morador", "custo", "gratis"],
    links: comPortasDePrecos([LINK_PRECOS]),
  },
  {
    id: "prazo",
    pergunta: "Qual o prazo mínimo e máximo da estadia?",
    resposta: `Estadias de 30 a ${REGRAS_CONTRATO.prazoMaxDias} dias.`,
    termos: ["prazo", "minimo", "maximo", "meses", "dias", "duracao"],
  },
  {
    id: "renovar",
    pergunta: "Posso renovar o contrato?",
    resposta: `Sim, enquanto o total não passar de ${REGRAS_CONTRATO.prazoMaxDias} dias. A renovação só vale com o aceite do proprietário e do morador, e é cobrada à parte do proprietário: a taxa da faixa dele sobre o valor mensal × os meses do período renovado (cada período é cobrado uma só vez). Depois de ${REGRAS_CONTRATO.prazoMaxDias} dias, é preciso um novo contrato.`,
    termos: ["renovar", "renovacao", "prorrogar", "estender"],
  },
  {
    id: "anuncio-nao-publica",
    pergunta: "Por que meu anúncio não publica?",
    resposta:
      // Mesma lista da prontidão (lib/anuncio/prontidao): o que o FAQ diz é o que o Publicar confere.
      `Para publicar, o anúncio precisa de: ${OBRIGATORIOS_ROTULOS.map((r) => r.charAt(0).toLowerCase() + r.slice(1)).join("; ")}. Selo Pronto para Morar e vídeo ajudam, mas não impedem a publicação. Em Anúncios e na etapa Revisão aparece exatamente o que falta. Se o documento está "Em análise", é só aguardar: avisamos por e-mail quando for aprovado.`,
    termos: ["publicar", "anuncio", "documento", "analise", "fotos", "travado"],
  },
  {
    // E1365 (Gerente, 09/12/2026) e E1378 (10/12/2026): a definição validada pelo coordenador abre a resposta. A Viva não
    // faz limpeza; o dono decide se a cobra à parte ou já dentro do valor mensal.
    id: "limpeza-estadia",
    pergunta: "Quem cuida da limpeza do imóvel?",
    resposta: `${LIMPEZA_DO_PROPRIETARIO} No editor do anúncio, em Limpeza durante a estadia, você escolhe quantas limpezas por mês (1, 2 ou 4) e o que cada uma inclui.`,
    termos: ["limpeza", "faxina", "durante a estadia", "limpeza de entrada", "limpeza de saida"],
  },
  {
    id: "email-confirmacao",
    pergunta: "Não recebi o código de acesso",
    resposta:
      // E861: o chamado comum declara o prazo do canal suporte (fonte do atendimento).
      // E942: a validade do código (10 minutos, uma só vez), pela fonte única do código de acesso.
      `A Viva Nomads não manda link de confirmação: a conta é criada e confirmada pelo código de ${TAMANHO_CODIGO} dígitos que chega no seu e-mail. O código vale ${TEXTO_VALIDADE_CODIGO} e só funciona uma vez. Confira a caixa de spam e as abas Promoções/Atualizações. Se não estiver lá, espere ${ESPERA_REENVIO_S} segundos e toque em \"Reenviar código\" na tela Entrar. Persistindo, abra um chamado: ${frasePrazo("p3")}`,
    termos: ["email", "codigo", "confirmacao", "confirmar", "nao recebi", "spam"],
    links: [LINK_NUNCA_PEDE_CODIGO],
  },
  {
    id: "senha",
    pergunta: "Esqueci minha senha",
    resposta:
      "Você não precisa de senha: em Entrar, digite o seu e-mail e use o código de 6 dígitos que enviamos. Se você criou uma senha e a esqueceu, em Entrar escolha \"Entrar com senha\" e toque em \"Esqueci minha senha\": enviamos um link para criar uma nova. Nunca pedimos a sua senha — nem por chamado, nem por e-mail.",
    termos: ["senha", "esqueci", "redefinir", "acesso"],
    links: [LINK_NUNCA_PEDE_CODIGO],
  },
  // Segurança F3b: as portas difíceis, pelos passos da fonte única (lib/seguranca/portas-dificeis.ts).
  {
    id: PERDI_CELULAR.id,
    pergunta: PERDI_CELULAR.pergunta,
    resposta: respostaDosPassos(PERDI_CELULAR),
    termos: ["celular", "perdi", "roubado", "roubaram", "furtado", "aparelho", "sessao"],
  },
  {
    id: RECUPERAR_ACESSO.id,
    pergunta: RECUPERAR_ACESSO.pergunta,
    resposta: respostaDosPassos(RECUPERAR_ACESSO),
    termos: ["recuperar", "perdi o email", "sem acesso", "trocar email", "acesso"],
    links: [{ rotulo: "Fale com a Viva", href: "/ajuda/fale-com-a-viva?novo=1" }, LINK_NUNCA_PEDE_CODIGO],
  },
  {
    id: "contato",
    pergunta: "Por que não vejo o telefone do proprietário (ou do morador)?",
    resposta:
      "Para a sua segurança, a conversa acontece toda pela plataforma: telefone, e-mail e redes sociais aparecem como \"contato protegido\". Assim tudo fica registrado e vale como prova se houver qualquer problema.",
    termos: ["telefone", "whatsapp", "contato", "zap", "numero"],
    links: [LINK_SEGURANCA],
  },
  {
    id: "manutencao",
    pergunta: "Algo quebrou no imóvel. O que eu faço?",
    resposta: `Entre na sua conta e abra pelo seu contrato ("Problema com isto?"). ${PRAZOS_MANUTENCAO} ${DESTINO_DO_DANO}`,
    termos: ["manutencao", "quebrou", "conserto", "chuveiro", "agua", "luz", "vazamento"],
    porPerfil: {
      sem_contrato: `O pedido de manutenção é aberto pelo contrato ("Problema com isto?" em Contratos) e aparece para quem tem contrato ativo pela plataforma. ${PRAZOS_MANUTENCAO} ${DESTINO_DO_DANO}`,
      com_contrato: `Abra um chamado em "Manutenção no imóvel" (ou pelo "Problema com isto?" no seu contrato). ${PRAZOS_MANUTENCAO} ${DESTINO_DO_DANO}`,
    },
  },
  {
    id: "golpe",
    pergunta: "Pediram para eu pagar algo fora do contrato. É seguro?",
    resposta:
      // E861: o golpe declara a prioridade E o prazo do canal suporte (frase p1 do atendimento).
      `O valor mensal e a caução são pagos direto ao proprietário, como está no contrato assinado pela plataforma: isso é o normal. Não pague nada que não esteja no contrato nem que tenha sido combinado fora da conversa da Viva, como um sinal para segurar o imóvel antes de assinar. A Viva Nomads nunca pede Pix ou depósito. Abra um chamado em "Segurança, golpe ou pagamento por fora". ${frasePrazo("p1")}`,
    termos: ["golpe", "pix", "por fora", "fraude", "pagamento"],
    links: [LINK_SEGURANCA],
  },
  {
    // E1491: a regra pública anti-golpe, com o texto exacto (fonte única em antigolpe.ts).
    id: "nunca-pede-acesso",
    pergunta: "A Viva pode pedir para instalar um programa, acessar o meu celular ou passar uma senha?",
    resposta: REGRA_ANTIGOLPE,
    termos: ["programa", "instalar", "acesso remoto", "senha", "codigo", "golpe", "celular", "computador"],
    links: [LINK_SEGURANCA],
  },
  {
    // E887 (lacuna A-276): como conferir um documento — os mesmos textos da página /conferir (fonte única em fiscal/conferir).
    id: "conferir-documento",
    pergunta: "Como confiro se um documento da Viva é verdadeiro?",
    resposta: `Todo documento gerado pela Viva Nomads (recibo, contrato, laudo, vistoria do imóvel) traz no rodapé um código de conferência de 32 letras e números, depois de "com o código". Abra a página Conferir documento e digite o código (ou use o link impresso no documento). O número do documento sozinho não confere nada. ${fraseConferenciaDevolve()} ${CONFERENCIA_PARTES} ${CONFERENCIA_VALIDADE}`,
    termos: ["conferir", "verificar", "autenticidade", "verdadeiro", "falso", "codigo de conferencia", "recibo", "documento", "validade"],
    links: [{ rotulo: "Conferir um documento", href: "/conferir" }],
  },
  {
    // E907: o caminho da exclusão da conta — os mesmos fatos da página /excluir-conta (dois caminhos, bloqueio, prazos).
    id: "excluir-conta",
    pergunta: "Como excluo a minha conta?",
    resposta:
      // PROPOSTA DE TEXTO (E1349 / ORDEM-DUET-1992): o fluxo novo (o antigo, por e-mail e sem entrar, saiu com a 0385).
      `Na sua conta, no site ou no app: Conta › Privacidade › "Apagar minha conta". Para confirmar, escreva ${PALAVRA_CONFIRMACAO} e o código novo que enviamos para o seu e-mail. Sem entrar, a página Excluir conta explica o que apagamos e o que fica guardado. Com contrato, caução, pagamento, encerramento ou chamado em aberto, a exclusão fica bloqueada até o encerramento: a tela mostra o que falta fechar. Apagamos o perfil, os favoritos, as buscas salvas, os avisos, os pedidos de moradia e os anúncios e mensagens sem contrato. O que a lei nos obriga a guardar (${listaGuardadoPorLei()}) fica guardado, só com acesso da equipe, durante o prazo legal. Hoje, guardamos esses dados por ${PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato. A exclusão é feita na hora da confirmação; cópias em backups de segurança são apagadas em até ${DIAS_DOS_BACKUPS} dias.`,
    termos: ["excluir", "apagar", "deletar", "encerrar conta", "excluir conta", "sair da viva", "dados pessoais"],
    links: [{ rotulo: "Excluir a conta", href: "/excluir-conta" }],
  },
  {
    id: "cancelar-pedido",
    pergunta: "Como cancelo um Pedido de Moradia?",
    resposta: "Em Pedidos de moradia, abra o seu pedido e use \"Pausar\" ou \"Marcar atendido\". Ele sai do mural na hora.",
    termos: ["cancelar", "pedido", "pausar", "excluir pedido"],
  },
];

/** A resposta certa para quem está lendo. */
export function respostaPara(p: Pergunta, perfil: PerfilAjuda): string {
  return p.porPerfil?.[perfil] ?? p.resposta;
}

function normalizar(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Busca simples por palavras (pergunta, resposta e termos). */
export function buscarFaq(consulta: string, lista: Pergunta[] = FAQ): Pergunta[] {
  const palavras = normalizar(consulta)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3);
  if (palavras.length === 0) return lista;
  return lista
    .map((p) => {
      const alvo = normalizar(`${p.pergunta} ${p.resposta} ${p.termos.join(" ")}`);
      const pontos = palavras.reduce((s, w) => s + (alvo.includes(w) ? (p.termos.some((t) => normalizar(t).includes(w)) ? 3 : 1) : 0), 0);
      return { p, pontos };
    })
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .map((x) => x.p);
}
