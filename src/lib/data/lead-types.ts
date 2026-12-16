/**
 * Tipos e utilitários puros de Lead (sem dependências de servidor).
 * Importável tanto por componentes cliente quanto por server components.
 */

export type Light = "green" | "yellow" | "red";

export interface Lead {
  id: string;
  /** E541: id da conversa desta candidatura (dono + morador + imóvel); sem ele (exemplo), a caixa de Mensagens. */
  conversaId?: string;
  /** Status cru persistido (leads.status): 'new' | 'accepted' | 'rejected'. */
  status?: string;
  name: string; // "Candidato(a)" antes do aceite; nome completo (E427) depois. Nunca contato.
  /** Foto só depois do aceite. */
  fotoUrl?: string | null;
  /** Sinais do candidato (início desejado, pets, "Na Viva desde"). */
  sinais?: string[];
  /** Selos REAIS (hoje: e-mail confirmado). */
  selos?: string[];
  /** E1499: a frase datada de cada selo (pelo rótulo); selo sem frase não tem toque. */
  frasesSelos?: Record<string, string>;
  /** E1498: "3 estadias concluídas · 7 meses morados pela Viva · 4,9 (5 avaliações)"; null sem estadia concluída. */
  resumo?: string | null;
  /** Prompt 52: "Morador verificado · vínculo confirmado (tipo)" — só com a chave da triagem; nunca arquivo ou valores. */
  moradorVerificado?: string | null;
  /** Avaliações de outros proprietários (só com pelo menos 1 publicada). */
  reputacao?: { media: number; n: number } | null;
  /** E657: último envio da candidatura (reenviada_em, senão a criação), o selo de reenvio e o primeiro envio. */
  enviadaEm?: string | null;
  reenviada?: boolean;
  primeiroEnvioEm?: string | null;
  property: string;
  category: string;
  riskCategories: string[];
  light: Light;
  verified: boolean;
  /** Estado ÚNICO da identidade do candidato (complemento do prompt 23); null no exemplo de demonstração. */
  identidade?: import("@/lib/identidade/estado").EstadoIdentidade | null;
  desiredPeriodDays?: number; // período pretendido (para o resumo em uma linha)
  budgetMatch?: boolean; // orçamento compatível com o aluguel
  /** Motivo da estadia (rótulo público; "Saúde" para tratamento médico). Só categoria, nunca texto livre. */
  motivo?: string;
  /** E1454 fatia 3: o que importa para quem pede (as categorias do motivo enviado), nunca diagnóstico. */
  oQueImporta?: string[];
  /** E1053: Entrada, Saída e Total da estadia do cartão de decisão — os mesmos da confirmação (total null sem período). */
  decisao?: { entrada: string; saida: string; total: string | null };
  /** Resumo da ficha do pet ("Com 1 pet · Totó (cão, porte médio)") enquanto a candidatura dá acesso; senão null. */
  fichaPet?: string | null;
  // PRIVACIDADE: telefone/e-mail/LinkedIn NÃO entram aqui. O proprietário
  // decide pelo perfil de risco e responde pela plataforma (conversa já aberta).
}

/** Rótulo curto do semáforo (para o resumo em uma linha). */
export const LIGHT_SHORT: Record<Light, string> = {
  green: "perfil limpo",
  yellow: "atenção",
  red: "alto risco",
};

/**
 * Pontua o lead para ordenação por qualidade (menor = melhor): verificados e
 * de perfil verde no topo, depois orçamento compatível.
 */
export function leadScore(l: Lead): number {
  const lightOrder = l.light === "green" ? 0 : l.light === "yellow" ? 1 : 2;
  return (l.verified ? 0 : 100) + lightOrder * 10 + (l.budgetMatch ? 0 : 1);
}

/** E670: categoria profissional que o servidor não soube dizer chega como "—"; vazia, não entra no resumo. */
function categoriaDoResumo(c: string | null | undefined): string {
  const t = (c ?? "").trim();
  return t === "—" || t === "-" ? "" : t;
}

/**
 * Resumo do candidato em uma linha. E670: nada de campo vazio como traço ("— · atenção"): categoria vazia some, e "atenção" só
 * aparece com o MOTIVO concreto (os pontos do perfil de risco); sem motivo, o semáforo amarelo não vira palavra solta.
 * Sem nada a dizer, devolve "" (a tela esconde a linha).
 */
export function leadSummary(l: Lead): string {
  const parts: string[] = [];
  const categoria = categoriaDoResumo(l.category);
  if (categoria) parts.push(categoria);
  if (l.light === "yellow") {
    const motivos = (l.riskCategories ?? []).map((m) => m.trim()).filter(Boolean).slice(0, 2);
    if (motivos.length) parts.push(`atenção: ${motivos.join(", ")}`);
  } else {
    parts.push(LIGHT_SHORT[l.light]);
  }
  if (l.motivo) parts.push(`motivo: ${l.motivo}`);
  if (l.desiredPeriodDays) parts.push(`quer ${l.desiredPeriodDays} dias`);
  if (l.budgetMatch !== undefined) parts.push(l.budgetMatch ? "orçamento ok" : "orçamento a confirmar");
  return parts.join(" · ");
}

/** Leads de exemplo (fallback do modo demonstração). */
export const SAMPLE_LEADS: Lead[] = [
  {
    id: "1",
    name: "Ana C.",
    property: "Apto Santa Mônica",
    category: "Médica · residência",
    riskCategories: ["Identidade OK", "Sem ações relevantes"],
    light: "green",
    verified: true,
    desiredPeriodDays: 90,
    budgetMatch: true,
  },
  {
    id: "2",
    name: "Rafael L.",
    property: "Studio Centro",
    category: "Executivo em transferência",
    riskCategories: ["Identidade OK"],
    light: "green",
    verified: true,
    desiredPeriodDays: 60,
    budgetMatch: true,
  },
  {
    id: "3",
    name: "Júlia M.",
    property: "Apto Santa Mônica",
    category: "Nômade digital",
    riskCategories: ["Verificação pendente"],
    light: "yellow",
    verified: false,
    desiredPeriodDays: 30,
    budgetMatch: false,
  },
];
