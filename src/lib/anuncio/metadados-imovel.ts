/*
  TÍTULO E DESCRIÇÃO DA ABA DA PÁGINA DO IMÓVEL (ordem dd15064d, D6) — regra pura.
  O título anuncia o mesmo TOTAL do mês que o cartão (textosTotalMensal), não o valor base.
*/
import type { Property } from "../types";
import { textosTotalMensal } from "../precos.ts";
import { quartosTexto } from "./plural.ts";
import { limitarMeta } from "../seo/meta-descricao.ts";
import { linhaLocalizacao } from "../localizacao.ts";
import { isExemplo } from "../demo-listing.ts";

export function tituloAbaImovel(p: Property): string {
  return `${p.title} — ${textosTotalMensal(p).destaque}`;
}

export function descricaoAbaImovel(p: Property): string {
  return limitarMeta(
    `Imóvel mobiliado em ${linhaLocalizacao(p.neighborhood, p.city, p.state)}: ${p.propertyType.toLowerCase()} de ${quartosTexto(p.bedrooms)} · ${p.areaM2} m² · estadia de 30 a 180 dias.`,
  );
}

/*
  E1297 perna B — a prévia de partilha (WhatsApp, redes) do anúncio de exemplo diz que é exemplo logo no começo. A aba
  e a meta description seguem as regras de sempre (D6, #145); o anúncio real não muda. PROPOSTA DE TEXTO.
*/
export const MARCA_EXEMPLO_PREVIA = "ANÚNCIO DE EXEMPLO · não está para alugar";

export function tituloPartilhaImovel(p: Property): string {
  return isExemplo(p) ? `Anúncio de exemplo · ${tituloAbaImovel(p)}` : tituloAbaImovel(p);
}

export function descricaoPartilhaImovel(p: Property): string {
  return isExemplo(p) ? limitarMeta(`Anúncio de exemplo, não está para alugar. ${descricaoAbaImovel(p)}`) : descricaoAbaImovel(p);
}
