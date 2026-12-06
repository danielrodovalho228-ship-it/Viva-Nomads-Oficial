/*
  E1348 (classe B, dados) — o rascunho com draft_data PARCIAL (antigo, de antes de o autosave guardar todos os campos)
  abria no assistente com os campos que faltam vazios: o assistente só lia o draft_data, o cartão de Meus imóveis
  sobrepõe as colunas. Na publicação, os vazios regravavam as colunas. PURO: completa o draft_data com as colunas
  gravadas antes de o aplicar ao formulário. O que o draft_data tem vence; o vazio ("", null, lista vazia) conta como
  falta; coluna vazia ou zerada não inventa valor. As chaves e as conversões são as mesmas de aplicarImovel (edição).
*/

/** O que a carga da edição (loadPropertyForEdit) devolve e este completamento usa. */
export interface ColunasGravadas {
  title?: string | null;
  propertyType?: string | null;
  description?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  areaM2?: number | null;
  parkingSpots?: number | null;
  maxGuests?: number | null;
  minPeriodDays?: number | null;
  maxPeriodDays?: number | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  monthlyPrice?: number | null;
  airbnbMonthlyPrice?: number | null;
  condoFee?: number | null;
  neighborhood?: string | null;
  city?: string | null;
  videoUrl?: string | null;
  internetMbps?: number | null;
  photos?: string[] | null;
}

const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? String(v) : undefined);
const dia = (v: unknown) => (typeof v === "string" && v.trim() ? v.slice(0, 10) : undefined);

/** Chave do draft_data → valor a partir das colunas (undefined = a coluna não tem). */
const DAS_COLUNAS: Record<string, (c: ColunasGravadas) => unknown> = {
  title: (c) => texto(c.title),
  propertyType: (c) => texto(c.propertyType),
  description: (c) => texto(c.description),
  bedrooms: (c) => numero(c.bedrooms),
  bathrooms: (c) => numero(c.bathrooms),
  areaM2: (c) => numero(c.areaM2),
  parkingSpots: (c) => numero(c.parkingSpots),
  maxGuests: (c) => numero(c.maxGuests),
  minPeriod: (c) => numero(c.minPeriodDays),
  maxPeriod: (c) => numero(c.maxPeriodDays),
  availableFrom: (c) => dia(c.availableFrom),
  availableUntil: (c) => dia(c.availableUntil),
  monthlyPrice: (c) => numero(c.monthlyPrice),
  airbnbMensal: (c) => numero(c.airbnbMonthlyPrice),
  condoFee: (c) => numero(c.condoFee),
  neighborhood: (c) => texto(c.neighborhood),
  city: (c) => texto(c.city),
  videoUrl: (c) => texto(c.videoUrl),
  internetMbps: (c) => numero(c.internetMbps),
  photos: (c) => {
    const urls = (c.photos ?? []).filter((u): u is string => typeof u === "string" && !!u);
    return urls.length ? urls.map((url, i) => ({ id: `col-${i}`, url, name: "", path: null, demo: false })) : undefined;
  },
};

export const CHAVES_DAS_COLUNAS: readonly string[] = Object.keys(DAS_COLUNAS);

function vazio(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0);
}

/** O draft_data existe e falta nele alguma chave que as colunas guardam? (draft_data nulo é o caso do E1035.) */
export function rascunhoParcial(d: unknown): boolean {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  const r = d as Record<string, unknown>;
  return CHAVES_DAS_COLUNAS.some((k) => vazio(r[k]));
}

/** Cópia do draft_data com o que falta preenchido pelas colunas. Não muda o recebido. */
export function rascunhoComColunas(d: Record<string, unknown>, c: ColunasGravadas): Record<string, unknown> {
  const r: Record<string, unknown> = { ...d };
  for (const [k, ler] of Object.entries(DAS_COLUNAS)) {
    if (!vazio(r[k])) continue;
    const v = ler(c);
    if (v !== undefined) r[k] = v;
  }
  return r;
}
