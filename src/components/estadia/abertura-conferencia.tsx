/* eslint-disable @next/next/no-img-element */
import Link from "@/components/ui/link";
import { Users } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { BOTAO_CONTINUAR_VISITA, CAPA_VISITA, CARTAO_ROTEIRO_SOBRE_A_CAPA, CARTAO_ROTEIRO_VISITA, SOMBRA_CARTAO_AVALIADORES } from "@/lib/conta/visual-mockup";
import type { AberturaConferencia as Abertura } from "@/lib/estadia/abertura-conferencia";
import { cn } from "@/lib/utils";

const CARTAO = `rounded-xl bg-white p-4 sm:p-6 ${SOMBRA_CARTAO_AVALIADORES}`;

/**
 * Check-in, tela 2: a abertura da conferência de entrada no padrão F1 (protótipo aprovado, tela 1), com os dados reais.
 * Sem raio do endereço, sem contagem de inventário e sem tempo estimado (sem fonte). A capa é a foto do anúncio, se houver.
 */
export function AberturaConferencia({ abertura: a, capa = null }: { abertura: Abertura; capa?: string | null }) {
  return (
    <>
      <PageTitle
        title={a.titulo}
        subtitle={a.subtitulo}
        action={
          <span className="inline-flex shrink-0 items-center rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink" data-testid="conferencia-abertura-estado">
            {a.estado}
          </span>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start" data-testid="conferencia-abertura">
        <div className="min-w-0">
          {capa && (
            <div className={CAPA_VISITA}>
              <img src={capa} alt="" className="h-full w-full object-cover" />
            </div>
          )}
          <div className={cn(CARTAO_ROTEIRO_VISITA, capa && CARTAO_ROTEIRO_SOBRE_A_CAPA)}>
            <p className="text-sm font-semibold text-ink">Momento</p>
            {/* C3: o momento é só indicador (sem botões); vem do contrato. */}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">{a.momento.rotulo}</span>
            </div>
            {a.momento.texto && (
              <p className="mt-3 text-sm text-muted" data-testid="conferencia-abertura-prazo">
                {a.momento.texto}
              </p>
            )}
          </div>
        </div>
        <div className="grid min-w-0 gap-4">
          <section className={CARTAO}>
            <h2 className="font-title text-lg font-semibold text-ink">Quem faz o quê</h2>
            <ul className="mt-3 divide-y divide-divisor">
              {a.quem.map((q) => (
                <li key={q.rotulo} className="flex items-center gap-3 py-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-100 text-forest">
                    <Users className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {q.nome ?? q.rotulo}
                      {q.voce && (
                        <span className="rounded-full bg-sage-100 px-2 py-1 text-xs font-semibold text-forest" data-testid="conferencia-abertura-voce">
                          Você
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-muted">
                      {q.nome ? `${q.rotulo} · ` : ""}
                      {q.texto}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">{a.regra}</p>
          </section>
          <section className={CARTAO}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm" data-testid="conferencia-abertura-numeros">
              {a.numeros.map((n) => (
                <div key={n.rotulo}>
                  <dt className="text-sm text-apoio">{n.rotulo}</dt>
                  <dd className="mt-1 text-base font-semibold text-ink">{n.valor}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="flex gap-4 rounded-xl border border-line bg-white p-4">
            <IlustracaoViva nome="checklist" className="h-16 w-20 shrink-0" />
            <div className="text-sm text-muted">
              <p className="font-semibold text-ink">{a.antes.titulo}</p>
              <p className="mt-1">{a.antes.texto}</p>
            </div>
          </section>
          <Link href={a.botao.href} className={BOTAO_CONTINUAR_VISITA} data-testid="conferencia-abertura-comecar">
            {a.botao.rotulo}
          </Link>
        </div>
      </div>
    </>
  );
}
