/*
  Proposta e contrato, fatia 3 (mockups aprovados de 12/12/2026, tela 8): o painel de fechamento mostra o 1.º pagamento
  na forma do mockup — "O primeiro pagamento", cada linha dita "do aceite" quando o valor é o guardado no aceite, e a
  frase de que o anúncio mudar depois não muda nada. Puro: só decide os rótulos, sem valor novo (os valores são os que
  o painel já lê: a proposta aceita, ou a cópia do aceite do #4595, ou o anúncio quando não há cópia).
   - Com proposta: todos os valores são os da proposta aceita (fixados no aceite).
   - Sem proposta, com a cópia do aceite (0390): o aluguel do aceite; a limpeza de preparo do aceite só com a cópia da
     0395 (a anterior não a guarda); o resto (condomínio, contas) é do anúncio e NÃO leva "do aceite".
   - Sem cópia (aceite anterior à 0390): tudo do anúncio, dito assim.
*/
import { ROTULO_MENSAL, ROTULO_PREPARACAO } from "../precos.ts";

export type OrigemDosValores = "proposta" | "aceite" | "anuncio";

export interface ValoresDoFecho {
  origem: OrigemDosValores;
  /** A limpeza de preparo veio do aceite (proposta, ou a cópia da 0395). */
  limpezaDoAceite: boolean;
}

/** De onde vêm os valores do painel. copia = a cópia que o painel leu (null = sem cópia). */
export function valoresDoFecho(o: { comProposta: boolean; copia: { limpezaPreparo: number | null } | null }): ValoresDoFecho {
  if (o.comProposta) return { origem: "proposta", limpezaDoAceite: true };
  if (o.copia) return { origem: "aceite", limpezaDoAceite: o.copia.limpezaPreparo !== null };
  return { origem: "anuncio", limpezaDoAceite: false };
}

export const TITULO_PRIMEIRO_PAGAMENTO = "O primeiro pagamento";
export const SUBTITULO_PRIMEIRO_PAGAMENTO = "O que o morador paga no 1º pagamento.";

/** A linha veio do aceite? */
export function linhaDoAceite(rotulo: string, v: ValoresDoFecho): boolean {
  if (v.origem === "proposta") return true;
  if (v.origem === "anuncio") return false;
  if (rotulo === ROTULO_MENSAL) return true;
  if (rotulo === ROTULO_PREPARACAO) return v.limpezaDoAceite;
  return false;
}

/** O rótulo da linha no painel: "Aluguel do aceite", "Limpeza de preparo do aceite", "<parcela> do aceite"; ou o do anúncio. */
export function rotuloDaLinha(rotulo: string, v: ValoresDoFecho): string {
  const base = rotulo === ROTULO_MENSAL ? "Aluguel" : rotulo === ROTULO_PREPARACAO ? "Limpeza de preparo" : rotulo;
  return linhaDoAceite(rotulo, v) ? `${base} do aceite` : base;
}

export const NOTA_TODOS_DO_ACEITE = "Os valores são os guardados no aceite, mesmo que o anúncio tenha mudado depois.";
export const NOTA_PARTE_DO_ACEITE = "Os valores marcados “do aceite” são os guardados no aceite, mesmo que o anúncio tenha mudado depois. Os outros são os do anúncio.";
export const NOTA_DO_ANUNCIO = "Este aceite é anterior à cópia dos valores: os valores são os do anúncio.";

/** A frase debaixo do quadro, pelas linhas que ele mostra. */
export function notaDosValores(rotulos: string[], v: ValoresDoFecho): string {
  const doAceite = rotulos.filter((r) => linhaDoAceite(r, v)).length;
  if (doAceite === 0) return NOTA_DO_ANUNCIO;
  return doAceite === rotulos.length ? NOTA_TODOS_DO_ACEITE : NOTA_PARTE_DO_ACEITE;
}
