"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

/**
 * E1489 — a fonte única de "esta página tem busca própria". Cada componente com um campo de busca rende
 * `<BuscaPropria />` (ou chama useDeclararBuscaPropria); a faixa do topo lê useHaBuscaPropria e esconde a sua caixa
 * de busca (e o ícone) enquanto houver alguma declaração montada. Nada aqui olha para o endereço.
 * O inventário escrito está em busca-propria-lista.ts.
 */
let montadas = 0;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

function subscrever(f: () => void) {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

/** Quem tem um campo de busca próprio declara-o enquanto está montado. */
export function useDeclararBuscaPropria(): void {
  useLayoutEffect(() => {
    montadas += 1;
    avisar();
    return () => {
      montadas -= 1;
      avisar();
    };
  }, []);
}

/** A faixa: há na página um campo de busca próprio? */
export function useHaBuscaPropria(): boolean {
  return useSyncExternalStore(
    subscrever,
    () => montadas > 0,
    () => false,
  );
}

/** A declaração em forma de componente (serve também dentro de componentes de servidor). */
export function BuscaPropria(): null {
  useDeclararBuscaPropria();
  return null;
}
