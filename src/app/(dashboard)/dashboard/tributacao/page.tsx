import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { ImpostosClient } from "./impostos-client";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/tributacao"), robots: { index: false, follow: false } };

/**
 * E1471, fatia 2 (ordem do Gerente de 12/12/2026, mockups aprovados pelo Daniel): a cara nova da ferramenta que já
 * existe — a conta PF × PJ de lib/tax.ts —, em tabela e barras, marcada como ESTIMATIVA e com o aviso do contador.
 * A camada IBS/CBS não entra (E1268 estacionado). Antes (E292-bis) o endereço levava para Ferramentas.
 */
export default function TributacaoPage() {
  return <ImpostosClient />;
}
