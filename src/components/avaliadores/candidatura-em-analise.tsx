import { Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EST } from "@/lib/vistoria/credenciamento-estilo";
import { CANDIDATURA_EM_ANALISE, PASSOS_CANDIDATURA, estadoDosPassosDaCandidatura } from "@/lib/vistoria/candidatura-em-analise";

/**
 * E1486 peça 4: o avaliador com a candidatura em análise (status "solicitado"), como a secção 3 do mockup
 * mockups-onboarding-passos-seguintes.html: a confirmação, o que acontece a seguir em 4 passos e "Voltar ao início".
 * Sem prazo: a tela não promete tempo (Gerente, 14/12).
 */
export function CandidaturaEmAnalise() {
  const estados = estadoDosPassosDaCandidatura("solicitado");
  return (
    <section className={EST.cartao} data-testid="candidatura-em-analise">
      <h2 className={EST.cartaoTitulo}>{CANDIDATURA_EM_ANALISE.titulo}</h2>
      <p className={EST.cartaoSub}>{CANDIDATURA_EM_ANALISE.texto}</p>
      <ol className="grid">
        {PASSOS_CANDIDATURA.map((p, i) => (
          <li key={p.chave} className={EST.passo} data-testid={`candidatura-passo-${p.chave}`} data-estado={estados[i]}>
            <span
              className={estados[i] === "por_vir" ? EST.medalhaoCandidaturaPorVir : EST.medalhaoCandidatura}
              aria-current={estados[i] === "atual" ? "step" : undefined}
            >
              {estados[i] === "feito" ? <Check className="h-4 w-4" aria-label="feito" /> : i + 1}
            </span>
            <div className="min-w-0">
              <h3 className={EST.passoTitulo}>{p.titulo}</h3>
              <p className={EST.passoApoio}>{p.apoio}</p>
            </div>
          </li>
        ))}
      </ol>
      <ButtonLink href={CANDIDATURA_EM_ANALISE.hrefVoltar} variant="secondary" className="mt-4 w-full lg:w-auto">
        {CANDIDATURA_EM_ANALISE.voltar}
      </ButtonLink>
    </section>
  );
}
