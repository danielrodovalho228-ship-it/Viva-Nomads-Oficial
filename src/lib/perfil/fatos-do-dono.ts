/*
  Prova ao vivo das 06:00 (Gerente, 16/12, sobre o #4815 fundido): o espelho logado do proprietário omitia a resposta e
  os imóveis que a página pública da mesma pessoa mostra. PURO: a fonte única dos fatos do proprietário, desenhada igual,
  item a item, na página pública (/proprietario/[id]) e no espelho ("Como os outros veem você"), com o mesmo `data-fato`.
   • As estadias são as dos números de confiança (E1498): só com 1 ou mais, com o toque "{d} dias em {e} estadias".
   • Leitura que falhou (cidade vazia, data inválida, contagem null, números null): o fato some, nunca um zero inventado.
*/
import { grafiaDaCidade } from "../cidades.ts";
import { desdeLabel, type MetricaResposta } from "./perfil-publico.ts";
import { textoDiasEmEstadias, textoEstadias, type NumerosDeConfianca } from "./numeros-de-confianca.ts";

export type ChaveFato = "cidade" | "desde" | "imoveis" | "estadias" | "resposta" | "idiomas";

export interface FatoDoDono {
  chave: ChaveFato;
  texto: string;
  /** O que abre ao toque (só nas estadias). */
  detalhe?: string;
}

export function fatosDoDono(p: {
  cidade: string | null | undefined;
  desde: string | null | undefined;
  /** Os imóveis da vitrine pública do dono; null = não deu para contar. */
  imoveis: number | null | undefined;
  numeros: NumerosDeConfianca | null | undefined;
  resposta: MetricaResposta | null | undefined;
  idiomas: readonly string[] | null | undefined;
}): FatoDoDono[] {
  const out: FatoDoDono[] = [];
  const cidade = grafiaDaCidade(p.cidade);
  if (cidade) out.push({ chave: "cidade", texto: cidade });
  const desde = desdeLabel(p.desde);
  if (desde) out.push({ chave: "desde", texto: desde });
  if (typeof p.imoveis === "number" && Number.isFinite(p.imoveis) && p.imoveis >= 0) {
    out.push({ chave: "imoveis", texto: `${p.imoveis} ${p.imoveis === 1 ? "imóvel" : "imóveis"} na Viva` });
  }
  if (p.numeros && p.numeros.estadias > 0) {
    out.push({ chave: "estadias", texto: textoEstadias(p.numeros.estadias), detalhe: textoDiasEmEstadias(p.numeros.dias, p.numeros.estadias) });
  }
  out.push({ chave: "resposta", texto: p.resposta ? `Responde ${p.resposta.taxa}% das conversas, ${p.resposta.tempo}` : "Novo na Viva" });
  const idiomas = (p.idiomas ?? []).filter((x) => x && x.trim());
  if (idiomas.length > 0) out.push({ chave: "idiomas", texto: `Fala ${idiomas.join(", ")}` });
  return out;
}

/*
  Item 54 (ronda de prova das 03h do Gerente, 19/12): o espelho ("Como os outros veem você", o topo e o cartão inferior)
  mostra os fatos da página pública com o mesmo texto e o mesmo data-fato. Sai de fatosDoDono, nunca escrito à mão.
   • Os imóveis são imoveisAtivos (a mesma consulta da lista pública, E631); a contagem que falhou (null) some.
   • Morador: só o desde (imóveis e resposta são de quem anuncia).
*/
export const CHAVES_DO_ESPELHO = ["desde", "imoveis", "resposta"] as const satisfies readonly ChaveFato[];

export function fatosDoEspelho(p: {
  desde: string | null | undefined;
  imoveisAtivos: number | null | undefined;
  resposta: MetricaResposta | null | undefined;
  ehDono: boolean;
}): FatoDoDono[] {
  const todos = fatosDoDono({ cidade: null, desde: p.desde, imoveis: p.imoveisAtivos, numeros: null, resposta: p.resposta, idiomas: null });
  const chaves: readonly ChaveFato[] = p.ehDono ? CHAVES_DO_ESPELHO : ["desde"];
  return todos.filter((f) => chaves.includes(f.chave));
}
