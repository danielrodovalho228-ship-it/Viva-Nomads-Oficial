import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { PageTitle, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { listMyProperties } from "@/lib/data/properties";
import { casasParaComparar, SEM_CASAS } from "@/lib/ferramentas/comparar";
import { ImportarDaCasa } from "./importar-da-casa";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/importar-calendario"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1472 (1): importar o calendário do Airbnb/Booking tem a página dele (antes o atalho caía em Meus imóveis): escolhe a
 * casa e usa o mesmo importador do calendário de cada imóvel (components/property/importar-calendario).
 */
export default async function ImportarCalendarioPage() {
  const casas = casasParaComparar(await listMyProperties({ exigir: true }));
  return (
    <div data-testid="ferramenta-importar-calendario">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/importar-calendario")} />
      {casas.length === 0 ? (
        <EmptyState
          ilustracao="agenda"
          title={SEM_CASAS.titulo}
          text={SEM_CASAS.texto}
          action={
            <ButtonLink href="/dashboard/imoveis/novo" variant="primary">
              {SEM_CASAS.acao}
            </ButtonLink>
          }
        />
      ) : (
        <ImportarDaCasa casas={casas.map((c) => ({ id: c.id, titulo: c.title }))} />
      )}
    </div>
  );
}
