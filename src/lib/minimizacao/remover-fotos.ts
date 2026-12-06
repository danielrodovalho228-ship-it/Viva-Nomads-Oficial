import type { SupabaseClient } from "@supabase/supabase-js";

/*
  A remoção das fotos do anúncio, sem dependências do servidor (só o tipo do cliente), para correr nas travas com um
  cliente falso (E1349 / ORDEM-DUET-1997, V20 e V21). Movida de fotos-anuncio.ts sem mudar o comportamento; fotos-anuncio.ts
  reexporta tudo o que estava lá.
*/
export const BUCKET = "property-photos";
const MARCA = `/object/public/${BUCKET}/`;

/** Caminho no bucket a partir da URL pública (null se a URL não é do bucket). */
export function caminhoDaFotoPublica(url: string): string | null {
  const i = url.indexOf(MARCA);
  if (i < 0) return null;
  const c = decodeURIComponent(url.slice(i + MARCA.length).split("?")[0]);
  return c && !c.includes("..") ? c : null;
}

/**
 * E308 (causa raiz, 01/11): o mesmo arquivo pode estar em mais de um imóvel (rascunhos que reaproveitam as fotos). Antes,
 * quando UM deles tirava a foto (ou era excluído), o arquivo saía do bucket e a capa dos OUTROS virava imagem quebrada
 * (produção: 11 arquivos usados por 3 imóveis cada). Devolve os caminhos que ainda estão em `property_photos` de
 * algum imóvel ou no `draft_data` de algum rascunho — esses ficam no bucket.
 */
export async function caminhosAindaUsados(admin: SupabaseClient, urls: readonly string[]): Promise<Set<string>> {
  const usados = new Set<string>();
  const porCaminho = new Map<string, string[]>();
  for (const u of urls) {
    const c = caminhoDaFotoPublica(u);
    if (c) porCaminho.set(c, [...(porCaminho.get(c) ?? []), u]);
  }
  for (const [c, variantes] of porCaminho) {
    const consultas = [
      admin.from("property_photos").select("property_id").like("url", `%/object/public/${BUCKET}/${c}%`).limit(1),
      ...variantes.map((url) => admin.from("properties").select("id").contains("draft_data", { photos: [{ url }] }).limit(1)),
    ];
    const resultados = await Promise.all(consultas);
    // Sem conseguir conferir, NÃO apaga (apagar um arquivo em uso quebra a capa de outro imóvel).
    if (resultados.some((r) => r.error || (r.data ?? []).length > 0)) usados.add(c);
  }
  return usados;
}

/**
 * O mesmo que apagarFotosDoAnuncio, dizendo também se falhou (E1349 / ORDEM-DUET-1992: quem apaga a conta guarda as
 * fotos que não saíram para a repetição). Sem cliente de serviço não há como apagar: conta como falha.
 */
export async function removerFotosDoAnuncio(
  admin: SupabaseClient | null,
  urls: readonly string[],
  teste = false,
): Promise<{ apagadas: number; erro: string | null }> {
  const todos = [...new Set(urls.map(caminhoDaFotoPublica).filter((c): c is string => !!c))];
  if (!todos.length) return { apagadas: 0, erro: null };
  if (!admin) return { apagadas: 0, erro: "sem cliente de serviço" };
  try {
    // E308: arquivo ainda usado por outro imóvel (ou rascunho) fica no bucket.
    const usados = await caminhosAindaUsados(admin, urls);
    const caminhos = todos.filter((c) => !usados.has(c));
    if (!caminhos.length) return { apagadas: 0, erro: null };
    const { error } = await admin.storage.from(BUCKET).remove(caminhos);
    if (error) throw new Error(error.message);
    await admin
      .from("eliminacoes_registro")
      .insert(caminhos.map((c) => ({ origem: `bucket:${BUCKET}`, ref_id: c, tipo: "property-photos", motivo: "decisao", modo: "apagado", teste })));
    return { apagadas: caminhos.length, erro: null };
  } catch (e) {
    const erro = String((e as Error).message ?? e).slice(0, 500);
    await admin.from("eliminacoes_alertas").insert({ item: "property-photos", erro }).then(
      () => undefined,
      () => undefined,
    );
    return { apagadas: 0, erro };
  }
}
