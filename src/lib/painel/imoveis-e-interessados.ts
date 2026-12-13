/*
  E1467, fatia 2 (painéis da área logada, desenho aprovado em 12/12/2026): as regras puras de Meus imóveis e Interessados.
   - Meus imóveis: um cartão limpo por imóvel — foto, estado, interessados, estadias e favoritados, e a linha do nível
     com o próximo passo. As outras ações vivem dentro do anúncio ("Neste anúncio", no editor).
   - Interessados: um estado só por pessoa ("Novo", "Aceito", "Recusado", "Expirado"); a identidade só aparece quando
     está confirmada.
  Puro: sem React, sem banco.
*/
import { ROTULO_NIVEL, type Nivel, type NivelOuAdequacao } from "../../config/niveis.ts";

const SEM_LEITURA = "—";

/** Os números do cartão de um imóvel publicado. null = leitura falhou ("—", nunca um zero falso). */
export interface NumerosDoImovel {
  interessados: number | null;
  estadias: number | null;
  favoritos: number | null;
}

/** O que o servidor lê para o cartão: os números e o próximo nível com o que falta (null = não lido). */
export interface CartaoDoImovel {
  numeros: NumerosDoImovel;
  nivel: { atual: NivelOuAdequacao; proximo: Nivel | null; falta: string[] } | null;
}

export function linhasDoCartao(n: NumerosDoImovel | null | undefined): { id: keyof NumerosDoImovel; rotulo: string; valor: string }[] {
  const v = (x: number | null | undefined) => (x === null || x === undefined ? SEM_LEITURA : String(x));
  const estadias = n?.estadias === null || n?.estadias === undefined ? SEM_LEITURA : n.estadias === 0 ? "nenhuma" : `${n.estadias} em andamento`;
  return [
    { id: "interessados", rotulo: "Interessados", valor: v(n?.interessados) },
    { id: "estadias", rotulo: "Estadias", valor: estadias },
    { id: "favoritos", rotulo: "Favoritos", valor: v(n?.favoritos) },
  ];
}

/**
 * A linha do nível com o próximo passo: "Para chegar ao Conforto, falta: Micro-ondas." (com "e mais N" quando há mais).
 * No Premium, "Já está no nível mais alto."; em adequação, o passo é completar o Essencial (o padrão mínimo).
 */
export function linhaDoNivel(o: { nivel: NivelOuAdequacao | null | undefined; proximo: Nivel | null; falta: readonly string[] }): string | null {
  if (!o.nivel) return null;
  if (o.nivel === "em_adequacao") return "Para chegar ao Essencial, complete o padrão mínimo do imóvel.";
  if (!o.proximo) return "Já está no nível mais alto.";
  if (!o.falta.length) return `Para chegar ao ${ROTULO_NIVEL[o.proximo]}, veja o que falta na página do nível.`;
  const resto = o.falta.length - 1;
  return `Para chegar ao ${ROTULO_NIVEL[o.proximo]}, falta: ${o.falta[0]}${resto > 0 ? ` e mais ${resto}` : ""}.`;
}

export const rotuloDoNivel = (nivel: NivelOuAdequacao | null | undefined): string | null =>
  !nivel ? null : nivel === "em_adequacao" ? "Em adequação" : ROTULO_NIVEL[nivel];

export type EstadoUiInteressado = "open" | "approved" | "rejecting" | "rejected" | "expired";

/** O estado ÚNICO de cada interessado na lista (o que decide o cartão; nada de semáforo e selo de estado ao lado). */
export function estadoDoInteressado(st: EstadoUiInteressado): { chave: "novo" | "aceito" | "recusado" | "expirado"; rotulo: string; tom: string } {
  if (st === "approved") return { chave: "aceito", rotulo: "Aceito", tom: "bg-sage-100 text-forest" };
  if (st === "rejected") return { chave: "recusado", rotulo: "Recusado", tom: "bg-red-50 text-red-700" };
  if (st === "expired") return { chave: "expirado", rotulo: "Expirado", tom: "bg-surface-2 text-muted" };
  return { chave: "novo", rotulo: "Novo", tom: "bg-sage-100 text-forest" };
}

/** A identidade só aparece quando está confirmada (pendente, vencida ou não lida: nada se mostra). */
export function identidadeVisivel(e: { estado?: string } | null | undefined): string | null {
  return e?.estado === "confirmada" ? "Identidade verificada" : null;
}

/** O risco do perfil (o antigo semáforo) deixa de ser um estado: vira uma linha, só quando pede atenção. */
export function linhaDoRisco(light: "green" | "yellow" | "red"): string | null {
  if (light === "red") return "Alto risco no perfil: confira antes de decidir.";
  if (light === "yellow") return "Atenção: há pontos do perfil a confirmar.";
  return null;
}

/** "Neste anúncio": as ações que saíram do cartão de Meus imóveis e vivem dentro do anúncio. */
export function acoesDoAnuncio(o: { id: string; status: string }): { id: string; rotulo: string; href: string; testid: string }[] {
  const a: { id: string; rotulo: string; href: string; testid: string }[] = [];
  if (o.status === "active") a.push({ id: "ver", rotulo: "Ver a página do anúncio", href: `/imoveis/${o.id}`, testid: "neste-anuncio-ver" });
  if (o.status !== "draft") a.push({ id: "desempenho", rotulo: "Desempenho", href: `/dashboard/imoveis/${o.id}/desempenho`, testid: "desempenho-link" });
  if (o.status === "active") a.push({ id: "cartao", rotulo: "Cartão para compartilhar", href: `/dashboard/imoveis/${o.id}/cartao`, testid: "cartao-anuncio-link" });
  if (o.status !== "draft") a.push({ id: "nivel", rotulo: "Nível do imóvel", href: `/dashboard/imoveis/${o.id}/nivel`, testid: "neste-anuncio-nivel" });
  return a;
}
