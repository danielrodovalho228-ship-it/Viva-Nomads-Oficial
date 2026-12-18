import Link from "@/components/ui/link";
import { CalendarDays, ChevronRight } from "lucide-react";
import { GRUPOS_PROXIMOS, type ProximosDoDono } from "@/lib/painel/proximos-30-dias";

/** "15/01" a partir de "2027-01-15" (o dia já vem em Brasília). */
const diaCurto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * E1425, fatia 2 — o bloco "Próximos 30 dias" no Início do dono: Chegadas, Saídas, Visitas e Contratos a terminar sem
 * renovação. Cada linha abre o sítio certo (a estadia, a visita, a avaliação do imóvel, a renovação do contrato). As
 * regras e as fontes estão em lib/painel/proximos-30-dias.ts e lib/data/proximos-30-dias.ts.
 */
export function ProximosTrintaDias({ proximos }: { proximos: ProximosDoDono | null }) {
  if (!proximos) return null;
  const pronto = proximos.estado === "pronto" ? proximos : null;
  const nada = pronto ? GRUPOS_PROXIMOS.every((g) => pronto.grupos[g.id].length === 0) : false;
  return (
    <section className="rounded-lg border border-line bg-white p-4 sm:p-6" data-testid="proximos-30-dias" aria-labelledby="proximos-30-dias-titulo">
      <div className="flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-forest" aria-hidden />
        <h2 id="proximos-30-dias-titulo" className="font-title text-lg font-semibold text-ink">
          Próximos 30 dias
        </h2>
      </div>
      {proximos.estado === "sem_leitura" && (
        <p role="status" className="mt-3 text-sm text-amber-800" data-testid="proximos-sem-leitura">
          Não conseguimos ler sua agenda dos próximos 30 dias agora. Tente de novo em instantes.
        </p>
      )}
      {pronto && nada && (
        <p className="mt-3 text-sm text-muted" data-testid="proximos-vazio">
          Nada marcado nos seus imóveis nos próximos 30 dias.
        </p>
      )}
      {pronto && !nada && (
        <div className="mt-4 space-y-6">
          {GRUPOS_PROXIMOS.map((g) => {
            const linhas = pronto.grupos[g.id];
            return (
              <div key={g.id} data-grupo={g.id} data-total={linhas.length}>
                <h3 className="text-sm font-semibold text-ink">
                  {g.titulo} <span className="font-normal text-muted">({linhas.length})</span>
                </h3>
                {linhas.length === 0 ? (
                  <p className="mt-1 text-sm text-muted">{g.vazio}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {linhas.map((l) => (
                      <li key={l.id}>
                        <Link href={l.href} className="flex min-h-11 items-center gap-3 rounded-lg bg-surface-2 px-3 text-sm text-ink" data-testid="proximos-linha" data-dia={l.dia}>
                          <span className="w-12 shrink-0 font-semibold tabular-nums">{diaCurto(l.dia)}</span>
                          <span className="min-w-0 flex-1 py-2">
                            <span className="font-semibold">{l.rotulo}</span>
                            {l.hora ? ` · ${l.hora}` : ""} · {l.imovel}
                            {l.detalhe && <span className="block text-xs text-muted">{l.detalhe}</span>}
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
