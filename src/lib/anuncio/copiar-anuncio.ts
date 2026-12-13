/*
  A1 — copiar um anúncio existente (decisão do Daniel, 12/12; cercas do coordenador). PURO.
  • A cópia nasce RASCUNHO (um anúncio novo, com id próprio); o original não muda.
  • O título vem do original, mas tem de diferir dele para publicar (dois anúncios do dono com o mesmo nome confundem
    o morador e a busca).
  • Sem fotos (e sem o vídeo), sem documento nem autorização, sem comprovações: tudo isso é da CASA de lá.
  • O endereço também é da casa de lá: o bairro e os lugares por perto saem; a cidade fica (é onde o dono anuncia).
  • As declarações do padrão mínimo vêm pré-marcadas, mas só contam depois de o dono confirmar NESTE anúncio.
*/

export interface CopiaDe {
  /** Id do anúncio original. */
  id: string;
  /** Título do original (o da cópia tem de diferir). */
  titulo: string;
  /** Chaves do padrão mínimo confirmadas no original (vêm pré-marcadas, a confirmar). */
  padraoMinimo: string[];
  /** O editor já trouxe o conteúdo do original para este rascunho (aplica uma vez só). */
  aplicada: boolean;
}

const chaves = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0))] : []);

/** O draft_data do rascunho que a ação "Copiar como novo anúncio" cria: só a marca; o conteúdo vem no editor. */
export function marcaDaCopia(origem: { id: string; title: string }, padraoMinimo: readonly unknown[]): { copiaDe: CopiaDe } {
  return { copiaDe: { id: origem.id, titulo: origem.title, padraoMinimo: chaves(padraoMinimo), aplicada: false } };
}

/** A marca de cópia guardada no rascunho, ou null (rascunho que não é cópia, ou marca estragada). */
export function copiaDoRascunho(d: unknown): CopiaDe | null {
  if (!d || typeof d !== "object") return null;
  const c = (d as { copiaDe?: unknown }).copiaDe;
  if (!c || typeof c !== "object") return null;
  const o = c as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id || typeof o.titulo !== "string") return null;
  return { id: o.id, titulo: o.titulo, padraoMinimo: chaves(o.padraoMinimo), aplicada: o.aplicada === true };
}

/** Campos do anúncio gravado que as cercas tocam (o resto passa como veio). */
type Copiavel = {
  photos?: unknown;
  videoUrl?: unknown;
  videoArquivo?: unknown;
  autorizacaoAnexada?: unknown;
  subleaseDocTipo?: unknown;
  subleaseAuthorized?: unknown;
  detalhesAnuncio?: unknown;
  neighborhood?: unknown;
  proximities?: unknown;
  googlePlaces?: unknown;
};

/** O grupo da chácara sem o ponto no mapa (e sem a distância calculada dele): o ponto é da casa de lá. */
function semPontoDaChacara(d: unknown): unknown {
  if (!d || typeof d !== "object") return d;
  const ch = (d as { chacara?: unknown }).chacara;
  if (!ch || typeof ch !== "object") return d;
  const { pontoMarcado: _ponto, distanciaCidadeKm: _km, ...resto } = ch as Record<string, unknown>;
  return { ...(d as Record<string, unknown>), chacara: resto };
}

/**
 * O anúncio original sem o que é da casa de lá (fotos, vídeo, documento e a declaração de sublocação autorizada, bairro,
 * lugares por perto e o ponto da chácara no mapa).
 */
export function semCercasDaCopia<T extends Copiavel>(origem: T): T {
  return {
    ...origem,
    photos: [],
    videoUrl: "",
    videoArquivo: "",
    autorizacaoAnexada: false,
    subleaseDocTipo: "",
    subleaseAuthorized: false,
    detalhesAnuncio: semPontoDaChacara(origem.detalhesAnuncio),
    neighborhood: "",
    proximities: [],
    googlePlaces: [],
  };
}

export const MSG_TITULO_DA_COPIA = "Este anúncio é cópia de «{titulo}». Mude o título para publicar: dois anúncios não podem ter o mesmo nome.";

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** A recusa de publicar a cópia com o título do original, ou null. */
export function erroTituloDaCopia(titulo: string, copia: CopiaDe | null): string | null {
  if (!copia) return null;
  return normal(titulo) === normal(copia.titulo) ? MSG_TITULO_DA_COPIA.replace("{titulo}", copia.titulo) : null;
}

/**
 * Os itens do padrão mínimo que vieram pré-marcados do original e ainda não foram confirmados aqui. `validas` (as chaves
 * do padrão de hoje) tira as que deixaram de existir.
 */
export function padraoAConfirmar(copia: CopiaDe | null, confirmadosAqui: readonly string[], validas?: readonly string[]): string[] {
  if (!copia) return [];
  const ja = new Set(confirmadosAqui);
  const existe = validas ? new Set(validas) : null;
  return copia.padraoMinimo.filter((k) => !ja.has(k) && (!existe || existe.has(k)));
}
