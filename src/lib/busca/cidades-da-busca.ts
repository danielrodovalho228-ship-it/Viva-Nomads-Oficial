/*
  E1397 (ordem directa do Daniel, 11/12) — a cidade na entrada da busca, à FF. PURO.
  A sugestão é a cidade atendida com a UF ("Uberlândia, MG"); por enquanto só ela — sem bairros (a pessoa digita,
  aparece a cidade, toca, pronto). A /buscar continua a filtrar pelo nome da cidade (?local=Uberlândia); a barra e a
  folha mostram o rótulo com a UF.
*/
import { chaveCidade } from "../cidades.ts";

export const CIDADES_DA_BUSCA: readonly { nome: string; uf: string }[] = [{ nome: "Uberlândia", uf: "MG" }];

const rotulo = (c: { nome: string; uf: string }) => `${c.nome}, ${c.uf}`;

/** A cidade atendida que o texto nomeia ("uberlandia", "Uberlândia", "Uberlândia, MG"), ou null. */
function cidadeDoTexto(texto: string | null | undefined) {
  const k = chaveCidade(texto);
  if (!k) return null;
  return CIDADES_DA_BUSCA.find((c) => k === chaveCidade(c.nome) || k === chaveCidade(rotulo(c))) ?? null;
}

/** As sugestões para o que foi digitado: as cidades atendidas cujo nome começa (ou contém) o texto, com a UF. */
export function sugestoesDeCidade(texto: string): string[] {
  const k = chaveCidade(texto);
  if (!k) return [];
  return CIDADES_DA_BUSCA.filter((c) => chaveCidade(rotulo(c)).includes(k)).map(rotulo);
}

/** O rótulo da barra e da folha: "Uberlândia, MG" para a cidade atendida; outro texto, como veio; vazio = null. */
export function rotuloDaCidade(local: string | null | undefined): string | null {
  const c = cidadeDoTexto(local);
  if (c) return rotulo(c);
  const t = String(local ?? "").trim();
  return t || null;
}

/** O que a /buscar recebe em ?local=: o nome da cidade atendida (sem a UF); outro texto, aparado. */
export function localDaBusca(texto: string | null | undefined): string {
  return cidadeDoTexto(texto)?.nome ?? String(texto ?? "").trim();
}
