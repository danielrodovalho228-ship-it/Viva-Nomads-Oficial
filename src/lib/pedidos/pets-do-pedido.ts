/*
  Minha conta F4b (E1464) — o seletor do pet da conta no pedido de moradia. PURO.
  Com "Vou com pet", a pessoa escolhe os pets da ficha da conta que vão com ela (até 3, os da própria conta). O porte do
  pedido passa a vir da ficha (o maior dos escolhidos): o dono do imóvel e a compatibilidade leem um porte que existe.
  Sem escolha, nada muda: o porte escolhido à mão continua a valer (há quem vá com pet sem a ficha na conta).
  O servidor confere os ids contra os pets da conta da sessão (RLS da 0121) antes de gravar.
  Roda: node --test --experimental-strip-types src/lib/pedidos/pets-do-pedido.test.ts
*/
import { MAX_PETS, type PortePet } from "../anuncio/pets-regras.ts";
import type { PortePetPedido } from "./campos.ts";

export const MAX_PETS_PEDIDO = MAX_PETS;
export const TEXTO_SELETOR_PETS = "Escolha os pets da sua conta que vão com você. O porte vem da ficha.";
export const TEXTO_SEM_FICHA = "Tem a ficha do pet na conta? Cadastre-a no seu perfil para escolher aqui.";

const ORDEM: PortePet[] = ["P", "M", "G"];
const DO_PEDIDO: Record<PortePet, PortePetPedido> = { P: "pequeno", M: "medio", G: "grande" };

/** O maior porte entre os pets escolhidos, no vocabulário do pedido; nenhum pet = null. */
export function porteDoPedidoPelosPets(portes: readonly PortePet[]): PortePetPedido | null {
  let maior = -1;
  for (const p of portes) maior = Math.max(maior, ORDEM.indexOf(p));
  return maior < 0 ? null : DO_PEDIDO[ORDEM[maior]];
}

export function validarPetsDoPedido(
  ids: unknown,
  ctx: { pets: boolean; meus: readonly { id: string; porte: PortePet }[] },
): { ok: true; petsIds: string[]; portePet: PortePetPedido | undefined } | { ok: false; error: string } {
  if (!ctx.pets || ids == null || (Array.isArray(ids) && ids.length === 0)) return { ok: true, petsIds: [], portePet: undefined };
  const alheio = { ok: false as const, error: "Escolha só pets da sua conta." };
  if (!Array.isArray(ids)) return alheio;
  if (ids.length > MAX_PETS_PEDIDO) return { ok: false, error: `Até ${MAX_PETS_PEDIDO} pets por pedido.` };
  if (new Set(ids).size !== ids.length) return { ok: false, error: "Escolha cada pet uma vez." };
  const portes: PortePet[] = [];
  for (const id of ids) {
    // Só um id que está entre os pets da conta conta (os da conta são uuid: qualquer outro texto fica de fora).
    const meu = typeof id === "string" ? ctx.meus.find((m) => m.id === id) : undefined;
    if (!meu) return alheio;
    portes.push(meu.porte);
  }
  return { ok: true, petsIds: ids as string[], portePet: porteDoPedidoPelosPets(portes) ?? undefined };
}

/*
  Minha conta F4c — o dono vê, dentro do pedido, a ficha dos pets escolhidos (só pedido do mural dele; a leitura fica em
  src/lib/data/pets-pedido.ts). A ordem é a da escolha; um pet que saiu da conta depois de publicado é ignorado.
*/
export const TEXTO_FICHA_PEDIDO_INDISPONIVEL = "A ficha do pet não está disponível para este pedido.";

export function petsDoPedidoNaOrdem<T extends { id: string }>(petsIds: readonly string[], linhas: readonly T[]): T[] {
  return petsIds.map((id) => linhas.find((l) => l.id === id)).filter((l): l is T => !!l);
}

/** O botão do cartão do pedido: "Ver a ficha do pet" / "Ver a ficha dos 2 pets"; sem ficha, nenhum. */
export function rotuloFichaPetsPedido(n: number): string | null {
  if (!(n > 0)) return null;
  return n === 1 ? "Ver a ficha do pet" : `Ver a ficha dos ${n} pets`;
}
