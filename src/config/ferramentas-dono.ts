/*
  E1471, fatia 1 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): A FONTE ÚNICA das
  ferramentas do dono. O cartão do Início (lib/painel/inicio-dono.ts), o grupo Ferramentas do menu
  (config/menu-por-papel.ts) e a página "Todas as ferramentas" leem daqui — o mesmo conjunto pelos três caminhos, com
  os Ganhos sempre dentro (a falha da ronda das 12h de 12/12 não pode voltar).
  Dois grupos: Para decidir (funcionam sem casa) e Para o dia a dia (nascem com a primeira casa).
  As fatias seguintes (F2–F4) acrescentam aqui as ferramentas novas, com a tela de cada uma. PURO.
*/

export type GrupoFerramenta = "decidir" | "dia";

export const GRUPOS_FERRAMENTAS: readonly { id: GrupoFerramenta; titulo: string; texto: string }[] = [
  { id: "decidir", titulo: "Para decidir", texto: "Faça as contas antes de anunciar, de mobiliar ou de crescer a carteira." },
  { id: "dia", titulo: "Para o dia a dia", texto: "O que entra, o que está marcado e os comprovantes de cada pagamento." },
];

export interface FerramentaDoDono {
  id: "simulador" | "mobilia" | "impostos" | "carteira" | "ganhos" | "agenda" | "recibos" | "comparar";
  rotulo: string;
  /** A linha curta (cartão do Início). */
  texto: string;
  /** A descrição da página "Todas as ferramentas". */
  descricao: string;
  href: string;
  grupo: GrupoFerramenta;
  /** As do dia a dia só existem com a primeira casa (as de decidir funcionam sem casa). */
  soComCasa: boolean;
  /** Pista 4, ronda 7 (tela 11): a descrição para quem ainda não tem casa (só as que funcionam sem casa). */
  textoSemCasa?: string;
}

export const FERRAMENTAS_DONO: readonly FerramentaDoDono[] = [
  {
    id: "simulador",
    rotulo: "Simulador do imóvel",
    texto: "Rentabilidade e retorno com os seus números",
    descricao: "Com os seus números: quanto o imóvel rende por mês, a comparação com o contrato tradicional, o payback e o ROI da mobília.",
    href: "/dashboard/simulador",
    grupo: "decidir",
    soComCasa: false,
    textoSemCasa: "Faça a conta com os valores da casa que quer anunciar.",
  },
  {
    id: "mobilia",
    rotulo: "Retorno da mobília",
    texto: "Em que mês a mobília se paga",
    descricao: "Quanto custa mobiliar e em quantos meses a renda paga a mobília.",
    href: "/dashboard/mobilia",
    grupo: "decidir",
    soComCasa: false,
    textoSemCasa: "Veja se vale a pena mobiliar antes de anunciar.",
  },
  {
    id: "impostos",
    rotulo: "Impostos: PF ou PJ?",
    texto: "Pessoa física ou empresa, em estimativa",
    descricao: "A mesma renda como pessoa física e como empresa, lado a lado, em estimativa.",
    href: "/dashboard/tributacao",
    grupo: "decidir",
    soComCasa: false,
    textoSemCasa: "A estimativa com a renda que espera receber.",
  },
  {
    id: "carteira",
    rotulo: "Análise da carteira",
    texto: "Os seus imóveis lado a lado",
    descricao: "Com 3 imóveis ativos ou mais: ocupação, receita e vencimentos de todos juntos.",
    href: "/dashboard/carteira",
    grupo: "decidir",
    // Pista 4, ronda 7: a tela 11 do mockup não a mostra sem casa (abre com 3 imóveis ativos ou mais).
    soComCasa: true,
  },
  {
    id: "ganhos",
    rotulo: "Ganhos",
    texto: "O valor mensal dos seus contratos",
    descricao: "O valor mensal de cada contrato em vigência ou a começar, somado, contrato a contrato.",
    href: "/dashboard/ganhos",
    grupo: "dia",
    soComCasa: true,
  },
  {
    id: "agenda",
    rotulo: "Agenda e calendário",
    texto: "Veja visitas e manutenções",
    descricao: "Visitas, entradas, saídas e datas bloqueadas de todos os imóveis num calendário só.",
    href: "/dashboard/agenda",
    grupo: "dia",
    soComCasa: true,
  },
  {
    id: "recibos",
    rotulo: "Recibos e documentos",
    texto: "Emissão e histórico de comprovantes",
    descricao: "O recibo de cada pagamento, os contratos e os seus dados fiscais.",
    href: "/dashboard/recibos",
    grupo: "dia",
    soComCasa: true,
  },
  {
    id: "comparar",
    rotulo: "Comparar casas",
    texto: "As suas casas lado a lado",
    descricao: "O total por mês, os quartos e o selo Preço justo de cada casa, com até quando o selo vale.",
    href: "/dashboard/comparar-casas",
    grupo: "dia",
    soComCasa: true,
  },
];

/** O conjunto que esta conta vê: sem casa, só as de decidir. */
export function ferramentasVisiveis(ctx: { temImovel: boolean }): FerramentaDoDono[] {
  return FERRAMENTAS_DONO.filter((f) => !f.soComCasa || ctx.temImovel);
}

/** Pista 4, ronda 7 (tela 11 do mockup): o bloco do dia a dia para quem ainda não tem casa. */
export const SEM_CASA_DIA = "Ganhos, agenda, recibos e o resumo do mês aparecem aqui quando a primeira casa entrar no ar.";
