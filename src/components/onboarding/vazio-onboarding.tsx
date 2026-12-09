import { ButtonLink } from "@/components/ui/button";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import type { NomeIlustracao } from "@/lib/ilustracoes/nomes";
import type { VazioOnboarding } from "@/lib/onboarding/vazios";

/**
 * Estado vazio do onboarding (Prompt 43): uma frase do que acontece aqui + o próximo passo. E1370 (decisão do Daniel,
 * 09/12): com `ilustracao`, o desenho da Viva em cima e tudo ao centro (Favoritos primeiro); sem ela, como antes.
 */
export function VazioOnboardingBloco({ vazio, testId, ilustracao }: { vazio: VazioOnboarding; testId?: string; ilustracao?: NomeIlustracao }) {
  return (
    <div className={`rounded-xl border border-line bg-white p-6 ${ilustracao ? "flex flex-col items-center text-center" : ""}`} data-testid={testId ?? "vazio-onboarding"}>
      {ilustracao && <IlustracaoViva nome={ilustracao} className="h-35 w-48" />}
      <p className={`text-sm text-ink ${ilustracao ? "mt-4" : ""}`}>{vazio.frase}</p>
      <ButtonLink href={vazio.acao.href} variant="secondary" size="sm" className="mt-4">
        {vazio.acao.rotulo}
      </ButtonLink>
    </div>
  );
}
