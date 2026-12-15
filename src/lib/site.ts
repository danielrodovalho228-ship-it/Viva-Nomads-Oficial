/** Configuração central do site / domínio de produção. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://vivanomads.com.br";

export const SITE_NAME = "Viva Nomads";
export const SITE_DOMAIN = "vivanomads.com.br";

/**
 * E-mail do remetente e do "responder para" dos e-mails de chamado (configurado no envio e no SMTP do Supabase).
 * Varredura pública de 12/12/2026 (ordem do Daniel): este endereço deixou de ser MOSTRADO no site — não há prova no
 * código nem na configuração de que seja uma caixa lida. O endereço público é CONTATO_EMAIL.
 */
export const SUPORTE_EMAIL = "suporte@vivanomads.com.br";

/**
 * Ordem do Daniel, 12/12/2026: o endereço da empresa que é lido é contato@ — o ÚNICO e-mail que o site mostra ao
 * público (rodapé, Ajuda, Fale com a Viva, Sobre, simuladores). Substitui a decisão de out/2026 (suporte@ no site).
 */
export const CONTATO_EMAIL = "contato@vivanomads.com.br";
