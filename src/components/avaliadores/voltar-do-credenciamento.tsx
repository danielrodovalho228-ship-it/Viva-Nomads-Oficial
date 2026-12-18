"use client";

import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { DESTINO_VOLTAR_PAINEL, ROTULO_VOLTAR_PAINEL } from "@/lib/navegacao/voltar-painel";
import { veioDeDentroDoSite } from "@/lib/navegacao/voltar";

/**
 * E1372 D6: o "← Voltar" do credenciamento, dentro do conteúdo, como no mockup aprovado. A casca não mostra o dela
 * nesta rota (TELAS_COM_VOLTAR_PROPRIO). Volta como o da casca (E720): para onde a pessoa estava; aberta direto, para o
 * início do painel. O visual vem de quem chama (o do mockup no pedido; o da casca no painel do credenciado).
 */
export function VoltarDoCredenciamento({ className }: { className: string }) {
  const router = useRouter();
  return (
    <Link
      href={DESTINO_VOLTAR_PAINEL}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        if (veioDeDentroDoSite(document.referrer, window.location.origin, window.history.length)) {
          e.preventDefault();
          router.back();
        }
      }}
      className={className}
      data-testid="voltar-credenciamento"
    >
      <span aria-hidden>←</span> {ROTULO_VOLTAR_PAINEL}
    </Link>
  );
}
