/*
  E1471 (ferramentas do proprietário): A FONTE ÚNICA das ferramentas do dono. O cartão do Início (lib/painel/
  inicio-dono.ts), o grupo Ferramentas do menu (config/menu-por-papel.ts) e a página "Todas as ferramentas" leem daqui —
  o mesmo caminho pelos três, com os Ganhos sempre dentro (a falha da ronda das 12h de 12/12 não pode voltar).
  Fatia 5 (aditamento do Gerente de 12/12/2026, mockups unidos com a página viva — 22 telas de celular, 8 de computador):
  os quatro grupos da página viva com as 20 ferramentas, na ordem do mockup. Sem casa (tela 11), só as três de decidir
  funcionam; as outras nascem com a primeira casa. As descrições seguem as regras da casa: onde o mockup diz outra coisa
  (a caução "guardada na Viva", o limite das respostas), vale o texto regulado do código (relatado no PR). PURO.
*/
import { LIMITE_RESPOSTAS } from "../lib/respostas/regras.ts";

export type GrupoFerramenta = "analise" | "fechamento" | "protecao" | "operar";

export const GRUPOS_FERRAMENTAS: readonly { id: GrupoFerramenta; titulo: string; texto: string }[] = [
  { id: "analise", titulo: "Análise e cálculo", texto: "Faça as contas antes de anunciar, de mobiliar ou de mexer no preço." },
  { id: "fechamento", titulo: "Fechamento e documentos", texto: "Do orçamento ao contrato assinado, com os documentos de cada pagamento." },
  { id: "protecao", titulo: "Proteção e garantias", texto: "O que dá segurança à locação, dos dois lados." },
  { id: "operar", titulo: "Para operar", texto: "O dinheiro do mês e as conversas do dia a dia, sem repetir a mesma resposta." },
];

export type IdFerramenta =
  | "simulador"
  | "mobilia"
  | "impostos"
  | "carteira"
  | "comparar"
  | "preco-justo"
  | "desempenho"
  | "orcamentos"
  | "fechamento"
  | "contratos"
  | "recibos"
  | "agenda"
  | "garantias"
  | "verificacao"
  | "solicitacoes"
  | "seguro-incendio"
  | "ganhos"
  | "resumo"
  | "respostas"
  | "mensagens-programadas";

export interface FerramentaDoDono {
  id: IdFerramenta;
  rotulo: string;
  /** A linha curta (cartão do Início). */
  texto: string;
  /** A descrição da página "Todas as ferramentas". */
  descricao: string;
  /**
   * E1472 (1): a página e a URL próprias da ferramenta. As que moravam em telas de outras áreas (Contratos, Interessados,
   * Estadia, Conta) abrem em /dashboard/ferramentas/<nome>, com o Voltar e o título das ferramentas.
   */
  href: string;
  grupo: GrupoFerramenta;
  /** Só as três de decidir funcionam sem casa (tela 11); as outras nascem com a primeira casa. */
  soComCasa: boolean;
  /** Tela 11 (sem casas): a linha das de decidir. */
  textoSemCasa?: string;
  /** Selo no cartão (o seguro incêndio). */
  status?: string;
}

const F = (f: FerramentaDoDono) => f;

export const FERRAMENTAS_DONO: readonly FerramentaDoDono[] = [
  // Análise e cálculo
  F({
    id: "simulador",
    rotulo: "Simulador do imóvel",
    texto: "Rentabilidade e retorno com os seus números",
    descricao: "Os números da sua casa, com a taxa da Viva separada. Mexa nos valores e veja na hora.",
    href: "/dashboard/simulador",
    grupo: "analise",
    soComCasa: false,
    textoSemCasa: "Faça a conta com os valores da casa que quer anunciar.",
  }),
  F({
    id: "mobilia",
    rotulo: "Retorno da mobília",
    texto: "Em que mês a mobília se paga",
    descricao: "A mesma conta que aparece no cadastro do imóvel, no passo da mobília. Aqui pode refazê-la quando quiser.",
    href: "/dashboard/mobilia",
    grupo: "analise",
    soComCasa: false,
    textoSemCasa: "Veja se vale a pena mobiliar antes de anunciar.",
  }),
  F({
    id: "impostos",
    rotulo: "Impostos: PF ou PJ?",
    texto: "Pessoa física ou empresa, em estimativa",
    descricao: "A sua renda de aluguel, por mês, nos dois caminhos. Em estimativa.",
    href: "/dashboard/tributacao",
    grupo: "analise",
    soComCasa: false,
    textoSemCasa: "A estimativa com a renda que espera receber.",
  }),
  F({
    id: "carteira",
    rotulo: "Análise da carteira",
    texto: "Os seus imóveis lado a lado",
    descricao: "As suas casas juntas: ocupação, receita e vencimentos, num sítio só.",
    href: "/dashboard/carteira",
    grupo: "analise",
    soComCasa: true,
  }),
  F({
    id: "comparar",
    rotulo: "Comparar as minhas casas",
    texto: "As suas casas lado a lado",
    descricao: "A sua parte por mês em cada casa, nos últimos 6 meses.",
    href: "/dashboard/comparar-casas",
    grupo: "analise",
    soComCasa: true,
  }),
  F({
    id: "preco-justo",
    rotulo: "Preço Justo",
    texto: "O selo de cada casa e a validade",
    descricao: "O selo de cada casa, com a validade. O selo só existe enquanto a Viva for a mais barata para a mesma casa e o mesmo período.",
    href: "/dashboard/ferramentas/preco-justo",
    grupo: "analise",
    soComCasa: true,
  }),
  F({
    id: "desempenho",
    rotulo: "Desempenho do anúncio",
    texto: "Visitas, interessados e a nota",
    descricao: "Visitas, interessados e a nota de qualidade de cada anúncio, nos últimos 30 dias.",
    href: "/dashboard/ferramentas/desempenho-do-anuncio",
    grupo: "analise",
    soComCasa: true,
  }),
  // Fechamento e documentos
  F({
    id: "orcamentos",
    rotulo: "Orçamentos",
    texto: "Propostas numeradas para os interessados",
    descricao: "As propostas numeradas que você montou e enviou, com o estado de cada uma.",
    href: "/dashboard/ferramentas/orcamentos",
    grupo: "fechamento",
    soComCasa: true,
  }),
  F({
    id: "fechamento",
    rotulo: "Fechamento",
    texto: "Do aceite ao contrato, num fluxo só",
    descricao: "Verificação, garantia, entrega e contrato, num fluxo só, por contrato.",
    href: "/dashboard/ferramentas/fechamento",
    grupo: "fechamento",
    soComCasa: true,
  }),
  F({
    id: "contratos",
    rotulo: "Contratos e blocos",
    texto: "Os blocos e os recebimentos",
    descricao: "Os seus contratos, os blocos de cada um e os recebimentos que você declara.",
    href: "/dashboard/ferramentas/contratos-e-blocos",
    grupo: "fechamento",
    soComCasa: true,
  }),
  F({
    id: "recibos",
    rotulo: "Recibos e documentos",
    texto: "Emissão e histórico de comprovantes",
    descricao: "Cada pagamento confirmado gera o recibo de aluguel, com os dados fiscais da sua conta. Um por pagamento, guardado aqui.",
    href: "/dashboard/ferramentas/recibos-e-documentos",
    grupo: "fechamento",
    soComCasa: true,
  }),
  F({
    id: "agenda",
    rotulo: "Agenda e calendário",
    texto: "Veja visitas e manutenções",
    descricao: "Verde: visitas e vistorias. Azul: dias ocupados. Ponto vermelho: precisa da sua decisão.",
    href: "/dashboard/ferramentas/agenda-e-calendario",
    grupo: "fechamento",
    soComCasa: true,
  }),
  // Proteção e garantias
  F({
    id: "garantias",
    rotulo: "Garantia locatícia",
    texto: "A garantia de cada contrato",
    descricao: "O que guarda cada contrato: a caução ou o seguro-fiança, sem surpresas.",
    href: "/dashboard/ferramentas/garantia-locaticia",
    grupo: "protecao",
    soComCasa: true,
  }),
  F({
    id: "verificacao",
    rotulo: "Verificação de identidade",
    texto: "Documento e prova de vida",
    descricao: "Documento e prova de vida, para fechar com quem é quem diz ser.",
    href: "/dashboard/ferramentas/verificacao-de-identidade",
    grupo: "protecao",
    soComCasa: true,
  }),
  F({
    id: "solicitacoes",
    rotulo: "Solicitações de manutenção",
    texto: "Os chamados das suas casas",
    descricao: "Os chamados das suas casas, urgentes no topo e por prazo. É a mesma fila dos chamados da estadia, do seu lado.",
    href: "/dashboard/ferramentas/solicitacoes-de-manutencao",
    grupo: "protecao",
    soComCasa: true,
  }),
  F({
    id: "seguro-incendio",
    rotulo: "Seguro incêndio",
    texto: "Via parceiro, em estruturação",
    descricao: "Proteção contra incêndio do imóvel, contratada via parceiro.",
    href: "/dashboard/ferramentas/seguro-incendio",
    grupo: "protecao",
    soComCasa: true,
    status: "Em estruturação",
  }),
  // Para operar
  F({
    id: "ganhos",
    rotulo: "Ganhos",
    texto: "O valor mensal dos seus contratos",
    descricao: "O mês nas suas casas. O valor vai direto do morador para você; a Viva não recebe o aluguel.",
    href: "/dashboard/ferramentas/ganhos",
    grupo: "operar",
    soComCasa: true,
  }),
  F({
    id: "resumo",
    rotulo: "Resumo do mês",
    texto: "O mês fechado e o ano",
    descricao: "O mês fechado nas suas casas. É daqui que sai o relatório do ano para o seu contador.",
    href: "/dashboard/ferramentas/resumo-do-mes",
    grupo: "operar",
    soComCasa: true,
  }),
  F({
    id: "respostas",
    rotulo: "Respostas rápidas",
    texto: "Respostas salvas para a conversa",
    descricao: `Até ${LIMITE_RESPOSTAS} respostas salvas para usar na conversa com 1 toque. A mensagem do seu anúncio vem primeiro.`,
    href: "/dashboard/ferramentas/respostas-rapidas",
    grupo: "operar",
    soComCasa: true,
  }),
  F({
    id: "mensagens-programadas",
    rotulo: "Mensagens programadas",
    texto: "As mensagens de cada estadia",
    descricao: "As mensagens de cada estadia, enviadas sozinhas nas datas certas.",
    href: "/dashboard/ferramentas/mensagens-programadas",
    grupo: "operar",
    soComCasa: true,
  }),
];

/** O conjunto que esta conta vê: sem casa, só as três de decidir (tela 11). */
export function ferramentasVisiveis(ctx: { temImovel: boolean }): FerramentaDoDono[] {
  return FERRAMENTAS_DONO.filter((f) => !f.soComCasa || ctx.temImovel);
}

/** O cartão Ferramentas do Início: os atalhos curtos (com os Ganhos, cura E1467) e a porta para Todas as ferramentas. */
export const ATALHOS_DO_INICIO = ["simulador", "ganhos", "agenda", "recibos"] as const satisfies readonly IdFerramenta[];

/** Tela 11 (sem casas): o bloco do dia a dia. */
export const SEM_CASA_DIA = "Ganhos, agenda, recibos e o resumo do mês aparecem aqui quando a primeira casa entrar no ar.";

/*
  E1472 (ordem do Gerente de 12/12/2026): o padrão único dos fluxos das ferramentas. Cada ferramenta tem página e URL
  próprias; dentro delas o Voltar vai sempre a Todas as ferramentas (e o desta, ao Início), o título é o nome do cartão
  e o topo acende o Início, sem a subnavegação de outra área. As regras moram aqui, puras, e a casca as lê.
*/
export const HREF_FERRAMENTAS = "/dashboard/ferramentas";

/** E1472 (1): importar o calendário do Airbnb/Booking tem a página dele (antes caía em Meus imóveis). */
export const IMPORTAR_CALENDARIO = {
  id: "importar-calendario",
  rotulo: "Importar calendário",
  descricao: "Traga as datas ocupadas do Airbnb ou do Booking para o calendário de cada casa.",
  href: "/dashboard/ferramentas/importar-calendario",
} as const;

const PAGINAS: readonly { href: string; rotulo: string; descricao: string }[] = [...FERRAMENTAS_DONO, IMPORTAR_CALENDARIO];
const semBarra = (p: string) => p.split(/[?#]/)[0].replace(/\/+$/, "") || "/";

/** Decisão do Gerente (14/12): o nome de uma ferramenta é um só, o do cartão, à letra — o separador do navegador e o
 *  título da tela leem-no daqui. Uma ferramenta desconhecida lança (nenhum nome inventado na página). */
export function nomeDaFerramenta(href: string): string {
  const f = PAGINAS.find((x) => x.href === href);
  if (!f) throw new Error(`Ferramenta desconhecida: ${href}`);
  return f.rotulo;
}

/** A página de uma ferramenta (ou o índice Todas as ferramentas): é aqui que o cabeçalho fica estável. */
export function paginaDeFerramenta(pathname: string): boolean {
  const p = semBarra(pathname);
  return p === HREF_FERRAMENTAS || p.startsWith(`${HREF_FERRAMENTAS}/`) || PAGINAS.some((f) => f.href === p);
}

/** E1472 (2): para onde vai o Voltar do topo — o índice volta ao Início; cada ferramenta, ao índice; fora, null. */
export function voltarDaFerramenta(pathname: string): string | null {
  const p = semBarra(pathname);
  if (p === HREF_FERRAMENTAS) return "/dashboard";
  return paginaDeFerramenta(p) ? HREF_FERRAMENTAS : null;
}

/**
 * E1472 (3): o título (o nome do cartão, à letra) e a frase de finalidade da página da ferramenta; fora, null.
 * Decisão do Gerente (14/12): a finalidade é a frase da tela do mockup — a `descricao` do cartão alinha-se por ela.
 */
export function cabecalhoDaFerramenta(pathname: string): { titulo: string; finalidade: string } | null {
  const p = semBarra(pathname);
  const f = PAGINAS.find((x) => x.href === p);
  return f ? { titulo: f.rotulo, finalidade: f.descricao } : null;
}

/**
 * Decisão do Gerente (14/12): o subtítulo da página. Numa ferramenta, a frase da tela do mockup — a versão com os dados
 * da conta que a página tiver (`daTela`) ou, sem ela, a descrição do cartão (a mesma frase, sem números). Fora das
 * ferramentas, a frase de sempre da página.
 */
export function subtituloNaPagina(pathname: string, s: { padrao?: string; daTela?: string }): string | undefined {
  const c = cabecalhoDaFerramenta(pathname);
  return c ? (s.daTela ?? c.finalidade) : s.padrao;
}
