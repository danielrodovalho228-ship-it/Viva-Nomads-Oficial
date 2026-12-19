/*
  Filtros em chips da caixa de mensagens (ordem f1b437bb, Pacote Clareza UX6, item b; Prompt 32, item 4) — regra pura.
  Papel da conversa (sai da posição da pessoa em CADA conversa): imóvel do próprio usuário = "Como proprietário";
  imóvel de outra pessoa = "Como morador"; conversa de pedido de serviço (31b, "pedido:") = "Parceiros"; conversa
  sem imóvel (equipe da Viva) = "Falar com a Viva". Os ids ficam estáveis (os testes e o E2E usam os ids).
*/
import { saidaPeloFim } from "./texto-do-periodo.ts";


export type PapelConversa = "inquilino" | "proprietario" | "parceiros" | "suporte";
export type Filtro = "todas" | PapelConversa;

/**
 * Mensagens, fatia 1 (resposta 5 do coordenador, §82, 19/12): os chips são por PAPEL, como diz a tela 8 do mockup de
 * 17/12 — "Todas" · "Como morador" · "Como proprietário", mais "Como avaliador" (id "parceiros") só para quem tem esse
 * papel. Por origem (Perguntas, Pedidos, Estadias), não. A conversa com a equipe da Viva não tem chip: fica em "Todas",
 * com a etiqueta "Suporte" (o papel "suporte" segue a existir, para o "Denunciar" e a contagem).
 */
export const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "inquilino", rotulo: "Como morador" },
  { id: "proprietario", rotulo: "Como proprietário" },
  { id: "parceiros", rotulo: "Como avaliador" },
];

/**
 * E1391 (D12): os chips que a caixa mostra. No modo morador, "Como proprietário" sem nenhuma conversa não aparece (a conta
 * só mora; o chip vazio sugeria um papel que ela não exerce). Escolhido, ele fica (não some debaixo do dedo). O resto,
 * e o modo proprietário, ficam como estavam.
 */
export function filtrosVisiveis(
  modo: "tenant" | "owner",
  contagem: Record<Filtro, number>,
  ativo: Filtro | "adiadas",
  conta: { avaliador: boolean } = { avaliador: false }
): { id: Filtro; rotulo: string }[] {
  return FILTROS.filter((f) => {
    if (f.id === "proprietario") return !(modo === "tenant" && contagem.proprietario === 0 && ativo !== "proprietario");
    // Resposta 5: "Como avaliador" só para quem tem esse papel (escolhido, fica).
    if (f.id === "parceiros") return conta.avaliador || ativo === "parceiros";
    return true;
  });
}

/**
 * O papel da pessoa nesta conversa. Na conversa de um pedido de serviço, com `clienteDoPedidoId` (quem pediu, a coluna
 * cliente_id do pedido), só o lado do parceiro é "parceiros" ("Como avaliador"); quem pediu fica no papel dele no imóvel
 * (dono = proprietário; senão, morador). Sem `clienteDoPedidoId` (leitura antiga), a conversa do pedido segue "parceiros".
 */
export function papelDaConversa(
  c: { propertyId?: string; donoDoImovelId?: string; pedidoParceiroId?: string | null; clienteDoPedidoId?: string | null },
  userId: string
): PapelConversa {
  if (c.pedidoParceiroId) {
    if (c.clienteDoPedidoId !== userId) return "parceiros";
    return c.propertyId && c.donoDoImovelId === userId ? "proprietario" : "inquilino";
  }
  if (!c.propertyId || !c.donoDoImovelId) return "suporte";
  return c.donoDoImovelId === userId ? "proprietario" : "inquilino";
}

export function filtrarConversas<T extends { papel?: PapelConversa }>(lista: T[], filtro: Filtro): T[] {
  return filtro === "todas" ? lista : lista.filter((c) => c.papel === filtro);
}

export function contarPorFiltro(lista: { papel?: PapelConversa }[]): Record<Filtro, number> {
  return {
    todas: lista.length,
    inquilino: filtrarConversas(lista, "inquilino").length,
    proprietario: filtrarConversas(lista, "proprietario").length,
    parceiros: filtrarConversas(lista, "parceiros").length,
    suporte: filtrarConversas(lista, "suporte").length,
  };
}

/**
 * Datas do contrato na lista de conversas: "13/11 → 16/02" (Prompt 32, item 4). E1089: `fim` é a última noite gravada
 * nos blocos; a lista mostra entrada → SAÍDA (o dia seguinte), a mesma data da proposta.
 */
export function formatarPeriodo(inicio?: string | null, fim?: string | null): string {
  if (!inicio || !fim) return "";
  const ddmm = (iso: string) => {
    const [, m, d] = iso.slice(0, 10).split("-");
    return `${d}/${m}`;
  };
  return `${ddmm(inicio)} → ${ddmm(saidaPeloFim(fim) || fim)}`;
}

/*
  E721 — "Adiar" a conversa (regra pura). A pessoa adia a SUA visão da conversa: ela sai de "Todas" e dos chips de papel e
  fica em "Adiadas" até o prazo acabar ou até a outra parte escrever de novo (mensagem recebida depois de adiar). Nada é
  apagado e a outra parte não é avisada. Cada lado adia o seu.
*/
export const PRAZOS_ADIAR = [
  { id: "1d", rotulo: "1 dia", horas: 24 },
  { id: "3d", rotulo: "3 dias", horas: 72 },
  { id: "7d", rotulo: "1 semana", horas: 168 },
] as const;
export type PrazoAdiar = (typeof PRAZOS_ADIAR)[number]["id"];

export function adiarAte(prazo: PrazoAdiar, agora: Date = new Date()): string | null {
  const p = PRAZOS_ADIAR.find((x) => x.id === prazo);
  return p ? new Date(agora.getTime() + p.horas * 3_600_000).toISOString() : null;
}

type ConversaAdiavel = {
  adiadaEm?: string | null;
  adiadaAte?: string | null;
  messages?: { from: "me" | "them"; enviadaEm?: string }[];
};

export function estaAdiada(c: ConversaAdiavel, agora: Date = new Date()): boolean {
  if (!c.adiadaAte || !c.adiadaEm) return false;
  if (new Date(c.adiadaAte).getTime() <= agora.getTime()) return false;
  const desde = new Date(c.adiadaEm).getTime();
  // A outra parte escreveu depois de adiar: a conversa volta para a lista.
  return !(c.messages ?? []).some((m) => m.from === "them" && !!m.enviadaEm && new Date(m.enviadaEm).getTime() > desde);
}

export function separarAdiadas<T extends ConversaAdiavel>(lista: T[], agora: Date = new Date()): { ativas: T[]; adiadas: T[] } {
  const adiadas = lista.filter((c) => estaAdiada(c, agora));
  return { ativas: lista.filter((c) => !adiadas.includes(c)), adiadas };
}
