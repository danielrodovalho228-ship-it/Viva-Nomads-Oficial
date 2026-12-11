import { Search } from "lucide-react";
import { EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";

/**
 * E1393: o vazio das buscas salvas, um só — na página (sem nenhuma busca) e na lista (quando a pessoa apaga a última),
 * com o desenho "busca" da família da Viva (E1374, fornada 6).
 */
export function VazioBuscasSalvas() {
  return (
    <EmptyState
      ilustracao="busca"
      title="Nenhuma busca salva ainda"
      text="Na busca, toque em “Salvar busca” (o coração ao lado da contagem) para guardar os filtros e voltar a eles depois."
      action={
        <ButtonLink href="/buscar" variant="gold">
          <Search className="h-4 w-4" /> Buscar imóveis
        </ButtonLink>
      }
    />
  );
}
