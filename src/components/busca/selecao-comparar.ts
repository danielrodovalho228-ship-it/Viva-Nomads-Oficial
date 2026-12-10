"use client";

import { useSyncExternalStore } from "react";
import { alternarSelecao, idsDeComparar } from "@/lib/busca/comparar";

/**
 * E1389: a seleção do comparativo, UMA só no aparelho — a caixa "Comparar" de cada cartão, a faixa "Comparar (N)" acima
 * da lista e a entrada "Adicionar à comparação" da página do anúncio leem e gravam aqui. Até 3 (alternarSelecao, E529).
 */
export const CHAVE_SELECAO_COMPARAR = "vivanomads-comparar";

const EVENTO = "vivanomads-comparar";

/** O aviso do 4.º marcado ("até 3 imóveis") — da sessão da página, não fica guardado. */
let avisoAtual: string | null = null;

export function lerBrutoComparar(): string {
  try {
    return window.localStorage.getItem(CHAVE_SELECAO_COMPARAR) ?? "";
  } catch {
    return "";
  }
}

export function lerSelecaoComparar(): string[] {
  return idsDeComparar(lerBrutoComparar());
}

export function lerAvisoComparar(): string | null {
  return avisoAtual;
}

export function assinarComparar(aviso: () => void) {
  window.addEventListener("storage", aviso);
  window.addEventListener(EVENTO, aviso);
  return () => {
    window.removeEventListener("storage", aviso);
    window.removeEventListener(EVENTO, aviso);
  };
}

export function gravarSelecaoComparar(ids: string[], aviso: string | null = null) {
  try {
    window.localStorage.setItem(CHAVE_SELECAO_COMPARAR, ids.join(","));
  } catch {
    /* sem armazenamento: não guarda */
  }
  avisoAtual = aviso;
  window.dispatchEvent(new Event(EVENTO));
}

/** Marca/desmarca um anúncio; no 4.º não muda e deixa o aviso. */
export function alternarComparar(id: string) {
  const r = alternarSelecao(lerSelecaoComparar(), id);
  gravarSelecaoComparar(r.ids, r.aviso);
}

/** "Limpar": desmarca tudo. */
export function limparComparar() {
  gravarSelecaoComparar([], null);
}

/** No servidor e na hidratação, nada marcado; depois, a seleção do aparelho. */
export function useSelecaoComparar() {
  const ids = idsDeComparar(useSyncExternalStore(assinarComparar, lerBrutoComparar, () => ""));
  const aviso = useSyncExternalStore(assinarComparar, lerAvisoComparar, () => null);
  return { ids, aviso, alternar: alternarComparar, limpar: limparComparar };
}
