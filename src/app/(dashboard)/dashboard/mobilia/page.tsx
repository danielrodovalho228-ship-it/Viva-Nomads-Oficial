import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { MobiliaClient } from "./mobilia-client";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/mobilia"), robots: { index: false, follow: false } };

/**
 * E1471, fatia 2 (ferramentas do proprietário, mockups aprovados em 12/12/2026): o retorno da mobília — quanto custa
 * mobiliar e em que mês o ganho a mais sobre o contrato tradicional devolve o investimento. A conta é a do simulador
 * (calcularImovel → o payback), com os números que o dono digita; nada vem de médias de outros.
 */
export default function MobiliaPage() {
  return <MobiliaClient />;
}
