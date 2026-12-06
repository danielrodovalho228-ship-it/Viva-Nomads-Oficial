/**
 * Anúncios de teste do QA levam a marca "[TESTE ...]" (ou [TEST]/[QA]) no começo do
 * título. Visitante nunca os vê nas listagens públicas (home, busca, cidades, 404,
 * sitemap). O dono e o QA ainda abrem o anúncio pelo link/painel.
 */
const MARCA_TESTE = /^\s*\[\s*(teste|test|qa)\b[^\]]*\]/i;

export function ehAnuncioDeTeste(titulo: string | null | undefined): boolean {
  return typeof titulo === "string" && MARCA_TESTE.test(titulo);
}

export function semAnunciosDeTeste<T extends { title?: string | null }>(lista: T[]): T[] {
  return lista.filter((p) => !ehAnuncioDeTeste(p.title));
}

/**
 * E131 (vitrine): anúncio de CONTA DE TESTE (profiles.is_teste) também é anúncio de teste, mesmo sem a marca no título
 * — a mesma regra do ranking (ranking/sinais: dono_is_teste || título). Antes, o "RETESTE" de uma conta de teste, sem
 * a marca, contava como imóvel real: a regra do Prompt 30 (com imóvel real na busca, os exemplos saem) tirava os ~15
 * exemplos e a /buscar mostrava "1 imóvel". `donosTeste` = ids das contas de teste entre os donos da lista.
 */
export function semAnunciosDeContaTeste<T extends { ownerId?: string | null }>(lista: T[], donosTeste: ReadonlySet<string> | null): T[] {
  if (donosTeste !== null && donosTeste.size === 0) return lista;
  return lista.filter((p) => !donoEhDeTeste(p.ownerId, donosTeste));
}

/**
 * Regressão de 05/12/2026: `donosTeste === null` = a leitura das contas de teste FALHOU. Sem saber quem é conta de
 * teste, todo anúncio com dono conta como de teste (falha fechada): nenhum anúncio de teste chega ao visitante e os
 * exemplos voltam. Antes, a falha virava "nenhuma conta de teste" e os anúncios de teste entravam como reais.
 */
export function donoEhDeTeste(ownerId: string | null | undefined, donosTeste: ReadonlySet<string> | null): boolean {
  if (!ownerId) return false;
  return donosTeste === null ? true : donosTeste.has(ownerId);
}

/*
  E93 — o anúncio de teste aberto pelo link: segue fora de todas as listagens e com noindex; quem NÃO é o dono nem
  admin vê a faixa e o "Solicitar" desativado com o mesmo texto; o dono e o admin veem a página normal, com uma faixa
  discreta. Liberação do QA: a conta de teste (profiles.is_teste) também entra como "equipe" — pode "Solicitar" no
  anúncio de teste para o roteiro de ponta a ponta. A conta real segue como "visitante".
*/
/** E786: a faixa é UMA só, com este texto, igual para a equipe e para o visitante, em todo anúncio de teste. */
export const FAIXA_TESTE = "Anúncio de teste da equipe Viva — não é um imóvel disponível";
/** O mesmo texto no "Solicitar" desativado do visitante (E93). */
export const FAIXA_TESTE_VISITANTE = FAIXA_TESTE;

export type ModoAnuncioTeste = "visitante" | "equipe" | null;

/**
 * null = anúncio de verdade; "equipe" = o dono, o admin ou uma conta de teste; "visitante" = qualquer outra pessoa (com ou sem login).
 * E786: anúncio de teste = marca no título OU dono conta de teste (`donoTeste`, a mesma regra do E131 na vitrine e no
 * ranking) — o "TESTE QA - Casa…" (VN-4A693A), sem colchetes, de conta de teste, ficava sem faixa.
 */
export function modoAnuncioTeste(titulo: string | null | undefined, quem: { dono: boolean; admin: boolean; teste?: boolean }, donoTeste = false): ModoAnuncioTeste {
  if (!ehAnuncioDeTeste(titulo) && !donoTeste) return null;
  return quem.dono || quem.admin || quem.teste === true ? "equipe" : "visitante";
}
