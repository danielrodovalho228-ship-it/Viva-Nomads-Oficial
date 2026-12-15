import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";

/*
  E1472 (1): "Contratos e blocos" tem a página e a URL próprias, dentro de Ferramentas. Mostra a mesma tela de
  /dashboard/contratos (uma fonte só para o conteúdo), mas com o cabeçalho das ferramentas: o Voltar para Todas as
  ferramentas, o nome do cartão como título e o topo estável (lidos da fonte pelo caminho, na casca e no PageTitle).
*/
export { default } from "../../contratos/page";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/contratos-e-blocos"), robots: { index: false, follow: false } };
