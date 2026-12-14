/*
  E1486 peça 3 — o lembrete único do rascunho (mockup aprovado, secção 2). PURO.
    • UM e-mail, 24 horas depois de o rascunho ficar parado (desde a última gravação: updated_at; sem ela, created_at).
      O "1×" é a chave de envio por rascunho (automacoes_envios), a mesma de antes: um rascunho já avisado não recebe outro.
    • O texto do mockup, o cartão do rascunho com as etapas que faltam (pela ordem do assistente, a revisão no fim), o botão
      "Continuar o anúncio" para o passo exato, a nota de lembrete único e o link "Não receber este lembrete".
  Roda: node --test src/lib/lembretes/e1486-lembrete-rascunho.test.ts
*/
import { NOMES_ETAPAS } from "../cadastro-v2/moldura.ts";
import { TITULO_RASCUNHO_SEM_TITULO } from "../anuncio/cartao-rascunho.ts";
import { escaparHtml } from "../escapar-html.ts";
import { botaoEmail } from "../notifications/modelo-email.ts";

const H = 3_600_000;

export const HORAS_LEMBRETE_RASCUNHO = 24;

/** Do mockup (pt-PT como o desenho aprovado). */
export const TEXTOS_LEMBRETE_RASCUNHO = {
  assunto: "O seu anúncio ficou a meio",
  texto: "Você começou um anúncio na Viva e parou antes de publicar. Está tudo guardado como deixou: é só continuar de onde parou.",
  cta: "Continuar o anúncio",
  unico: "Este é o único lembrete deste rascunho. Se já não quer anunciar, ignore: o rascunho fica guardado na sua conta.",
  naoReceber: "Não receber este lembrete",
} as const;

/** A página onde a pessoa desliga os lembretes (a categoria do evento na matriz). */
export const HREF_NAO_RECEBER_LEMBRETE = "/dashboard/notificacoes";

/** O rascunho está parado há 24 horas (desde a última gravação)? */
export function lembreteRascunhoDevido(paradoDesde: string, agora: Date): boolean {
  const t = Date.parse(paradoDesde);
  if (Number.isNaN(t)) return false;
  return agora.getTime() - t >= HORAS_LEMBRETE_RASCUNHO * H;
}

/** As etapas com pendência (pendenciasParaPublicar), pelo nome do assistente em minúsculas, e a revisão no fim. */
export function etapasQueFaltam(p: { etapas: readonly { n: number; faltam: readonly unknown[] }[] }): string[] {
  const revisao = NOMES_ETAPAS[NOMES_ETAPAS.length - 1].toLowerCase();
  const nomes = p.etapas.filter((e) => e.faltam.length > 0 && NOMES_ETAPAS[e.n - 1]).map((e) => NOMES_ETAPAS[e.n - 1].toLowerCase());
  return [...nomes.filter((n) => n !== revisao), revisao];
}

/** "Faltam 3 etapas para publicar: fotos, preço e revisão." / "Falta 1 etapa para publicar: revisão." */
export function linhaEtapasQueFaltam(nomes: readonly string[]): string {
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}` : (nomes[0] ?? "");
  return nomes.length === 1 ? `Falta 1 etapa para publicar: ${lista}.` : `Faltam ${nomes.length} etapas para publicar: ${lista}.`;
}

type DadosLembrete = { siteUrl: string; titulo: string; linha: string; href: string; outros: string };

const tituloDoRascunho = (t: string) => t.trim() || TITULO_RASCUNHO_SEM_TITULO;

/** O corpo depois do texto: o cartão do rascunho, o botão, a nota de lembrete único e o link para desligar. */
export function htmlLembreteRascunho(d: DadosLembrete): string {
  const outros = d.outros ? `<div class="vn-mut" style="margin-top:6px;font-size:13px;color:#6b7280;">${escaparHtml(d.outros)}</div>` : "";
  return [
    `<table role="presentation" cellpadding="0" cellspacing="0" class="vn-box" style="width:100%;margin:0 0 20px;padding:12px 14px;background:#f2fbe9;border:1px solid #dcefc5;border-radius:12px;"><tr><td>`,
    `<div class="vn-t" style="font-size:15px;font-weight:700;color:#123b26;">${escaparHtml(tituloDoRascunho(d.titulo))}</div>`,
    `<div class="vn-p" style="margin-top:4px;font-size:14px;color:#374151;">${escaparHtml(d.linha)}</div>`,
    outros,
    `</td></tr></table>`,
    botaoEmail(`${d.siteUrl}${d.href}`, TEXTOS_LEMBRETE_RASCUNHO.cta),
    `<p class="vn-mut" style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6b7280;">${TEXTOS_LEMBRETE_RASCUNHO.unico}</p>`,
    `<p class="vn-mut" style="margin:8px 0 0;font-size:12px;color:#6b7280;"><a href="${d.siteUrl}${HREF_NAO_RECEBER_LEMBRETE}" style="color:#6b7280;">${TEXTOS_LEMBRETE_RASCUNHO.naoReceber}</a></p>`,
  ].join("");
}

/** A versão em texto puro, na mesma ordem. */
export function textoLembreteRascunho(d: DadosLembrete): string {
  return [
    [tituloDoRascunho(d.titulo), d.linha, d.outros].filter(Boolean).join("\n"),
    `${TEXTOS_LEMBRETE_RASCUNHO.cta}: ${d.siteUrl}${d.href}`,
    `${TEXTOS_LEMBRETE_RASCUNHO.unico}\n${TEXTOS_LEMBRETE_RASCUNHO.naoReceber}: ${d.siteUrl}${HREF_NAO_RECEBER_LEMBRETE}`,
  ].join("\n\n");
}
