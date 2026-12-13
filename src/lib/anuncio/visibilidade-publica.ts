/*
  Adequação silenciosa (cura): a visibilidade pública de um anúncio, numa função só. PURO.
  Antes, o anúncio abaixo do padrão mínimo ("em adequação") só saía da /buscar (filtro no navegador); a home, as páginas
  de cidade, o "perto de", o comparar, o sitemap, a API pública, a correspondência de pedidos e os alertas de buscas
  guardadas continuavam a mostrá-lo — e o dono nunca era avisado de que tinha saído da busca.
  Agora todas as superfícies públicas perguntam aqui. A página direta não é 404: diz "Este anúncio não está disponível
  no momento". O painel mostra "Fora da busca" com o motivo e a ligação para resolver. O dono recebe UMA notificação
  (sino e e-mail) quando o anúncio sai da busca por este motivo.
*/
import type { NivelOuAdequacao } from "../../config/niveis.ts";
import { destinoNivel } from "../niveis/destino-nivel.ts";

export type MotivoForaDaBusca = "em_adequacao";

export interface AnuncioParaVisibilidade {
  status?: string | null;
  nivel?: NivelOuAdequacao | null;
}

export type Visibilidade = { visivel: true } | { visivel: false; motivo: MotivoForaDaBusca | "fora_do_ar" };

/** A página direta de um anúncio que existe, está no ar e não pode aparecer ao público (não é 404). */
export const TEXTO_ANUNCIO_INDISPONIVEL = "Este anúncio não está disponível no momento";

/** Os metadados da página direta fora do público: só o título (posto pela página), fora do índice. */
export const METADADOS_FORA_DO_PUBLICO = { robots: { index: false, follow: true } } as const;

/** O selo do painel do dono. */
export const ROTULO_FORA_DA_BUSCA = "Fora da busca";

export const MOTIVOS_FORA_DA_BUSCA: Record<MotivoForaDaBusca, { motivo: string; acao: string }> = {
  em_adequacao: {
    motivo: "O anúncio está abaixo do padrão mínimo Viva: falta comprovar itens obrigatórios.",
    acao: "Completar o padrão mínimo",
  },
};

/**
 * A regra única. Só o anúncio ATIVO aparece; entre os ativos, o que está em adequação (abaixo do padrão mínimo) não.
 * Sem nível calculado (anúncio antigo ou leitura que falhou) continua visível, como sempre foi na busca.
 */
export function visibilidadePublica(p: AnuncioParaVisibilidade): Visibilidade {
  if (p.status != null && p.status !== "active") return { visivel: false, motivo: "fora_do_ar" };
  if (p.nivel === "em_adequacao") return { visivel: false, motivo: "em_adequacao" };
  return { visivel: true };
}

export function visivelPublicamente(p: AnuncioParaVisibilidade): boolean {
  return visibilidadePublica(p).visivel;
}

/** Só o motivo de adequação (o anúncio está no ar, mas fora da busca); null se aparece ou se nem está no ar. */
export function motivoForaDaBusca(p: AnuncioParaVisibilidade): MotivoForaDaBusca | null {
  const v = visibilidadePublica(p);
  return !v.visivel && v.motivo !== "fora_do_ar" ? v.motivo : null;
}

/** O aviso do painel: "Fora da busca", o motivo e a ligação para resolver. Só para o anúncio no ar e escondido. */
export function foraDaBuscaNoPainel(p: AnuncioParaVisibilidade & { id: string }): { rotulo: string; motivo: string; acao: string; href: string } | null {
  if (p.status !== "active") return null;
  const m = motivoForaDaBusca(p);
  if (!m) return null;
  return { rotulo: ROTULO_FORA_DA_BUSCA, ...MOTIVOS_FORA_DA_BUSCA[m], href: destinoNivel(p.id, p.status) };
}

/** O nível acabou de passar para "em adequação" (vindo de outro, ou do primeiro cálculo)? É a hora do aviso único. */
export function saiuDaBuscaAgora(antes: NivelOuAdequacao | null, depois: NivelOuAdequacao): boolean {
  return depois === "em_adequacao" && antes !== "em_adequacao";
}
