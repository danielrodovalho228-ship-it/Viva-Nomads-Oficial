/*
  Pista 4, acréscimo ao veredito (12/12, decisão do Gerente: manda o padrão dos mockups aprovados). O verde dos botões
  cheios e das bolhas nas Mensagens é o do mockup aprovado. A tela redefine o token só dentro dela; o token geral do site
  (globals.css) não muda aqui.
*/
import type { CSSProperties } from "react";

export const VERDE_DO_MOCKUP = "#0b5136";

/** O estilo do invólucro da tela: tudo o que usa bg-forest/text-forest/border-forest lá dentro herda o verde do mockup. */
export const ESTILO_VERDE_DO_MOCKUP = { "--color-forest": VERDE_DO_MOCKUP } as CSSProperties;
