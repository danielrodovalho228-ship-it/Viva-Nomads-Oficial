import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";

/*
  E1472 (1): "Garantia locatícia" tem a página e a URL próprias, dentro de Ferramentas. Mostra a mesma tela de
  /dashboard/garantias (uma fonte só para o conteúdo), mas com o cabeçalho das ferramentas: o Voltar para Todas as
  ferramentas, o nome do cartão como título e o topo estável (lidos da fonte pelo caminho, na casca e no PageTitle).
*/
export { default } from "../../garantias/page";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/garantia-locaticia"), robots: { index: false, follow: false } };
