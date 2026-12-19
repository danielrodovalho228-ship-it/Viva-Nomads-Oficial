/**
 * §77 — a sinalização JULIA_ATIVA. Desligada em produção, ligada na prévia da Vercel. O valor explícito
 * (NEXT_PUBLIC_JULIA_ATIVA "on"/"off") vence o ambiente. Fora da Vercel (laboratório, local), desligada.
 */
export function juliaLigadaNoAmbiente(env: Record<string, string | undefined>): boolean {
  const valor = env.NEXT_PUBLIC_JULIA_ATIVA;
  if (valor === "on") return true;
  if (valor === "off") return false;
  return env.VERCEL_ENV === "preview";
}

/** A conta de teste vê a Júlia mesmo com a sinalização desligada. A conta real e o visitante, só com ela ligada. */
export function juliaVisivel(ligadaNoAmbiente: boolean, contaDeTeste: boolean | undefined): boolean {
  return ligadaNoAmbiente || contaDeTeste === true;
}
