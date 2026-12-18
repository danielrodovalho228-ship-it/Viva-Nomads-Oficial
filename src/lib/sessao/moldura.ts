import type { Papel } from "@/lib/papel/papel-ativo";

/**
 * Desempenho, parte 2 — a moldura do painel numa leitura só.
 *
 * A casca de cada tela do painel precisa de dados do servidor: a parceria aprovada, a URL da minha foto e a lista de
 * favoritos da conta. Eram ações separadas, e o Next manda as ações de cada cliente uma atrás da outra: medido em 18/12,
 * 4 a 6 idas em fila por tela, de 110 a 180 ms cada. `lerMoldura` (papel-actions) lê as três num pedido só, com as
 * mesmas regras das ações de sempre.
 *
 * Os papéis da conta NÃO entram (remordida da Pista 3, #4865): custam cerca de 11 consultas (fatosDaConta + profiles), e
 * a foto da moldura é pedida também pelo cabeçalho público, em todas as páginas públicas com a conta entrada. Os papéis
 * têm a sua leitura partilhada (leituras-da-casca: `papeis:`), só para quem os pede.
 *
 * Parte que falhou no servidor não vem (a chave falta): quem a pedir lê pela ação própria dela, e a falha não fica
 * guardada. Os valores vazios (sem sessão: false, null, sem foto) vêm e valem como resposta.
 */
export type EstadoDosPapeis = { papeis: Papel[]; gravado: Papel | null } | null;

export type Moldura = {
  parceiro?: boolean;
  avatar?: { url: string | null };
  favoritos?: { ok: boolean; ids: string[] };
};

/** Junta o que chegou das três leituras; o que falhou fica de fora. */
export function montarMoldura(
  parceiro: PromiseSettledResult<boolean>,
  avatar: PromiseSettledResult<{ url: string | null }>,
  favoritos: PromiseSettledResult<{ ok: boolean; ids: string[] }>,
): Moldura {
  const m: Moldura = {};
  if (parceiro.status === "fulfilled") m.parceiro = parceiro.value;
  if (avatar.status === "fulfilled") m.avatar = avatar.value;
  if (favoritos.status === "fulfilled") m.favoritos = favoritos.value;
  return m;
}

/**
 * Q4 (remordida da Pista 3, #4865): grava os papéis lidos só se quem pediu ainda está vivo. Uma leitura que chega depois
 * de a tela desmontar, ou de a conta mudar (o efeito da conta anterior já foi limpo), não grava os papéis da conta errada.
 */
export function aplicadorDePapeis(vivo: () => boolean, gravar: (papeis: Papel[]) => void): (e: EstadoDosPapeis) => void {
  return (e) => {
    if (vivo() && e) gravar(e.papeis);
  };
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
