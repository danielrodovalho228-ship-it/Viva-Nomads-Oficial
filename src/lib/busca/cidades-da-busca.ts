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

/**
 * E1410 (Pista 3, ordem 2358): o local da busca casa com o bairro ou a cidade do imóvel com ou sem acento e em qualquer
 * caixa ("uberlandia", "UBERLANDIA" e "Uberlândia" dão a MESMA lista). Antes a comparação era só em minúsculas: sem o
 * acento, a lista zerava. Sem local, tudo casa.
 */
export function localCasaImovel(texto: string | null | undefined, imovel: { neighborhood?: string | null; city?: string | null }): boolean {
  const k = chaveCidade(texto);
  if (!k) return true;
  return chaveCidade(`${imovel.neighborhood ?? ""} ${imovel.city ?? ""}`).includes(k);
}

/**
 * M8 (classificação do coordenador): o nome da cidade nos títulos da /buscar vem da lista oficial — a cidade atendida
 * (CIDADES_DA_BUSCA, a mesma de CITIES) e, fora dela, o nome oficial do município no IBGE ("sao paulo" → "São Paulo").
 * O que não é cidade (um bairro, um endereço) fica como foi escrito, aparado.
 */
export function nomeDoLocalNoTitulo(texto: string | null | undefined, municipios: Record<string, readonly string[]>): string {
  const t = String(texto ?? "").trim().replace(/\s+/g, " ");
  if (!t) return "";
  const atendida = cidadeDoTexto(t);
  if (atendida) return atendida.nome;
  const m = /^(.*?)\s*[–—\-/,]\s*([A-Za-z]{2})$/.exec(t);
  const nome = m ? m[1] : t;
  const uf = m ? m[2].toUpperCase() : "";
  const k = chaveCidade(nome);
  const achadas: string[] = [];
  for (const [u, lista] of Object.entries(municipios)) {
    if (uf && u !== uf) continue;
    const c = lista.find((x) => chaveCidade(x) === k);
    if (c) achadas.push(c);
  }
  // Homônimos em UFs diferentes têm o mesmo nome oficial (com acento): basta o primeiro.
  return achadas[0] ?? t;
}
