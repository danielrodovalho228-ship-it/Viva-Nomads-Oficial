/*
  E1390: filtro "Acessibilidade" da /buscar — PURO. Lê a estrutura que o PROPRIETÁRIO informou no cadastro (E225-A,
  tabela imovel_estrutura): os mesmos itens e os mesmos nomes da seção do anúncio. Não é selo (o selo exige prova,
  E225-B); a folha diz isso na linha "Informado pelo proprietário. Confirme na visita.".
  Regra da casa: imóvel sem a informação não passa; com vários itens ligados, precisa ter todos.
*/
import { CHECKLIST_ACESSIVEL, CHECKLIST_MOBILIDADE_REDUZIDA, ITENS_ESTRUTURA, type ItemChecklist } from "../selos-estrutura.ts";

export const OPCOES_ACESSIBILIDADE: { chave: ItemChecklist; rotulo: string; dica: string }[] = [...CHECKLIST_ACESSIVEL, ...CHECKLIST_MOBILIDADE_REDUZIDA].map((chave) => ({
  chave,
  rotulo: ITENS_ESTRUTURA[chave].rotulo,
  dica: ITENS_ESTRUTURA[chave].criterio,
}));

const VALIDAS = new Set<string>(OPCOES_ACESSIBILIDADE.map((o) => o.chave));

/** `?acess=a,b` → só as chaves conhecidas, sem repetir, na ordem da folha. */
export function acessibilidadeDaUrl(v: string | null | undefined): ItemChecklist[] {
  const pedidas = new Set((v ?? "").split(",").map((s) => s.trim()));
  return OPCOES_ACESSIBILIDADE.map((o) => o.chave).filter((c) => pedidas.has(c) && VALIDAS.has(c));
}

/** O imóvel tem todos os itens pedidos? Lista vazia não filtra. */
export function passaAcessibilidade(p: { acessibilidade?: readonly string[] }, pedidos: readonly string[] | undefined): boolean {
  if (!pedidos?.length) return true;
  const tem = new Set(p.acessibilidade ?? []);
  return pedidos.every((c) => tem.has(c));
}

export const ROTULO_ACESSIBILIDADE: Record<ItemChecklist, string> = Object.fromEntries(OPCOES_ACESSIBILIDADE.map((o) => [o.chave, o.rotulo])) as Record<ItemChecklist, string>;
