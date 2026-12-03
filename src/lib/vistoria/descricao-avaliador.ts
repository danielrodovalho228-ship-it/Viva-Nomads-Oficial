/*
  E1297 (b) — a descrição de partilha do perfil público do avaliador (/avaliadores/[numero]), em vez da descrição genérica
  da home. PURO. PROPOSTA DE TEXTO (vai ao coordenador no lote antes do merge).
  O perfil do piloto (sem credenciamento) nunca se diz "credenciado" (E1075). A cidade sai pela grafia oficial do mapa.
*/
import { grafiaDaCidade } from "../cidades.ts";

export function descricaoDoAvaliador(a: { numero: string; cidade: string | null | undefined; credenciado: boolean }): string {
  const quem = a.credenciado ? `Avaliador credenciado nº ${a.numero}` : `Avaliador nº ${a.numero}`;
  const cidade = grafiaDaCidade(a.cidade);
  const onde = cidade ? ` em ${cidade}` : "";
  return `${quem} da Viva Nomads${onde}: avaliação de imóveis mobiliados pelo checklist da Viva, com as avaliações feitas e a nota de conduta.`;
}
