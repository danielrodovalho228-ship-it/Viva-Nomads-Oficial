/*
  E1467, fatia 1 (painéis da área logada, desenho aprovado em 12/12/2026): as regras puras do Início do morador.
   - O cartão "Pede a sua decisão" abre o Início com a decisão mais urgente; as outras ficam recolhidas no mesmo cartão
     (a porta "Peça na Viva" do E1391 continua no 1.º ecrã, logo a seguir).
   - "A sua jornada": números que dizem alguma coisa — candidaturas em andamento, mensagens não lidas, favoritos e buscas
     salvas. Leitura que falhou (null) mostra "—", nunca um zero falso.
   - E1468: cada modo mostra só o que é dele — no modo morador, só as estadias em que a pessoa é a moradora.
  Puro: sem React, sem banco.
*/

import { decisaoMaisUrgente } from "./decisoes.ts";

export const TITULO_CARTAO_DECISAO = "Pede a sua decisão";
export const TITULO_JORNADA = "A sua jornada";

/** A decisão que abre o Início e as que ficam recolhidas. null = nada a decidir (o cartão não aparece). */
export function cartaoDaDecisao<T>(decisoes: readonly T[]): { primeira: T; resto: T[] } | null {
  // E1500: a primeira é a mais urgente da fonte (decisaoMaisUrgente), a mesma da faixa do proprietário.
  const primeira = decisaoMaisUrgente(decisoes);
  if (primeira === null) return null;
  return { primeira, resto: decisoes.slice(1) };
}

/** "Mais 2 a decidir" (o resumo do que fica recolhido). */
export const rotuloDoResto = (n: number) => `Mais ${n} a decidir`;

export interface LinhaJornada {
  id: "candidaturas" | "mensagens" | "favoritos" | "buscas";
  rotulo: string;
  valor: string;
  href: string;
}

const SEM_LEITURA = "—";
const ABERTAS = new Set(["enviada", "em_analise"]);

/** As linhas de "A sua jornada", com números que dizem alguma coisa. */
export function jornadaDoMorador(o: {
  candidaturas: readonly { situacao: { chave: string } }[] | null;
  conversas: readonly { naoLidas?: number }[] | null;
  favoritos: number | null;
  buscas: number | null;
}): LinhaJornada[] {
  let candidaturas = SEM_LEITURA;
  if (o.candidaturas) {
    const abertas = o.candidaturas.filter((c) => ABERTAS.has(c.situacao.chave)).length;
    candidaturas = abertas > 0 ? `${abertas} em andamento` : o.candidaturas.length > 0 ? "nenhuma em andamento" : "nenhuma ainda";
  }
  let mensagens = SEM_LEITURA;
  if (o.conversas) {
    const naoLidas = o.conversas.reduce((s, c) => s + (c.naoLidas && c.naoLidas > 0 ? c.naoLidas : 0), 0);
    mensagens = naoLidas > 0 ? `${naoLidas} ${naoLidas === 1 ? "não lida" : "não lidas"}` : o.conversas.length > 0 ? "todas lidas" : "nenhuma ainda";
  }
  const numero = (n: number | null) => (n === null ? SEM_LEITURA : String(n));
  return [
    { id: "candidaturas", rotulo: "Candidaturas", valor: candidaturas, href: "/dashboard/candidaturas" },
    { id: "mensagens", rotulo: "Mensagens", valor: mensagens, href: "/dashboard/mensagens" },
    { id: "favoritos", rotulo: "Favoritos", valor: numero(o.favoritos), href: "/dashboard/favoritos" },
    { id: "buscas", rotulo: "Buscas salvas", valor: numero(o.buscas), href: "/dashboard/buscas" },
  ];
}

/** E1468: as estadias do modo — no modo morador, só aquelas em que a pessoa é a moradora; no de dono, as de dono. */
export function estadiasDoModo<T extends { papel: "proprietario" | "inquilino" }>(estadias: readonly T[], modo: "owner" | "tenant"): T[] {
  const papel = modo === "owner" ? "proprietario" : "inquilino";
  return estadias.filter((e) => e.papel === papel);
}

/** O interruptor de modo do Início (os dois modos, sempre à vista). */
export const MODOS_DO_INICIO = [
  { modo: "tenant", rotulo: "Morador" },
  { modo: "owner", rotulo: "Proprietário" },
] as const;
