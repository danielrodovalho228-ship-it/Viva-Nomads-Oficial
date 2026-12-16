import { Navigation } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { botoesDeNavegacao, ROTULO_IR_CONFERENCIA, TITULO_AO_CHEGAR, type BlocoAoChegar } from "@/lib/estadia/chegada";

/**
 * Check-in, tela 1: Waze e Google Maps do endereço exato (no Local da estadia). Noutra aba; sem endereço, nada.
 * O Google Maps guarda o testid do antigo "Abrir no mapa" (o mesmo link).
 */
export function BotoesNavegacao({ mapa }: { mapa: string }) {
  const botoes = botoesDeNavegacao(mapa);
  if (botoes.length === 0) return null;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2" data-testid="estadia-navegacao">
      {botoes.map((b) => (
        <a key={b.rotulo} href={b.href} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })} data-testid={b.testid}>
          <Navigation className="h-4 w-4" aria-hidden />
          {b.rotulo}
        </a>
      ))}
    </div>
  );
}

/** Check-in, tela 1: o bloco "Ao chegar", com o prazo da conferência de entrada e a entrada para ela. */
export function AoChegar({ bloco }: { bloco: BlocoAoChegar }) {
  return (
    <Panel title={TITULO_AO_CHEGAR} data-testid="estadia-ao-chegar">
      <p className="text-sm text-ink">{bloco.texto}</p>
      <div className="mt-3">
        {/* O primário da tela continua a ser a Mensagem (Prompt 41): aqui, secundário. */}
        <ButtonLink href={bloco.href} variant="secondary" size="md" data-testid="estadia-ir-conferencia">
          {ROTULO_IR_CONFERENCIA}
        </ButtonLink>
      </div>
    </Panel>
  );
}
