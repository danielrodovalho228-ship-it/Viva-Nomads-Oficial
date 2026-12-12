/** Tipos centrais do domínio Viva Nomads. */

import type { InternetTier } from "./internet";

export type UserRole = "owner" | "tenant" | "admin";

export type PropertyStatus = "draft" | "active" | "paused";

export type WorkspaceType = "coworking" | "meeting_room" | "cafe";

/** Regime de despesas de consumo (Atualização 6). */
export type UtilitiesMode = "fixed" | "real";

export interface Workspace {
  name: string;
  type: WorkspaceType;
  distanceM: number;
}

/** Categorias de comodidades exibidas na página (rodada de enriquecimento). */
export type AmenityCategory = "trabalho" | "cozinha" | "conforto" | "edificio" | "seguranca";

export interface AmenityGroup {
  category: AmenityCategory;
  items: string[];
}

/** Categorias de proximidades úteis para o público profissional. */
/** E1434: as categorias do "O que há perto", na ordem do mockup (src/lib/proximidades/osm.ts, ORDEM_CATEGORIAS). */
export type ProximityCategory = "saude" | "educacao" | "mercado" | "comer_beber" | "bem_estar" | "trabalho" | "transporte" | "lazer";

export interface Proximity {
  category: ProximityCategory;
  name: string;
  /** Texto livre ANTIGO ("10 min a pé"); PERTO-B: não vai mais à tela (tempo só calculado). */
  note?: string;
  /** PERTO-B (0238): tipo do lugar (hospital, escola…), origem e distância/tempo CALCULADOS. */
  tipo?: string | null;
  origem?: "osm" | "manual";
  distanciaM?: number | null;
  tempoMin?: number | null;
  tempoModo?: "a_pe" | "carro" | null;
  /** Endereço do LUGAR (manual), geocodificado no servidor. */
  endereco?: string | null;
  /** "Não mostrar" escolhido pelo dono. */
  oculto?: boolean;
}

export interface Review {
  /** id da avaliação (avaliações reais). */
  id?: string;
  author: string; // primeiro nome
  rating: number; // 0–5
  comment: string;
  date?: string; // ISO
  /** Resposta pública do proprietário (0128), se houver. */
  reply?: string;
  /** Prompt 61-A: cidade do perfil de quem avaliou e a data da conta ("na Viva desde [ano]"). */
  cidade?: string | null;
  desde?: string | null;
  /** 63-B: quem avaliou tem o selo "LinkedIn conectado" (só o sim; nada do LinkedIn em si). */
  linkedinConectado?: boolean;
  /** E174-B: domínio do vínculo profissional confirmado de quem avaliou (só o domínio). */
  vinculoDominio?: string | null;
}

/** Perfil público do proprietário (bloco de confiança). */
export interface OwnerProfile {
  name: string;
  avatarUrl?: string;
  memberSince?: string; // ISO — "no Viva Nomads desde…"
  responseRate?: number; // 0–100
  verified?: boolean;
}

export interface Property {
  id: string;
  /** E571: anúncio de teste, só na busca da conta de teste logada (nunca sai no JSON-LD nem para o público). */
  deTeste?: boolean;
  title: string;
  description: string;
  propertyType: string; // Apartamento, Casa, Studio...
  city: string;
  state: string;
  neighborhood: string; // região aproximada (público)
  exactAddress?: string; // endereço exato (liberado após aceite — LGPD)
  lat: number;
  lng: number;
  bedrooms: number;
  bathrooms: number;
  areaM2: number;
  minPeriodDays: number;
  monthlyPrice: number;
  /** Custo total do mês (calcularTotalMensal): preenchido na /buscar para filtro, ordem e pino. */
  totalMes?: number;
  /** Equivalente mensal que o dono informou ter no Airbnb (opcional; 0130). Só o dono lê de volta no editor. */
  airbnbMonthlyPrice?: number;
  /** Selo "Preço justo": aluguel abaixo do Airbnb informado (coluna gerada da 0130). */
  precoJusto?: boolean;
  /** E399-C (chave PRECO_JUSTO_COMPARADOR): a comparação mostrada na ficha — só quando há selo. */
  comparacaoAirbnb?: { totalAirbnb30: number; diferenca: number; consultadoEm: string; simulado: boolean } | null;
  /** E399-C pacote 5: só na lista do DONO — sem selo porque o total ficou igual/acima de 30 noites no Airbnb. */
  avisoPrecoJusto?: { valorAirbnb: number; ate: number } | null;
  // Despesas de consumo (Atualização 6)
  utilitiesMode: UtilitiesMode;
  utilitiesEstimate: number; // R$/mês (regime fixo)
  utilitiesOverageMargin: number; // % de tolerância antes de cobrança complementar
  // Taxa de limpeza/preparação (Bloco B — rodada 5)
  prepFee: number; // limpeza profunda antes da entrada (única, obrigatória)
  checkoutCleaningEnabled: boolean; // limpeza de saída opcional
  checkoutCleaningFee: number; // valor da limpeza de saída, se ativa
  // Diferenciais para o público profissional (Atualizações 7 e 10)
  issuesInvoice: boolean; // emite Nota Fiscal
  acceptsInsurance: boolean; // aceita seguro-fiança
  rating: number; // média de avaliações (0–5)
  reviewCount: number;
  status: PropertyStatus;
  // Selos em camadas (Atualização 11)
  readyToLiveBadge: boolean; // selo base "Pronto para Morar"
  readyToLiveScore: number; // 0–100
  tagHomeOffice: boolean; // etiqueta "Para trabalhar de casa"
  tagWorkLocated: boolean; // etiqueta "Bem localizado para trabalho"
  tagCondoApproved: boolean; // etiqueta "Aceito em condomínio"
  // Perfil operador (Atualização 12)
  ownershipType: "own" | "subleased" | "managed";
  subleaseAuthorized?: boolean;
  /** Dono: o documento da operação (autorização/procuração) já está anexado (0091). */
  autorizacaoAnexada?: boolean;
  /** Administrado: "contrato_gestao" ou "procuracao" (só o dono lê; 0234). */
  subleaseDocTipo?: string;
  /** Privacidade e acesso declarados pelo anunciante (0116). Indefinido = banco sem a coluna. */
  privacidade?: import("./anuncio/privacidade").Privacidade;
  // Qualidade do anúncio (rodada 11) — derivado da quantidade de fotos
  qualityTier?: "padrao" | "completo" | "premium";
  videoUrl?: string; // walk-through em vídeo — reduz o atrito de alugar sem visita
  videoArquivo?: string; // vídeo enviado pelo dono (bucket anuncio-videos, caminho "<uid>/<arquivo>")
  videoArquivoUrl?: string; // endereço assinado para tocar o vídeo enviado (montado no servidor, só da página pública)
  photos: string[]; // placeholders por enquanto
  amenities: string[];
  /** Chaves de filtro da busca (wifi/cozinha/garagem/lavar) — lista pública carrega só estas (ordem 583d2e71). */
  comodidadesFiltro?: string[];
  /** E1390: itens de acessibilidade marcados pelo proprietário (imovel_estrutura), para o filtro da busca. */
  acessibilidade?: string[];
  workFeatures: string[];
  internetTier?: InternetTier; // qualidade da internet por categoria de uso (rodada 20)
  nearbyWorkspaces: Workspace[];
  ownerName: string;
  ownerId?: string; // dono do imóvel (para saber se o visitante é o próprio dono)
  /** E574: o dono é PJ/MEI e DECLAROU emitir nota fiscal da locação (filtro "Emite nota fiscal" da busca). */
  emiteNotaDono?: boolean;
  createdAt?: string; // data de cadastro (ISO) — ordenação "Adicionados recentemente"
  // ── Enriquecimento da página (todos opcionais; a seção some quando ausente) ──
  parkingSpots?: number; // vagas
  condoFee?: number; // condomínio (R$/mês), separado das contas de consumo
  descricaoGeradaPorIa?: boolean; // auditoria: descrição gerada por IA
  availableFrom?: string; // ISO — "disponível a partir de"
  /** Prompt 53: datas bloqueadas de hoje em diante (do dono ou importadas do Airbnb/Booking) — só datas, para a busca. */
  bloqueios?: { inicio: string; fim: string }[];
  /** E1298: a ocupação (bloqueios + contratos ativos) foi lida? false = a leitura falhou e a busca avisa. */
  ocupacaoConferida?: boolean;
  furnished?: boolean; // mobiliado
  petsAllowed?: boolean;
  /** Regras detalhadas de pets (espécies, porte, quantidade, reforço de Caução). */
  petsRegras?: import("@/lib/anuncio/pets-regras").RegrasPets;
  /** E660: ficha "o que tem dentro" (camas/ar por quarto, enxoval, cozinha); requer a migração 0316. */
  fichaDentro?: import("@/lib/ficha-dentro/ficha-dentro").FichaDentro;
  /** 61-B (0225): tipo de entrada (público), mensagem a quem vai pedir e "o que considerar antes de pedir". */
  chegadaEPedido?: import("@/lib/anuncio/chegada-e-pedido").ChegadaEPedido;
  /** Pacote de limpeza durante a estadia (ordem 4c74ac38; requer migração 0144). */
  limpezaEstadia?: import("@/lib/anuncio/limpeza-estadia").LimpezaEstadia;
  /** CAMPOS-1 (0233): regras da casa estruturadas — silêncio, fumo, festas, visitas. Só o que o dono definiu. */
  regrasCasa?: import("@/lib/anuncio/regras-casa").RegrasCasa;
  /** CAMPOS-2 (0235): incluído no preço, áreas do condomínio, andar/elevador, janela de entrada/saída, detalhe da vaga. */
  detalhesAnuncio?: import("@/lib/anuncio/detalhes-anuncio").DetalhesAnuncio;
  /** Negociação pública (aceita? itens; desconto por estadia longa) — prompt 17 §8, requer 0152. */
  negociacao?: import("@/lib/anuncio/negociacao").Negociacao;
  /** Velocidade da internet informada pelo dono (Mbps), opcional — requer 0152. */
  internetMbps?: number;
  /** Internet MEDIDA no imóvel (Prompt 57): a última medição validada do dono, vigente. Nunca a do morador. */
  internetMedida?: import("@/lib/internet-medida").Medicao;
  /** Adendo 59.1: nível Essencial/Conforto/Premium (imovel_nivel; não é selo nem posição). */
  nivel?: import("@/config/niveis").NivelOuAdequacao | null;
  /** Prompt 62-A, Parte 2: o nível tem laudo de avaliação vigente (imovel_nivel.nivel_vistoriado_em). */
  nivelVistoriado?: boolean;
  /** Filtros pacote 1: classe de ruído declarada (imovel_nivel.ruido_classe); null = não declarada. */
  ruidoClasse?: "baixo" | "medio" | "alto" | null;
  /** Filtros pacote 1: janelas de isolamento acústico (imovel_ruido.isolamento_acustico). */
  isolamentoAcustico?: boolean;
  smokingAllowed?: boolean;
  childrenAllowed?: boolean;
  maxGuests?: number;
  availableUntil?: string; // ISO — "disponível até"
  maxPeriodDays?: number; // duração máxima
  checkinAfter?: string; // ex.: "14:00"
  checkoutBefore?: string; // ex.: "11:00"
  amenityGroups?: AmenityGroup[]; // comodidades por categoria
  faixasAceitas?: string[]; // faixas de prazo aceitas (temporada, media_estadia, longa)
  garantiasAceitas?: string[]; // garantias aceitas (caucao_avista, caucao_parcelada, titulo, seguro_fianca)
  proximities?: Proximity[]; // pontos úteis na região (texto manual)
  /** Proximidades Google curadas — só place_id (nome/distância resolvidos em runtime). */
  googlePlaces?: { placeId: string; categoria: string; rotulo?: string }[];
  reviews?: Review[]; // avaliações reais
  owner?: OwnerProfile; // perfil de confiança do proprietário
}

/** Perfil de público-alvo exibido na home. */
export interface Persona {
  id: string;
  title: string;
  text: string;
  period: string;
  icon: string; // nome do ícone lucide
}
