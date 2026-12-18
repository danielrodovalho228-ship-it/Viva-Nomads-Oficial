/* eslint-disable @next/next/no-img-element */
import Link from "@/components/ui/link";
import { Check, ChevronRight, Lock } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { BOTAO_CONTINUAR_VISITA, SOMBRA_CARTAO_AVALIADORES } from "@/lib/conta/visual-mockup";
import type { CapturaComodo, Roteiro } from "@/lib/estadia/roteiro-conferencia";
import { cn } from "@/lib/utils";

const CARTAO = `rounded-xl bg-white p-4 sm:p-6 ${SOMBRA_CARTAO_AVALIADORES}`;
const LISTA = `min-w-0 overflow-hidden rounded-xl bg-white ${SOMBRA_CARTAO_AVALIADORES}`;

function Feita() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest">
      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
      Feita
    </span>
  );
}

function PorFazer() {
  return <span className="inline-flex shrink-0 items-center rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-muted">Por fazer</span>;
}

/**
 * Check-in, tela 3: o roteiro da conferência, no padrão F1 (protótipo aprovado, tela 2). Cada cômodo com os itens de
 * cada lado e o estado (feita: quem lê já registrou ali). Sem tempo por cômodo e sem vídeo do percurso (sem fonte).
 */
export function RoteiroConferencia({ roteiro: r, subtitulo }: { roteiro: Roteiro; subtitulo: string }) {
  return (
    <>
      <PageTitle title="Roteiro da vistoria" subtitle={subtitulo} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start" data-testid="roteiro">
        <section className={LISTA}>
          <ul className="divide-y divide-divisor">
            {r.comodos.map((c) => (
              <li key={c.nome}>
                <Link href={c.href} className={cn("flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-2 sm:px-6", c.nome === r.proximo && "bg-sage-100/60")} data-testid="roteiro-comodo">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{c.nome}</p>
                    <p className="mt-1 text-sm text-muted">
                      {c.meus === 1 ? "1 item seu" : `${c.meus} itens seus`}
                      {c.outros > 0 && ` · ${c.outros === 1 ? "1 da outra parte" : `${c.outros} da outra parte`}`}
                    </p>
                  </div>
                  {c.feito ? <Feita /> : <PorFazer />}
                  <ChevronRight className="hidden h-5 w-5 text-muted sm:block" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            <p className="text-sm font-semibold text-ink">Progresso</p>
            <p className="mt-1 font-title text-2xl font-semibold text-ink" data-testid="roteiro-progresso">
              {r.progresso.texto}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-divisor">
              <div className="h-full rounded-full bg-forest" style={{ width: `${r.progresso.percentual}%` }} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-sm text-apoio">Itens seus</dt>
                <dd className="font-semibold text-ink">{r.progresso.itens}</dd>
              </div>
              <div>
                <dt className="text-sm text-apoio">Com foto</dt>
                <dd className="font-semibold text-ink">{r.progresso.fotos}</dd>
              </div>
            </dl>
          </section>
          <p className="flex items-start gap-2 rounded-xl bg-white px-4 py-3 text-sm text-muted">
            <Lock className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden />
            {r.salvo}
          </p>
          <Link href={r.botao.href} className={BOTAO_CONTINUAR_VISITA} data-testid="roteiro-continuar">
            {r.botao.rotulo}
          </Link>
        </aside>
      </div>
    </>
  );
}

/** Check-in, tela 3: os itens já registrados num cômodo (dos dois lados), com o estado de cada um. */
export function ItensDoComodo({ captura: c }: { captura: CapturaComodo }) {
  return <ListaItens itens={c.itens} vazio="Nenhum item registrado neste cômodo ainda." testid="comodo-itens" />;
}

/** Check-in, tela 4: o que se registrou neste cômodo na conferência de entrada (para comparar com a saída). */
export function ItensNaEntrada({ captura: c }: { captura: CapturaComodo }) {
  return <ListaItens itens={c.naEntrada} vazio="Nada foi registrado neste cômodo na vistoria de entrada." testid="comodo-na-entrada" />;
}

function ListaItens({ itens, vazio, testid }: { itens: CapturaComodo["itens"]; vazio: string; testid: string }) {
  if (itens.length === 0) return <p className="text-sm text-muted" data-testid={`${testid}-vazio`}>{vazio}</p>;
  return (
    <ul className="divide-y divide-divisor" data-testid={testid}>
      {itens.map((i) => (
        <li key={i.id} className="flex items-start gap-3 py-3">
          {i.fotoUrl && (
            <img src={i.fotoUrl} alt={`Foto: ${i.descricao}`} draggable={false} className="h-14 w-14 shrink-0 select-none rounded-lg object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold text-ink">{i.descricao}</p>
            <p className="mt-1 text-sm text-muted">
              {i.quem}
              {i.estado && ` · ${i.estado}`}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
