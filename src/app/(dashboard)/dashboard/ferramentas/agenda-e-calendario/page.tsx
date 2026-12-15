import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";

/*
  E1472 (1): "Agenda e calendário" tem a página e a URL próprias, dentro de Ferramentas. Mostra a mesma tela de
  /dashboard/agenda (uma fonte só para o conteúdo), mas com o cabeçalho das ferramentas: o Voltar para Todas as
  ferramentas, o nome do cartão como título e o topo estável (lidos da fonte pelo caminho, na casca e no PageTitle).
*/
export { default } from "../../agenda/page";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/agenda-e-calendario"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
