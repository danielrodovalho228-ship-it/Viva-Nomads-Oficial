import { mesmoAnfitriao, normalizarAnfitriao } from "./teste/guarda-anfitriao.mjs";

/**
 * Cercas do seed da base de TESTE da E2E da prévia (ORDEM-DUET-2018). Trava: src/lib/ci/seed-cercas.test.ts.
 */

/** O domínio do site em produção: um endereço com ele nunca é a base de teste. */
export const DOMINIO_DE_PRODUCAO = "vivanomads.com.br";

/**
 * Motivo para recusar o endereço (é o de produção, ou não há como comparar), ou null quando é seguro semear.
 * Compara com PRODUCAO_SUPABASE_HOST pela guarda de anfitrião da casa (o mesmo projeto em qualquer forma). Sem essa
 * variável, recusa: sem o host de produção para comparar, a semente não corre.
 */
export function recusaDaBaseDeProducao(url, env = process.env) {
  if (!normalizarAnfitriao(env.PRODUCAO_SUPABASE_HOST)) return "falta PRODUCAO_SUPABASE_HOST: sem o host de produção para comparar, a semente não corre";
  if (!normalizarAnfitriao(url)) return "endereço da base inválido";
  if (mesmoAnfitriao(url, env.PRODUCAO_SUPABASE_HOST) || String(url).toLowerCase().includes(DOMINIO_DE_PRODUCAO)) return "a URL aponta para a base de produção";
  return null;
}

/**
 * A lista FECHADA das contas de teste cuja cota de fotos (300 em 24h, src/app/api/upload/foto/route.ts) o seed pode
 * zerar: só a de proprietário de teste, a única que sobe fotos na suíte. Regra do coordenador: se a cota voltar a
 * esgotar, cada corrida passa a usar a sua própria conta de teste; o limite nunca sobe.
 */
export const PAPEIS_DA_COTA_DE_FOTOS = Object.freeze(["PROPRIETARIO"]);

/** Zera o contador de envios de foto de UMA conta de teste da lista fechada (o id é o que o seed resolveu para o papel). */
export async function zerarCotaDeFotosDaContaDeTeste(admin, papel, idPorPapel) {
  if (!PAPEIS_DA_COTA_DE_FOTOS.includes(papel)) throw new Error(`cota de fotos: "${papel}" não está na lista fechada das contas de teste`);
  const userId = idPorPapel?.[papel];
  if (!userId) throw new Error(`cota de fotos: sem a conta de teste ${papel}`);
  const { error } = await admin.from("limites_uso").delete().eq("chave", `foto-upload:${userId}`);
  if (error) throw new Error(`cota de fotos: ${error.message}`);
}
