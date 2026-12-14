/*
  Tela 14 do mockup menu-destinos-celular.html (aprovado pelo Daniel, 12/12/2026): a entrada do "Anuncie o seu imóvel".
  Direto ao cadastro, sem qualificação prévia: o nível da casa é tratado dentro do cadastro, com as fotos. Puro.
*/
import { TEXTO_REGRA_UNICA } from "../cobranca/regra.ts";

/** A entrada, para onde o menu "Anunciar meu imóvel" leva. */
export const HREF_ENTRADA_ANUNCIAR = "/dashboard/anunciar";
/** "Começar o cadastro": o cadastro novo, direto no passo 1. */
export const HREF_COMECAR_CADASTRO = "/dashboard/imoveis/novo?novo=1";

export const hrefContinuarRascunho = (id: string) => `/dashboard/imoveis/novo?draft=${encodeURIComponent(id)}`;

/** Cadastro direto: só `?novo=1` de um anúncio novo (a edição `?id=` e a retomada `?draft=` seguem o caminho delas). */
export function cadastroDireto(p: { get(nome: string): string | null }): boolean {
  return p.get("novo") === "1" && !p.get("id") && !p.get("draft");
}

/** A URL sem o `?novo`, depois de lido: recarregar a página não recomeça um anúncio novo. */
export function semNovoNaUrl(caminho: string, busca: string): string {
  const p = new URLSearchParams(busca);
  p.delete("novo");
  const resto = p.toString();
  return resto ? `${caminho}?${resto}` : caminho;
}

export const TEXTOS_ANUNCIAR = {
  titulo: "Anunciar a sua casa",
  contexto: "Casas mobiliadas para estadias de 30 a 180 dias, com contrato de verdade.",
  comoTitulo: "Como é o cadastro",
  comoTexto:
    "10 passos curtos, com guardar e sair quando quiser. Fotos por cômodo, as regras da casa, o preço com tudo à vista e a revisão no fim. O rascunho fica guardado.",
  custoTitulo: "Quanto custa",
  custoTexto: TEXTO_REGRA_UNICA,
  rascunhoTitulo: "Você tem um rascunho",
  continuar: "Continuar",
  comecar: "Começar o cadastro",
} as const;
