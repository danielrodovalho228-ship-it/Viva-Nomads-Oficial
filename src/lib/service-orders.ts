/*
  Ordens de serviço (Bloco C — rodada 5). Canal de registro/notificação de
  manutenção. A plataforma documenta e notifica — não executa nem garante prazo.
*/

export type SOCategory =
  | "hidraulica"
  | "eletrica"
  | "eletrodomesticos"
  | "estrutura"
  | "internet"
  | "outros"
  // E1470 (0406): as categorias novas dos chamados da estadia.
  | "chaves_acesso"
  | "limpeza";

export type SOPriority = "baixa" | "media" | "urgente";
export type SOStatus = "aberto" | "visto" | "em_andamento" | "resolvido" | "encerrado";

export interface ServiceOrder {
  id: string;
  property: string;
  tenantName: string;
  category: SOCategory;
  priority: SOPriority;
  description: string;
  status: SOStatus;
  openedAt: string; // ISO
  firstResponseAt?: string;
  resolvedAt?: string;
  // Prompt 59: prazo de solução (todas opcionais: a demonstração e as telas antigas seguem iguais).
  propertyId?: string;
  cidade?: string;
  provisoriaEm?: string;
  solucaoMarcadaEm?: string;
  solucaoConfirmadaEm?: string;
  reabertaEm?: string;
  prioridadeOriginal?: SOPriority;
  reclassificacaoPedidaEm?: string;
  /** Quando o dono foi avisado de que a solução venceu (o morador vê "o proprietário foi avisado em …"). */
  avisadoVencidoEm?: string;
  /** E1470: o número público do chamado da Central (VN-…), o mesmo que a equipa vê. */
  numero?: string;
  /** E1470: as fotos do chamado (os ids; abrem pela rota do servidor, /api/chamados/foto/<id>). */
  fotoIds?: string[];
  /** E1470 F2: quem já pediu ajuda à Viva neste chamado (um pedido por lado). */
  ajudaPedidaPor?: ("inquilino" | "proprietario")[];
}

// E1470: os nomes do mockup dos chamados da estadia (os mesmos em toda a tela e no e-mail). "Estrutura" só nos antigos.
export const SO_CATEGORIES: { id: SOCategory; label: string }[] = [
  { id: "hidraulica", label: "Água e encanamento" },
  { id: "eletrica", label: "Luz e elétrica" },
  { id: "eletrodomesticos", label: "Eletrodomésticos" },
  { id: "chaves_acesso", label: "Chaves e acesso" },
  { id: "limpeza", label: "Limpeza" },
  { id: "internet", label: "Internet" },
  { id: "outros", label: "Outro" },
  { id: "estrutura", label: "Estrutura" },
];

export const SO_PRIORITY_META: Record<
  SOPriority,
  { label: string; rank: number; tone: string }
> = {
  urgente: { label: "Urgente", rank: 0, tone: "bg-red-100 text-red-700 border-red-200" },
  media: { label: "Média", rank: 1, tone: "bg-amber-100 text-amber-700 border-amber-200" },
  baixa: { label: "Baixa", rank: 2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
};

/**
 * Fluxo da ordem (critério 4 do Daniel): Aberta → Em atendimento → Resolvida.
 * "visto" é estado antigo do banco (enum so_status): lido como "Em atendimento".
 */
export const SO_STATUS_FLOW: SOStatus[] = ["aberto", "em_andamento", "resolvido"];

export const SO_STATUS_META: Record<SOStatus, { label: string; tone: string }> = {
  aberto: { label: "Aberto", tone: "bg-red-50 text-red-700" },
  visto: { label: "Em atendimento", tone: "bg-blue-50 text-blue-700" },
  em_andamento: { label: "Em atendimento", tone: "bg-blue-50 text-blue-700" },
  resolvido: { label: "Resolvido", tone: "bg-emerald-50 text-emerald-700" },
  encerrado: { label: "Encerrado", tone: "bg-surface-2 text-muted" },
};

export function categoryLabel(c: SOCategory) {
  return SO_CATEGORIES.find((x) => x.id === c)?.label ?? c;
}

/** Próximo status no fluxo Aberta → Em atendimento → Resolvida ("visto" antigo conta como em atendimento). */
export function nextStatus(s: SOStatus): SOStatus | null {
  const i = SO_STATUS_FLOW.indexOf(s === "visto" ? "em_andamento" : s);
  return i < SO_STATUS_FLOW.length - 1 ? SO_STATUS_FLOW[i + 1] : null;
}

/** Ordena por prioridade (urgente primeiro) e depois por abertura. */
export function sortByPriority(orders: ServiceOrder[]): ServiceOrder[] {
  return [...orders].sort(
    (a, b) =>
      SO_PRIORITY_META[a.priority].rank - SO_PRIORITY_META[b.priority].rank ||
      +new Date(b.openedAt) - +new Date(a.openedAt)
  );
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString();

/** Chamados de exemplo (demo). */
export const SAMPLE_ORDERS: ServiceOrder[] = [
  {
    id: "so-1",
    property: "Apto Santa Mônica",
    tenantName: "Ana Carvalho",
    category: "hidraulica",
    priority: "urgente",
    description: "Vazamento embaixo da pia da cozinha, água acumulando no armário.",
    status: "aberto",
    openedAt: hoursAgo(3),
  },
  {
    id: "so-2",
    property: "Studio Centro",
    tenantName: "Rafael Lima",
    category: "internet",
    priority: "media",
    description: "Internet caindo várias vezes ao dia, atrapalha o trabalho remoto.",
    status: "em_andamento",
    openedAt: hoursAgo(28),
    firstResponseAt: hoursAgo(26),
  },
  {
    id: "so-3",
    property: "Apto Santa Mônica",
    tenantName: "Ana Carvalho",
    category: "eletrodomesticos",
    priority: "baixa",
    description: "Lâmpada do banheiro queimada.",
    status: "resolvido",
    openedAt: hoursAgo(72),
    firstResponseAt: hoursAgo(70),
    resolvedAt: hoursAgo(60),
  },
];

/** Métricas do selo "Proprietário Responsivo". */
export function ownerMetrics(orders: ServiceOrder[]) {
  const responded = orders.filter((o) => o.firstResponseAt);
  const resolved = orders.filter((o) => o.resolvedAt);
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const avgFirstResponseH = avg(
    responded.map((o) => (+new Date(o.firstResponseAt!) - +new Date(o.openedAt)) / 3600000)
  );
  const avgResolutionH = avg(
    resolved.map((o) => (+new Date(o.resolvedAt!) - +new Date(o.openedAt)) / 3600000)
  );
  // Responsivo: responde em < 12h e resolve em < 48h (em média).
  const responsive = responded.length > 0 && avgFirstResponseH < 12 && avgResolutionH < 48;
  // Quantos entram em cada média: sem nenhum, a tela mostra "—" (não "0h").
  return {
    avgFirstResponseH,
    avgResolutionH,
    responsive,
    respondedCount: responded.length,
    resolvedCount: resolved.length,
  };
}
