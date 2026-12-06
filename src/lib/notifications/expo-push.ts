/*
  Expo Push (app Viva Nomads) — parte PURA: validação do token, caminho interno, lotes de
  100 e leitura dos tickets. A rede fica em push.ts; aqui tudo é testável sem rede.
  Roda: node --test src/lib/notifications/expo-push.test.ts
*/
import { MATRIZ_NOTIFICACOES, type CategoriaNotificacao, type LinhaMatriz } from "../../config/matriz-notificacoes.ts";

export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
export const EXPO_LOTE = 100;

/**
 * E1353 (ORDEM-DUET-2021) — os canais do Android que o app cria (Viva-Nomads-App, src/canais.ts › CANAIS), na mesma
 * ordem. Todo push sai com um destes ids no channelId; o antigo "avisos" (que o app apaga na abertura) não existe mais.
 */
export const CANAIS_ANDROID = ["mensagens", "lembretes", "decisoes", "seguranca", "outros-avisos", "sugestoes"] as const;
export type CanalAndroid = (typeof CANAIS_ANDROID)[number];

/** E1353 — o mapa fixo: a categoria do evento na matriz de notificações escolhe o canal. Fonte única. */
export const CANAL_DA_CATEGORIA: Readonly<Record<CategoriaNotificacao, CanalAndroid>> = {
  mensagens: "mensagens",
  lembretes: "lembretes",
  decisao: "decisoes",
  seguranca: "seguranca",
  outros: "outros-avisos",
  sugestoes: "sugestoes",
};

/** O canal só se for um dos seis; qualquer outra coisa (vazio, "avisos", erro de escrita) cai em "Outros avisos". */
export function canalValido(canal: unknown): CanalAndroid {
  return (CANAIS_ANDROID as readonly unknown[]).includes(canal) ? (canal as CanalAndroid) : CANAL_DA_CATEGORIA.outros;
}

/** E1353 — o canal do push pelo evento: a categoria dele na matriz. Evento fora da matriz → "Outros avisos". */
export function canalDoEvento(evento: string | null | undefined): CanalAndroid {
  const l = evento ? (MATRIZ_NOTIFICACOES as Record<string, LinhaMatriz | undefined>)[evento] : undefined;
  return l ? CANAL_DA_CATEGORIA[l.categoria] : CANAL_DA_CATEGORIA.outros;
}

export function isExpoToken(token: string): boolean {
  return /^Expo(nent)?PushToken\[[^\]\s]+\]$/.test(token);
}

/** Só caminho interno ("/rota"): nunca "//", "/\" nem URL externa. Senão, o fallback. */
export function caminhoInterno(u: string | null | undefined, fallback = "/dashboard"): string {
  return typeof u === "string" && u[0] === "/" && u[1] !== "/" && u[1] !== "\\" && !/[\s\u0000-\u001f]/.test(u)
    ? u
    : fallback;
}

/**
 * E1087 — as categorias de botões que o app regista (Viva-Nomads-App, src/push.ts › CATEGORIAS). Os botões só ABREM a
 * tela da decisão (data.url): nenhuma decisão é tomada na notificação.
 */
export const CATEGORIAS_DO_APP = ["mensagem", "proposta", "visita", "assinatura"] as const;
export type CategoriaPush = (typeof CATEGORIAS_DO_APP)[number];

const CATEGORIA_DO_EVENTO: Readonly<Record<string, CategoriaPush>> = {
  new_message: "mensagem",
  proposta_recebida: "proposta",
  proposta_vencendo: "proposta",
  visita_pedida: "visita",
  visita_remarcada: "visita",
};

/** E1087 — a categoria (os botões) do push pelo evento; sem categoria, null (só o toque, como antes). */
export function categoriaDoEvento(evento: string | null | undefined): CategoriaPush | null {
  return (evento && CATEGORIA_DO_EVENTO[evento]) || null;
}

export interface MensagemExpo {
  to: string;
  title: string;
  body: string;
  sound: "default";
  channelId: CanalAndroid;
  data: { url: string };
  /** E1087: os botões da notificação (categoria registada pelo app); ausente = só o toque. */
  categoryId?: CategoriaPush;
}

export function montarMensagens(tokens: string[], p: { title: string; body: string; url?: string; categoria?: string | null; canal?: string | null }): MensagemExpo[] {
  const url = caminhoInterno(p.url);
  const categoria = (CATEGORIAS_DO_APP as readonly string[]).includes(p.categoria ?? "") ? (p.categoria as CategoriaPush) : null;
  return tokens.map((to) => ({ to, title: p.title, body: p.body, sound: "default", channelId: canalValido(p.canal), data: { url }, ...(categoria ? { categoryId: categoria } : {}) }));
}

export function emLotes<T>(itens: T[], tamanho = EXPO_LOTE): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) out.push(itens.slice(i, i + tamanho));
  return out;
}

/** Separa os tokens por tipo: Expo vai ao exp.host; o resto segue pelo FCM (tokens antigos). */
export function separarTokens(tokens: string[]): { expo: string[]; fcm: string[] } {
  const expo: string[] = [];
  const fcm: string[] = [];
  for (const t of tokens) (isExpoToken(t) ? expo : fcm).push(t);
  return { expo, fcm };
}

interface Ticket {
  status?: string;
  details?: { error?: string };
}

/** Lê a resposta do lote (tickets na mesma ordem dos tokens): entregues e tokens mortos. */
export function lerTickets(tokens: string[], resposta: unknown): { enviados: number; mortos: string[] } {
  const data = (resposta as { data?: unknown } | null)?.data;
  const tickets = Array.isArray(data) ? (data as Ticket[]) : [];
  let enviados = 0;
  const mortos: string[] = [];
  tokens.forEach((token, i) => {
    const t = tickets[i];
    if (!t) return;
    if (t.status === "ok") enviados++;
    else if (t.details?.error === "DeviceNotRegistered") mortos.push(token);
  });
  return { enviados, mortos };
}
