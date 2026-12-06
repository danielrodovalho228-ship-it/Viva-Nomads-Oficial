/*
  O imóvel publicado do seed de TESTE (scripts/seed-test-data.mjs), à prova dos portões de publicação.

  Defeito herdado do E1301 (ORDEM-DUET-2002): desde que a E2E da prévia semeia na base de teste, o upsert mandava
  `status: "active"` sem fotos e o gatilho das 8 fotos (0009/0120, trg_properties_z_min_photos) recusava
  ("Anúncio precisa de pelo menos 8 fotos para ser publicado.").

  A ordem agora é a da tela: os dados do imóvel (sem o estado), as 8 fotos (arquivo no bucket + linha em property_photos;
  photo_count NÃO se escreve: o gatilho protege-o e recalcula-o a partir das fotos), o documento aprovado, o padrão mínimo
  de conforto e, por último, o estado — e só se o imóvel ainda não estiver publicado. Idempotente.
  Trava: src/lib/ci/seed-imovel-publicado.test.ts.
*/

export const FOTOS_MINIMAS = 8;
const BUCKET = "property-photos";

/** PNG 1×1 válido (o mesmo arquivo nas 8 fotos: o seed só precisa de imagens que abram). */
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** As chaves e a versão do padrão mínimo de conforto, lidas da lista única (src/config/conforto-minimo.ts). */
/** @param {string} fonte */
export function confortoDaFonte(fonte) {
  const versao = Number(fonte.match(/export const VERSAO_CONFORTO = (\d+);/)?.[1]);
  const lista = fonte.slice(fonte.indexOf("export const ITENS_CONFORTO"));
  const chaves = [...lista.matchAll(/\{\s*chave:\s*"([a-z_]+)"/g)].map((m) => m[1]);
  if (!versao || !chaves.length) throw new Error("conforto: não deu para ler a lista de src/config/conforto-minimo.ts");
  return { chaves, versao };
}

/** @param {any} promessa @param {string} oQue */
async function ok(promessa, oQue) {
  const { data, error } = await promessa;
  if (error) throw new Error(`${oQue}: ${error.message ?? error}`);
  return data;
}

/**
 * Garante o imóvel `id` do dono `ownerId` publicado, com `dados` (sem status e sem photo_count).
 * `conforto` (opcional): { chaves, versao }; sem ele, lê-se da fonte.
 * @param {any} admin cliente de serviço do Supabase
 * @param {{ id: string; ownerId: string; urlBase: string; dados: Record<string, unknown>; conforto?: { chaves: string[]; versao: number } }} args
 */
export async function garantirImovelPublicado(admin, { id, ownerId, urlBase, dados, conforto }) {
  const existente = await ok(admin.from("properties").select("id, status").eq("id", id).maybeSingle(), "ler o imóvel");

  // 1) Os dados. Nunca o estado aqui: um imóvel novo nasce rascunho, um existente fica como está.
  if (existente) await ok(admin.from("properties").update({ ...dados }).eq("id", id), "atualizar o imóvel");
  else await ok(admin.from("properties").insert({ ...dados, id, owner_id: ownerId, status: "draft" }), "criar o imóvel");

  // 2) As 8 fotos, antes do estado (o gatilho das 8 fotos corre na mudança de estado).
  const fotos = (await ok(admin.from("property_photos").select("id").eq("property_id", id), "ler as fotos")) ?? [];
  if (fotos.length < FOTOS_MINIMAS) {
    const caminhos = Array.from({ length: FOTOS_MINIMAS }, (_, i) => `${ownerId}/${id}-${i}.png`);
    for (const c of caminhos) await ok(admin.storage.from(BUCKET).upload(c, PNG_1X1, { contentType: "image/png", upsert: true }), `enviar ${c}`);
    if (fotos.length) await ok(admin.from("property_photos").delete().eq("property_id", id), "limpar as fotos");
    await ok(
      admin.from("property_photos").insert(caminhos.map((c, i) => ({ property_id: id, url: `${urlBase}/storage/v1/object/public/${BUCKET}/${c}`, sort_order: i }))),
      "gravar as fotos",
    );
  }

  // 3) O documento do imóvel aprovado (publicar exige).
  const docs = (await ok(admin.from("qualification_checklists").select("id").eq("property_id", id).eq("document_status", "approved").limit(1), "ler o documento")) ?? [];
  if (!docs.length) {
    await ok(
      admin.from("qualification_checklists").insert({ property_id: id, owner_id: ownerId, document_status: "approved", document_reviewed_at: new Date().toISOString() }),
      "aprovar o documento",
    );
  }

  // 4) O padrão mínimo de conforto confirmado pelo dono (publicar exige).
  const c = conforto ?? confortoDaFonte((await import("node:fs")).readFileSync(new URL("../src/config/conforto-minimo.ts", import.meta.url), "utf8"));
  const agora = new Date().toISOString();
  await ok(
    admin
      .from("conforto_declaracoes")
      .upsert(c.chaves.map((chave) => ({ property_id: id, chave, confirmado: true, confirmado_por: ownerId, confirmado_em: agora, versao_lista: c.versao })), { onConflict: "property_id,chave" }),
    "confirmar o conforto",
  );

  // 5) Por último, o estado — só se ainda não estiver publicado.
  if (existente?.status !== "active") await ok(admin.from("properties").update({ status: "active" }).eq("id", id), "publicar o imóvel");
}
