/*
  Contadores do menu do painel (Prompt 42, item 5) — PURO.

  Antes, a casca do painel chamava ~8 server actions (POST pelo roteador) em useEffect a cada troca de rota; na
  navegação elas eram abortadas (net::ERR_ABORTED) e disputavam a fila com as ações da própria tela. Agora a casca faz
  UM GET em ROTA_CONTADORES ao montar, ao voltar o foco, a cada INTERVALO_CONTADORES_MS com a aba visível e quando
  uma tela avisa que algo mudou (EVENTOS_CONTADORES) — nunca a cada rota.
  Roda: node --test src/lib/painel/contadores.test.ts
*/
import { EVENTO_FILA_DOCUMENTOS } from "../admin/fila-evento.ts";

export const ROTA_CONTADORES = "/api/painel/contadores";
export const INTERVALO_CONTADORES_MS = 60_000;

/** Qualquer tela pode pedir uma nova leitura dos números do menu: window.dispatchEvent(new Event(EVENTO_CONTADORES)). */
export const EVENTO_CONTADORES = "vn:contadores-mudaram";

/** Eventos do navegador que pedem uma nova leitura (a casca soma o aviso de assinatura do contrato). */
export const EVENTOS_CONTADORES: readonly string[] = [EVENTO_CONTADORES, EVENTO_FILA_DOCUMENTOS];

export interface ContadoresPainel {
  /** Contratos esperando a assinatura do inquilino (item "Contratos"). */
  contratosParaAssinar: number;
  /** Propostas esperando a resposta do inquilino (item "Propostas"). */
  propostasAguardando: number;
  /** Só admin: documentos e matrículas na fila (item "Documentos"). */
  documentosPendentes: number;
  /** Só admin: aprovações esperando o OK (item "Agentes"). */
  aprovacoesPendentes: number;
  /** A conta já anunciou algum imóvel (revela as seções de dono). */
  temImovel: boolean;
  /** Imóveis ativos (a "Análise da carteira" abre a partir de 3). */
  imoveisAtivos: number;
  /** Papel de parceiro ou pedido de parceria (item "Parceiro"). */
  parceiro: boolean;
  /** Locação ativa como inquilino (revela "Solicitações" e "Serviços"). */
  estadiaAtiva: boolean;
  /** E216: admin observador da QA (profiles.qa_admin) — a barra do admin não mostra o que ele não pode abrir. */
  observadorQa: boolean;
  /** E445 item 6: mensagens recebidas pela conta (a casca toca o som discreto quando o número sobe). */
  mensagensRecebidas: number;
  /**
   * E1093: os campos do CONTEXTO que o servidor não conseguiu ler nesta resposta ("não li" não é "não tem"). Nesses
   * campos a casca mantém o que já sabia e repete a leitura logo. Ausente = tudo lido.
   */
  naoLidos?: readonly CampoDeContexto[];
}

/** E1093: os campos que dizem QUEM a conta é para o menu — as secções de dono e de parceiro (o resto são números). */
export const CAMPOS_DE_CONTEXTO = ["temImovel", "parceiro"] as const;
export type CampoDeContexto = (typeof CAMPOS_DE_CONTEXTO)[number];

/** E1093: os campos do contexto que a resposta diz não ter lido (nomes desconhecidos são ignorados). */
export function camposNaoLidos(json: unknown): CampoDeContexto[] {
  const lista = json && typeof json === "object" ? (json as { naoLidos?: unknown }).naoLidos : null;
  if (!Array.isArray(lista)) return [];
  return CAMPOS_DE_CONTEXTO.filter((c) => lista.includes(c));
}

/**
 * "Tem estadia ativa" (o menu do morador) a partir da contagem HEAD dos contratos ativos da conta como inquilina. A
 * falha, ou a contagem ausente, vale "sem estadia" — como a lista vazia da leitura falhada de antes.
 */
export function estadiaAtivaDaContagem(r: { error: unknown; count: number | null }): boolean {
  return !r.error && (r.count ?? 0) > 0;
}

/**
 * A leitura de "tem estadia ativa": corre a contagem e trata QUALQUER falha como "sem estadia" — o erro devolvido, a
 * promessa rejeitada e a exceção ao montar a leitura. Nunca mostra o menu de estadia a quem a leitura não confirmou.
 */
export async function lerEstadiaAtiva(contar: () => PromiseLike<{ error: unknown; count: number | null }>): Promise<boolean> {
  try {
    return estadiaAtivaDaContagem(await contar());
  } catch {
    return false;
  }
}

/**
 * A casca dispensa a sua 1.ª leitura pela rota quando o layout acabou de ler os contadores no servidor (PROP-0): na
 * carga completa, a mesma leitura corria duas vezes (11 pedidos ao Supabase a mais, medidos no laboratório). Só com o
 * valor do servidor completo (nenhum campo "não lido", E1093) e só uma vez por carga (`jaConsumidos`).
 */
export function dispensaPrimeiraLeitura(iniciais: unknown, jaConsumidos: boolean): boolean {
  return !jaConsumidos && iniciais != null && typeof iniciais === "object" && camposNaoLidos(iniciais).length === 0;
}

/**
 * A porta da carga: a casca pergunta-lhe, em cada leitura pela rota, se pode dispensá-la. Só a 1.ª pergunta pode
 * dispensar (com o valor do servidor completo), e a 1.ª pergunta consome a porta SEMPRE — dispense ou não. Assim a
 * 1.ª releitura depois de uma montagem dispensada (foco, minuto, aviso de uma tela, área de imóveis) faz o GET.
 */
export function portaDosIniciais(): { dispensar(iniciais: unknown): boolean } {
  let consumida = false;
  return {
    dispensar(iniciais) {
      const dispensa = dispensaPrimeiraLeitura(iniciais, consumida);
      consumida = true;
      return dispensa;
    },
  };
}

export const CONTADORES_VAZIOS: ContadoresPainel = Object.freeze({
  contratosParaAssinar: 0,
  propostasAguardando: 0,
  documentosPendentes: 0,
  aprovacoesPendentes: 0,
  temImovel: false,
  imoveisAtivos: 0,
  parceiro: false,
  estadiaAtiva: false,
  observadorQa: false,
  mensagensRecebidas: 0,
});

function contagem(v: unknown): number {
  const n = typeof v === "number" ? v : Number.NaN;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Resposta da rota → contadores. Campo ausente, negativo ou de outro tipo vira 0/false (nunca quebra o menu).
 * E1093: com `anterior`, o campo do contexto que a resposta diz NÃO ter lido fica com o valor que a casca já tinha (a
 * conta de dono não vira "conta nova" por uma leitura falhada).
 */
export function normalizarContadores(json: unknown, anterior?: ContadoresPainel): ContadoresPainel {
  const o = json && typeof json === "object" ? (json as Record<string, unknown>) : {};
  const naoLidos = camposNaoLidos(json);
  const lido = (campo: CampoDeContexto) => !(anterior && naoLidos.includes(campo));
  return {
    contratosParaAssinar: contagem(o.contratosParaAssinar),
    propostasAguardando: contagem(o.propostasAguardando),
    documentosPendentes: contagem(o.documentosPendentes),
    aprovacoesPendentes: contagem(o.aprovacoesPendentes),
    temImovel: lido("temImovel") ? o.temImovel === true : anterior!.temImovel,
    imoveisAtivos: contagem(o.imoveisAtivos),
    parceiro: lido("parceiro") ? o.parceiro === true : anterior!.parceiro,
    estadiaAtiva: o.estadiaAtiva === true,
    observadorQa: o.observadorQa === true,
    mensagensRecebidas: contagem(o.mensagensRecebidas),
  };
}

/** O que a rota devolve para quem não é admin: os números da equipe nunca saem (sempre 0). */
export function contadoresVisiveis(c: ContadoresPainel, admin: boolean): ContadoresPainel {
  return admin ? c : { ...c, documentosPendentes: 0, aprovacoesPendentes: 0, observadorQa: false };
}

/** Selo da aba "Equipe" da barra inferior: documentos na fila + aprovações. */
export function badgeDaEquipe(c: Pick<ContadoresPainel, "documentosPendentes" | "aprovacoesPendentes">): number {
  return c.documentosPendentes + c.aprovacoesPendentes;
}
