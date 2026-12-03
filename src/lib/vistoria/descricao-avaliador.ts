/*
  E1297 (b) — a descrição de partilha do perfil público do avaliador (/avaliadores/[numero]), em vez da descrição genérica
  da home. PURO. Texto do coordenador (lote de textos, 03/12):
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o
     perfil mostra as avaliações feitas e a nota de conduta."
  A segunda frase só diz o que a página mostra: no "Novo na Viva" (novoNaViva, a mesma regra da página) não há avaliações
  nem nota, e a frase não entra; sem nota de conduta, a nota sai. O perfil do piloto (sem credenciamento) nunca se diz
  "credenciado" (E1075). O nome da pessoa não entra. A cidade sai pela grafia oficial do mapa.
*/
import { grafiaDaCidade } from "../cidades.ts";
import { novoNaViva } from "./vitrine-avaliadores.ts";

export function descricaoDoAvaliador(a: {
  numero: string;
  cidade: string | null | undefined;
  credenciado: boolean;
  avaliacoesFeitas: number;
  notaConduta: number | null;
}): string {
  const quem = a.credenciado ? `Avaliador credenciado nº ${a.numero}` : `Avaliador nº ${a.numero}`;
  const cidade = grafiaDaCidade(a.cidade);
  const primeira = `${quem} da Viva Nomads${cidade ? ` em ${cidade}` : ""}.`;
  if (novoNaViva(a.avaliacoesFeitas, a.notaConduta)) return primeira;
  const mostra = a.notaConduta == null ? "as avaliações feitas" : "as avaliações feitas e a nota de conduta";
  return `${primeira} Avalia imóveis mobiliados pelo checklist da Viva; o perfil mostra ${mostra}.`;
}
