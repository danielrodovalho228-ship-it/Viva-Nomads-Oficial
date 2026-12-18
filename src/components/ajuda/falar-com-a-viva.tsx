import Link from "@/components/ui/link";
import { cn } from "@/lib/utils";

/**
 * "Falar com a Viva" (Prompt 43, adendo de onboarding, item 5): texto terciário, sempre no mesmo lugar — no fim da
 * tela de decisão (proposta, pedido, contrato, pagamento registrado, verificação, saída).
 * E1385 (ORDEM-DUET-2258): só "Falar com a Viva" — o "24 h" de atendimento ao lado lia-se como promessa.
 */
export function FalarComAViva({ className }: { className?: string }) {
  return (
    <p className={cn("mt-8 text-sm text-muted", className)} data-testid="falar-com-a-viva">
      <Link href="/ajuda/fale-com-a-viva" className="area-de-toque-44 font-semibold text-ink underline underline-offset-4 hover:text-forest">
        Falar com a Viva
      </Link>
    </p>
  );
}
