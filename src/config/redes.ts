/**
 * Redes sociais OFICIAIS da Viva Nomads (Prompt 35A, item 4 — D13). Constante ÚNICA: rodapé do site, Central de
 * Ajuda (/ajuda, bloco "Fale com a Viva") e rodapé dos e-mails (RODAPE_OPCIONAL.redes) leem daqui.
 * Só conta real, confirmada pelo Daniel. Puro (sem imports "@/…"): o modelo de e-mail importa por caminho relativo.
 */
export interface RedeOficial {
  nome: string;
  url: string;
}

export const REDES_OFICIAIS: readonly RedeOficial[] = [{ nome: "Instagram", url: "https://www.instagram.com/vivanomads/" }];

/**
 * E1416 (decisão do Daniel, 15/12/2026): o rodapé dos e-mails leva o símbolo do YouTube ao lado do do Instagram.
 * PENDENTE do endereço do canal: o Daniel ainda não definiu o canal. Fica null até ele o confirmar; não inventar
 * handle nem endereço. Com null, o e-mail mostra o símbolo sem ligação. Só o rodapé dos e-mails lê esta constante:
 * o rodapé do site e a /ajuda seguem com REDES_OFICIAIS (só redes de endereço confirmado).
 */
export const YOUTUBE_CANAL_URL: string | null = null;

/** Uma rede no rodapé dos e-mails; `url` null = endereço ainda pendente (símbolo sem ligação). */
export interface RedeDoEmail {
  nome: string;
  url: string | null;
}

/** E1416: as redes do rodapé dos e-mails, pela ordem da linha social: o Instagram e, ao lado, o YouTube. */
export const REDES_EMAIL: readonly RedeDoEmail[] = [...REDES_OFICIAIS, { nome: "YouTube", url: YOUTUBE_CANAL_URL }];
