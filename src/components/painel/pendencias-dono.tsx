import Link from "@/components/ui/link";
import { ChevronRight, ListChecks } from "lucide-react";
import { GRUPOS_PENDENCIAS, type PendenciasDoDono } from "@/lib/painel/pendencias-dono";

/**
 * E1425, fatia 3 — o bloco "Pendências" no Início do dono: Documentos à espera de aprovação, Mensagens por responder e
 * Anúncios pausados. Cada linha abre o sítio certo (o editor do imóvel, a conversa, Meus imóveis). As regras e as
 * fontes estão em lib/painel/pendencias-dono.ts e lib/data/pendencias-dono.ts.
 */
export function PendenciasDono({ pendencias }: { pendencias: PendenciasDoDono | null }) {
  if (!pendencias) return null;
  const pronto = pendencias.estado === "pronto" ? pendencias : null;
  const nada = pronto ? GRUPOS_PENDENCIAS.every((g) => pronto.grupos[g.id]?.length === 0) : false;
  return (
    <section className="rounded-lg border border-line bg-white p-4 sm:p-6" data-testid="pendencias-dono" aria-labelledby="pendencias-dono-titulo">
      <div className="flex items-center gap-2">
        <ListChecks className="h-5 w-5 text-forest" aria-hidden />
        <h2 id="pendencias-dono-titulo" className="font-title text-lg font-semibold text-ink">
          O que está pendente
        </h2>
      </div>
      {pendencias.estado === "sem_leitura" && (
        <p role="status" className="mt-3 text-sm text-amber-800" data-testid="pendencias-sem-leitura">
          Não conseguimos ler suas pendências agora. Tente de novo em instantes.
        </p>
      )}
      {pronto && nada && (
        <p className="mt-3 text-sm text-muted" data-testid="pendencias-vazio">
          Nada pendente nos seus imóveis.
        </p>
      )}
      {pronto && !nada && (
        <div className="mt-4 space-y-6">
          {GRUPOS_PENDENCIAS.map((g) => {
            const linhas = pronto.grupos[g.id];
            return (
              <div key={g.id} data-grupo={g.id} data-total={linhas ? linhas.length : "sem-leitura"}>
                <h3 className="text-sm font-semibold text-ink">
                  {g.titulo} {linhas && <span className="font-normal text-muted">({linhas.length})</span>}
                </h3>
                {!linhas ? (
                  <p role="status" className="mt-1 text-sm text-amber-800" data-testid={`pendencias-${g.id}-sem-leitura`}>
                    Não conseguimos ler suas mensagens agora.
                  </p>
                ) : linhas.length === 0 ? (
                  <p className="mt-1 text-sm text-muted">{g.vazio}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {linhas.map((l) => (
                      <li key={l.id}>
                        <Link href={l.href} className="flex min-h-11 items-center gap-3 rounded-lg bg-surface-2 px-3 text-sm text-ink" data-testid="pendencias-linha">
                          <span className="min-w-0 flex-1 py-2">
                            <span className="font-semibold">{l.rotulo}</span> · {l.imovel}
                            <span className="block text-xs text-muted">{l.detalhe}</span>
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
