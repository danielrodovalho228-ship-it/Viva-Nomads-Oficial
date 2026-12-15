import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";

/*
  E1472 (1): "Respostas rápidas" tem a página e a URL próprias, dentro de Ferramentas. Mostra a mesma tela de
  /dashboard/respostas-rapidas (uma fonte só para o conteúdo), mas com o cabeçalho das ferramentas: o Voltar para Todas as
  ferramentas, o nome do cartão como título e o topo estável (lidos da fonte pelo caminho, na casca e no PageTitle).
*/
export { default } from "../../respostas-rapidas/page";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/respostas-rapidas"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
