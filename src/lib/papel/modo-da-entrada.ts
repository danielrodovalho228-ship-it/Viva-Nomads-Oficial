/*
  §44 (fecho do menu, frente (a), regras 1, 3 e 4) e a cura da troca silenciosa nas ferramentas partilhadas. PURO
  (node --test): o servidor (mode-actions), a casca e o menu leem daqui.

  Regra 1 — o modo da PRIMEIRA entrada (sem modo guardado): a intenção do cadastro; se ela não decide (as duas ou
            nenhuma), a atividade mais recente de cada lado; sem nada disso, Morador.
  Regra 3 — o modo guardado cujo papel a conta não tem (ex.: "proprietário" sem imóvel) cai para o papel que ela tem,
            com um aviso, uma vez.
  Regra 4 — quem tem um só papel não vê o seletor de modo.
  Troca silenciosa — o modo nunca muda sozinho nem em silêncio: as ferramentas partilhadas (o grupo "Mensagens e
            Ferramentas" do menu, comum aos dois modos) não pertencem à área de nenhum papel, abrem no modo em uso e
            mostram os dois papéis.
*/
import { contaNoPrimeiroAcesso } from "./papel-ativo.ts";

export type ModoDaConta = "owner" | "tenant";

/** Regra 1, a intenção: só "anunciar" → proprietário; só "morar" → morador; as duas, nenhuma ou outra → não decide. */
export function modoDaIntencao(intencao: unknown): ModoDaConta | null {
  if (!Array.isArray(intencao)) return null;
  const anunciar = intencao.includes("anunciar");
  const morar = intencao.includes("morar");
  if (anunciar && !morar) return "owner";
  if (morar && !anunciar) return "tenant";
  return null;
}

const instante = (v: unknown): number | null => {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};

/** O instante mais recente de uma lista (ISO); nenhum válido → null. */
export function maisRecente(lista: readonly unknown[]): string | null {
  let melhor: { t: number; v: string } | null = null;
  for (const v of lista) {
    const t = instante(v);
    if (t != null && (!melhor || t > melhor.t)) melhor = { t, v: v as string };
  }
  return melhor?.v ?? null;
}

/** Regra 1, a atividade: o lado com a atividade mais recente; empate ou nenhuma → não decide. */
export function modoDaAtividade(a: { dono: unknown; morador: unknown }): ModoDaConta | null {
  const d = instante(a.dono);
  const m = instante(a.morador);
  if (d == null && m == null) return null;
  if (m == null) return "owner";
  if (d == null) return "tenant";
  return d > m ? "owner" : m > d ? "tenant" : null;
}

/** Regra 1 inteira: intenção do cadastro → atividade mais recente → Morador. */
export function modoDaPrimeiraEntrada(e: { intencao: unknown; atividadeDono: unknown; atividadeMorador: unknown }): ModoDaConta {
  return modoDaIntencao(e.intencao) ?? modoDaAtividade({ dono: e.atividadeDono, morador: e.atividadeMorador }) ?? "tenant";
}

/**
 * Regra 3: o modo guardado vale se a conta tem o papel dele (toda conta mora: "tenant" vale sempre). Proprietário sem o
 * papel → Morador, com `caiu` (a casca mostra o aviso uma vez).
 */
export function modoGuardadoComPapel(guardado: unknown, temPapelDono: boolean): { modo: ModoDaConta | null; caiu: boolean } {
  if (guardado === "tenant") return { modo: "tenant", caiu: false };
  if (guardado === "owner") return temPapelDono ? { modo: "owner", caiu: false } : { modo: "tenant", caiu: true };
  return { modo: null, caiu: false };
}

/** O perfil que a decisão do modo inicial lê (profiles). */
export interface PerfilDoModo {
  papel_ativo?: unknown;
  preferred_mode?: unknown;
  role?: unknown;
  intencao?: unknown;
}

/** As leituras de atividade (instantes ISO; null = nenhum). */
export interface LeiturasDoModo {
  /** O anúncio mais novo da conta (papel de dono "de fato" e atividade de dono). */
  imovelMaisNovo: unknown;
  /** O interesse (lead) mais novo como morador. */
  interesseMaisNovo: unknown;
  /** O pedido de moradia mais novo. */
  pedidoMaisNovo: unknown;
}

/** O modo guardado: o papel ativo (fonte única, PAPEL-B) e, sem ele, o preferred_mode. */
export function modoGuardadoDoPerfil(p: PerfilDoModo | null): ModoDaConta | null {
  if (p?.papel_ativo === "proprietario") return "owner";
  if (p?.papel_ativo === "morador") return "tenant";
  return p?.preferred_mode === "owner" || p?.preferred_mode === "tenant" ? p.preferred_mode : null;
}

/**
 * §44, a decisão do modo INICIAL do servidor (PURA; o resolverModoInicial só lê e chama), nesta ordem:
 *   (a) regra 3 — o modo guardado (modoGuardadoDoPerfil) vale se a conta tem o papel dele; "Proprietário" sem papel de
 *       dono (cadastro owner/admin ou um anúncio) cai para Morador com `caiu`;
 *   (b) a equipe (admin) entra como proprietário;
 *   (c) regra 1 — a intenção do cadastro; se não decide, a atividade mais recente (anúncio × o mais novo entre interesse e
 *       pedido de moradia); sem nada, Morador;
 *   (d) 1º acesso sem rasto (sem intenção, sem papel ativo, sem atividade) → null: a pergunta da intenção decide.
 */
export function decidirModoInicial(p: PerfilDoModo | null, l: LeiturasDoModo): { modo: ModoDaConta | null; caiu: boolean } {
  const guardado = modoGuardadoDoPerfil(p);
  if (guardado) return modoGuardadoComPapel(guardado, p?.role === "admin" || p?.role === "owner" || instante(l.imovelMaisNovo) != null);
  if (p?.role === "admin") return { modo: "owner", caiu: false };
  const peloCadastro = modoDaIntencao(p?.intencao);
  if (peloCadastro) return { modo: peloCadastro, caiu: false };
  const dono = instante(l.imovelMaisNovo) != null ? l.imovelMaisNovo : null;
  const morador = maisRecente([l.interesseMaisNovo, l.pedidoMaisNovo]);
  // O 1º acesso é o da fonte única (contaNoPrimeiroAcesso), o mesmo das outras portas (papel-actions, intencao-servidor):
  // uma conta "parceiro" sem intenção nem atividade já não está no 1º acesso e entra em Morador.
  if (dono == null && morador == null && contaNoPrimeiroAcesso(p?.intencao, p?.papel_ativo)) return { modo: null, caiu: false };
  return { modo: modoDaPrimeiraEntrada({ intencao: p?.intencao, atividadeDono: dono, atividadeMorador: morador }), caiu: false };
}

/**
 * Regra 3, "uma vez": o aviso já foi visto neste aparelho? Lê e marca a chave numa só passada (a marca cobre a corrida
 * entre o aviso e a gravação da queda no perfil). Armazenamento indisponível → não visto (avisa na mesma).
 */
export function avisoJaVisto(armazenamento: { getItem(k: string): string | null; setItem(k: string, v: string): void } | null, chave: string): boolean {
  if (!armazenamento) return false;
  try {
    const visto = armazenamento.getItem(chave) === "1";
    armazenamento.setItem(chave, "1");
    return visto;
  } catch {
    return false;
  }
}

/** Regra 3, o texto do aviso (um só, dito uma vez). */
export const AVISO_MODO_SEM_PAPEL =
  "Você estava no modo Proprietário, mas esta conta ainda não tem imóvel anunciado. Abrimos no modo Morador.";

/** Regra 3, "uma vez": a chave local por conta e por modo que caiu. */
export function chaveDoAvisoSemPapel(userId: string, guardado: string): string {
  return `viva:aviso-modo-sem-papel:${userId}:${guardado}`;
}

/** Regra 4: quantos papéis a conta tem (todo mundo mora; mais proprietário e avaliador, quando os tem). */
export function papeisDaConta(c: { morador?: boolean; proprietario: boolean; avaliador: boolean }): number {
  return (c.morador === false ? 0 : 1) + (c.proprietario ? 1 : 0) + (c.avaliador ? 1 : 0);
}

/** Regra 4: o seletor só aparece com dois papéis ou mais. */
export function mostraSeletorDeModo(c: { morador?: boolean; proprietario: boolean; avaliador: boolean }): boolean {
  return papeisDaConta(c) > 1;
}

/**
 * Troca silenciosa: as ferramentas partilhadas (as folhas do grupo comum "Mensagens e Ferramentas" e os endereços antigos
 * que redirecionam para elas). Nenhuma está na área de um papel: abri-las nunca muda o modo.
 */
export const FERRAMENTAS_PARTILHADAS = [
  "/dashboard/ferramentas",
  "/dashboard/simulador",
  "/dashboard/carteira",
  "/dashboard/roi-imovel",
  "/dashboard/viabilidade",
  "/dashboard/tributacao",
  "/dashboard/agenda",
  "/dashboard/indicacoes",
] as const;

export function ehFerramentaPartilhada(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return FERRAMENTAS_PARTILHADAS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Os dois papéis que a ferramenta partilhada mostra (o rótulo da página, igual em qualquer modo). */
export const ROTULO_FERRAMENTA_PARTILHADA = "Para morador e proprietário";
