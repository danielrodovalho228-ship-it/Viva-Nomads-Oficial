import type { Metadata } from "next";

/**
 * Item 55 (Pista 3, W4/W5): o metadata da 404 do site, numa fonte só para a 404 da raiz e a do (public).
 * robots: null — não herda o "index, follow" da raiz; fica só o "noindex" que o próprio Next põe na 404 (antes saíam
 * os dois, contraditórios). Ficheiro .ts sem JSX: a trava lê o objeto exportado, não o texto.
 */
export const METADATA_DA_404: Metadata = {
  title: "Página não encontrada",
  robots: null,
};
