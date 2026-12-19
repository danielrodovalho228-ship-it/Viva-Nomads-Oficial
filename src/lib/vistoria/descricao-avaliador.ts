/*
  E1297 (b) — a descrição de partilha do perfil público do avaliador (/avaliadores/[numero]), em vez da descrição genérica
  da home. PURO. Texto do coordenador (lote de textos, 03/12):
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o
     perfil mostra as avaliações feitas e a nota de conduta."
  O checklist é sempre verdade e fica. Só "o perfil mostra…" segue o que a página mostra (Gerente, 03/12): no "Novo na
  Viva" (novoNaViva, a mesma regra da página) essa parte sai inteira; sem nota de conduta à vista (DA-2 e §83: só com 5 ou mais notas de proprietários), sai só a nota. O perfil do piloto (sem credenciamento) nunca se diz
  "credenciado" (E1075). O nome da pessoa não entra. A cidade sai pela grafia oficial do mapa.
*/
import { grafiaDaCidade } from "../cidades.ts";
import { notaVisivelDoAvaliador, novoNaViva } from "./vitrine-avaliadores.ts";

export function descricaoDoAvaliador(a: {
  numero: string;
  cidade: string | null | undefined;
  credenciado: boolean;
  avaliacoesFeitas: number;
  /** §83: as notas publicadas dos proprietários (notas_conduta, 0424): a nota só aparece com 5 ou mais. */
  notasConduta: number;
  notaConduta: number | null;
}): string {
  const quem = a.credenciado ? `Avaliador credenciado nº ${a.numero}` : `Avaliador nº ${a.numero}`;
  const cidade = grafiaDaCidade(a.cidade);
  const inicio = `${quem} da Viva Nomads${cidade ? ` em ${cidade}` : ""}. Avalia imóveis mobiliados pelo checklist da Viva`;
  if (novoNaViva(a.avaliacoesFeitas, a.notaConduta)) return `${inicio}.`;
  const mostra = notaVisivelDoAvaliador(a.notasConduta, a.notaConduta) == null ? "as avaliações feitas" : "as avaliações feitas e a nota de conduta";
  return `${inicio}; o perfil mostra ${mostra}.`;
}
