import type { Papel } from "@/lib/papel/papel-ativo";

/**
 * Desempenho, parte 2 — a moldura do painel numa leitura só.
 *
 * A casca de cada tela do painel precisa de quatro dados do servidor: a parceria aprovada, os papéis da conta, a URL da
 * minha foto e a lista de favoritos da conta. Eram quatro ações de servidor, e o Next manda as ações de cada cliente uma
 * atrás da outra: medido em 18/12, 4 a 6 idas em fila por tela, de 110 a 180 ms cada. `lerMoldura` (papel-actions) lê as
 * quatro num pedido só, com as mesmas regras das ações de sempre.
 *
 * Parte que falhou no servidor não vem (a chave falta): quem a pedir lê pela ação própria dela, e a falha não fica
 * guardada. Os valores vazios (sem sessão: false, null, sem foto) vêm e valem como resposta.
 */
export type EstadoDosPapeis = { papeis: Papel[]; gravado: Papel | null } | null;

export type Moldura = {
  parceiro?: boolean;
  papeis?: EstadoDosPapeis;
  avatar?: { url: string | null };
  favoritos?: { ok: boolean; ids: string[] };
};

/** Junta o que chegou das quatro leituras; o que falhou fica de fora. */
export function montarMoldura(
  parceiro: PromiseSettledResult<boolean>,
  papeis: PromiseSettledResult<EstadoDosPapeis>,
  avatar: PromiseSettledResult<{ url: string | null }>,
  favoritos: PromiseSettledResult<{ ok: boolean; ids: string[] }>,
): Moldura {
  const m: Moldura = {};
  if (parceiro.status === "fulfilled") m.parceiro = parceiro.value;
  if (papeis.status === "fulfilled") m.papeis = papeis.value;
  if (avatar.status === "fulfilled") m.avatar = avatar.value;
  if (favoritos.status === "fulfilled") m.favoritos = favoritos.value;
  return m;
}

/**
 * Uma parte da moldura. Veio: serve sem nova ida ao servidor. Falhou no servidor: lê pela ação própria (`sozinha`).
 * A moldura inteira falhou (rede): o erro segue para quem pediu, sem quatro idas de reserva.
 */
export async function parteDaMoldura<K extends keyof Moldura>(
  moldura: Promise<Moldura>,
  parte: K,
  sozinha: () => Promise<NonNullable<Moldura[K]> | Extract<Moldura[K], null>>,
): Promise<Exclude<Moldura[K], undefined>> {
  const m = await moldura;
  if (parte in m) return m[parte] as Exclude<Moldura[K], undefined>;
  return (await sozinha()) as Exclude<Moldura[K], undefined>;
}
