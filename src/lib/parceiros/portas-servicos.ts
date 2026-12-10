/*
  E1368 — portas internas (ORDEM-DUET-2182). As portas de dentro do produto que levam às páginas públicas de SERVIÇOS
  seguem a mesma flag das páginas (NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO, src/lib/flags.ts): com ela desligada, a porta
  não aparece (cartões e botões) nem liga para o 404 (e-mails, sino e push vão sem o link). Com ela ligada, tudo como
  hoje. PURO (node --test): a decisão vem por parâmetro e, sem ele, da flag.

  Escondidas com a flag desligada (as que dão 404 em servicos-publicos-regra.ts): /parceiros/buscar, /parceiros/fotografos
  e a página de cada parceiro (/parceiros/<slug>). Ficam: /parceiros (redirecciona para o recrutamento de avaliadores),
  /parceiros/avaliadores e /parceiros/ativar.
*/
import { servicosPublicosLigados } from "../flags.ts";

const FICAM = new Set(["avaliadores", "ativar"]);

/** O href é uma porta para uma página de serviços que está escondida? */
export function portaParaServicoEscondido(href: string | null | undefined, ligado: boolean = servicosPublicosLigados()): boolean {
  if (ligado || !href) return false;
  const m = /^\/parceiros\/([^/?#]+)/.exec(href);
  return !!m && !FICAM.has(m[1]);
}

/** O href da porta, ou null quando ela está escondida (quem chama não desenha a porta / não põe o link). */
export function hrefDaPorta(href: string, ligado?: boolean): string | null;
export function hrefDaPorta(href: string | null | undefined, ligado?: boolean): string | null;
export function hrefDaPorta(href: string | null | undefined, ligado: boolean = servicosPublicosLigados()): string | null {
  if (!href) return null;
  return portaParaServicoEscondido(href, ligado) ? null : href;
}

/** Painel do parceiro: a aba "Cartão para divulgar" é o QR da página pública — sai com a página escondida. */
export function abasDoPainelParceiro<T extends { id: string }>(abas: readonly T[], ligado: boolean = servicosPublicosLigados()): T[] {
  return ligado ? [...abas] : abas.filter((a) => a.id !== "cartao");
}
