/*
  E2411 — os textos de "Gerar outro link" do calendário (exportação .ics), PUROS. Achado da ronda das 22h: o cartão só
  avisava ANTES de confirmar; depois de gerar, a mensagem não dizia que o link antigo já parou. Agora diz, e só quando o
  link novo existe de facto: a recusa e a falha não mudaram nada.
  PROPOSTA DE TEXTO (a mensagem do link novo vai ao coordenador no PR); o aviso antes de confirmar é o que já estava.
*/

/** O aviso antes de confirmar (o texto de sempre do cartão). */
export const AVISO_ANTES_DE_GERAR = "O link antigo deixa de funcionar: os sites onde o colou deixam de receber as datas até colar o novo.";

/** Depois de gerar: o link antigo já não responde. */
export const MSG_LINK_NOVO = "Link novo gerado. O link antigo deixou de funcionar: cole o novo no Airbnb, no Booking ou no Vrbo.";

export const MSG_OUTRO_LINK_FALHOU = "Não foi possível gerar outro link agora.";

/** A mensagem depois de pedir outro link: `null` = a chamada nem chegou (rede). */
export function mensagemDoOutroLink(r: { ok: boolean; url?: string; error?: string } | null): string {
  if (r?.ok && r.url) return MSG_LINK_NOVO;
  return (r && !r.ok && r.error) || MSG_OUTRO_LINK_FALHOU;
}
