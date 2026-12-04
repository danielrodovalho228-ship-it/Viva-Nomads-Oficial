/*
  TÍTULO E DESCRIÇÃO DA ABA DA PÁGINA DO IMÓVEL (ordem dd15064d, D6) — regra pura.
  O título anuncia o mesmo TOTAL do mês que o cartão (textosTotalMensal), não o valor base.
*/
import type { Property } from "../types";
import { textosTotalMensal } from "../precos.ts";
import { quartosTexto } from "./plural.ts";
import { limitarMeta } from "../seo/meta-descricao.ts";
import { linhaLocalizacao } from "../localizacao.ts";
import { isExemplo, ehAnuncioDeTeste } from "../demo-listing.ts";

export function tituloAbaImovel(p: Property): string {
  return `${p.title} — ${textosTotalMensal(p).destaque}`;
}

export function descricaoAbaImovel(p: Property): string {
  return limitarMeta(
    `Imóvel mobiliado em ${linhaLocalizacao(p.neighborhood, p.city, p.state)}: ${p.propertyType.toLowerCase()} de ${quartosTexto(p.bedrooms)} · ${p.areaM2} m² · estadia de 30 a 180 dias.`,
  );
}

/*
  E1297 perna B (decisões do coordenador, ORDEM-DUET-1760) — o anúncio que não é oferta real diz isso na aba, na prévia
  de partilha (WhatsApp, redes) e na imagem, e fica fora do Google. Uma fonte só para "é exemplo": isExemplo, a MESMA
  função que marca os cartões de exemplo na busca (E1294) — nenhuma lista de ids à parte. O anúncio de TESTE abre sem
  conta pelo link (getProperty público, E93/E786): leva a mesma marca e o mesmo noindex, pela regra única do teste
  (marca no título ou dono conta de teste). O anúncio real não muda.
*/
export const MARCA_EXEMPLO = "Anúncio de exemplo";
export const MARCA_EXEMPLO_PREVIA = "ANÚNCIO DE EXEMPLO · NÃO ESTÁ PARA ALUGAR";
export const ALT_PREVIA = "Imóvel no Viva Nomads";
export const ALT_PREVIA_EXEMPLO = "Foto ilustrativa de um anúncio de exemplo da Viva Nomads";

/** Leva a marca de exemplo? `donoTeste` = o dono é conta de teste (lido no servidor, E786). */
export function marcadoComoExemplo(p: Pick<Property, "id" | "title">, donoTeste = false): boolean {
  return isExemplo(p) || ehAnuncioDeTeste(p.title) || donoTeste;
}

/** Título da aba E da partilha: "Anúncio de exemplo · {título}" no marcado; o de sempre (D6) no real. */
export function tituloComMarca(p: Property, marcado: boolean): string {
  return marcado ? `${MARCA_EXEMPLO} · ${tituloAbaImovel(p)}` : tituloAbaImovel(p);
}

/** Descrição de partilha: "Anúncio de exemplo. {descrição}" no marcado (cortada nos 155); a de sempre no real. */
export function descricaoPartilhaImovel(p: Property, marcado: boolean): string {
  return marcado ? limitarMeta(`${MARCA_EXEMPLO}. ${descricaoAbaImovel(p)}`) : descricaoAbaImovel(p);
}
