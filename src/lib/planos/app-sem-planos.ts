/*
  E1340 delta (ORDEM-DUET-1966) — o filtro ÚNICO do aplicativo para planos e carteiras pagas (regra 3.1.1 da Apple).
  No modo app nenhuma superfície descreve, dá preço ou explica como comprar planos ou carteiras pagas, nem manda ao
  site para isso. A taxa de serviço e a escada ficam (são a comissão do contrato, não uma compra). No site nada muda:
  quem não está no app não passa por aqui. Puro (node --test).
*/
import { TEXTO_CARTEIRAS } from "../../config/planos.ts";

/** Texto do coordenador: a resposta da assistente, no app, a qualquer pergunta sobre planos. */
export const RESPOSTA_PLANOS_APP = "Não consigo ajudar com planos pelo aplicativo.";

/**
 * O texto para o app: sai a linha das carteiras ("Carteira a partir de … fale com a Viva."), onde quer que esteja —
 * inclusive dentro da escada com carteiras (FRASE_ESCADA_TAXAS = escada só + a linha). O resto fica igual.
 */
export function textoParaOApp(texto: string): string {
  return texto.split(` ${TEXTO_CARTEIRAS}`).join("").split(`${TEXTO_CARTEIRAS} `).join("").split(TEXTO_CARTEIRAS).join("").trim();
}

/** Portas dos planos: a página de preços (e a antiga de planos/assinatura) e as âncoras das taxas/carteiras do site. */
function ehPortaDePlanos(href: string): boolean {
  const [caminho, ancora] = [href.split(/[?#]/)[0], href.includes("#") ? href.slice(href.indexOf("#") + 1) : ""];
  if (["/precos", "/planos", "/dashboard/assinatura"].includes(caminho)) return true;
  return ancora === "carteiras" || ancora === "taxa";
}

/** Os links para o app: saem as portas dos planos; o resto fica, na mesma ordem. */
export function linksParaOApp<T extends { href: string }>(links: readonly T[]): T[] {
  return links.filter((l) => !ehPortaDePlanos(l.href));
}

/**
 * Os links de uma pergunta da Ajuda pelo modo: os do site só com o site confirmado (`false`). Enquanto não se sabe (`null`,
 * na renderização do servidor) e no app, os links do app — na dúvida, nunca a porta dos planos.
 */
export function linksDaAjuda<T extends { href: string }>(links: readonly T[] | undefined, app: boolean | null): T[] {
  return app === false ? [...(links ?? [])] : linksParaOApp(links ?? []);
}

/** A pessoa pergunta de planos, carteiras ou mensalidade (no app, a resposta é a frase fixa). */
export function perguntaSobrePlanos(texto: string): boolean {
  return /\bplanos?\b|\bcarteiras?\b|\bmensalidades?\b/i.test(texto);
}

/**
 * A resposta do modelo, no app: se escapar menção a planos, carteiras ou às páginas de preço, vale a frase fixa. "Sem
 * mensalidade" fica (é a regra única da taxa, TEXTO_REGRA_UNICA, que o app mantém).
 */
export function respostaParaOApp(resposta: string): string {
  return /carteira|\bplanos?\b|\/precos|\/planos|\/dashboard\/assinatura/i.test(resposta) ? RESPOSTA_PLANOS_APP : resposta;
}
