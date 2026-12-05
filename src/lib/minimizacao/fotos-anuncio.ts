import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { caminhosDaListagem, type ArquivoListado } from "@/lib/fotos-anuncio";
import { registrarFotoRepetida } from "@/lib/fotos/foto-repetida-servidor";
import { BUCKET, caminhoDaFotoPublica, caminhosAindaUsados, removerFotosDoAnuncio } from "./remover-fotos";

/*
  Fotos do anúncio (Prompt 58): a foto sai com o anúncio (ou quando o dono a tira); o hash perceptual fica (antifraude,
  exceção aprovada) em fotos_anuncio_hash, sem chave estrangeira. Cada arquivo apagado vai ao livro de eliminações.
*/
export { caminhoDaFotoPublica, caminhosAindaUsados, removerFotosDoAnuncio };

/** Liga os hashes das fotos (gravados no envio) ao imóvel. */
export async function ligarHashesAoImovel(admin: SupabaseClient | null, propertyId: string, urls: readonly string[]): Promise<void> {
  const caminhos = urls.map(caminhoDaFotoPublica).filter((c): c is string => !!c);
  if (!admin || !caminhos.length) return;
  await admin.from("fotos_anuncio_hash").update({ property_id: propertyId }).in("caminho", caminhos).is("property_id", null).then(
    () => undefined,
    () => undefined,
  );
  // E640 (b): com as fotos ligadas ao imóvel, procura foto igual ou quase igual em anúncio de outra conta real (best-effort).
  await registrarFotoRepetida(admin, propertyId);
}

/** Apaga do bucket as fotos que saíram do anúncio e registra no livro. Best-effort: nunca derruba quem chamou. */
export async function apagarFotosDoAnuncio(admin: SupabaseClient | null, urls: readonly string[], teste = false): Promise<number> {
  return (await removerFotosDoAnuncio(admin, urls, teste)).apagadas;
}

/**
 * E308 (causa raiz, 01/11): os caminhos que existem hoje no bucket na pasta do dono (`<ownerId>/<arquivo>`). null quando
 * não dá para conferir (sem cliente de serviço ou erro) — quem chama não filtra nada nesse caso.
 */
/**
 * `soFotosReais`: com `soFotosReais: true` (a capa do "Continue seu anúncio"), arquivos menores que o mínimo ficam de fora da
 * lista — a capa cai na próxima foto de verdade ou no espaço desenhado, nunca num retângulo de cor única.
 */
export async function arquivosDoDono(admin: SupabaseClient | null, ownerId: string, opcoes: { soFotosReais?: boolean } = {}): Promise<Set<string> | null> {
  if (!admin || !/^[0-9a-f-]{36}$/i.test(ownerId)) return null;
  const nomes = new Set<string>();
  for (let pagina = 0; pagina < 10; pagina++) {
    const { data, error } = await admin.storage.from(BUCKET).list(ownerId, { limit: 1000, offset: pagina * 1000 });
    if (error) return null;
    for (const c of caminhosDaListagem((data ?? []) as ArquivoListado[], ownerId, opcoes.soFotosReais === true)) nomes.add(c);
    if ((data ?? []).length < 1000) break;
  }
  return nomes;
}
