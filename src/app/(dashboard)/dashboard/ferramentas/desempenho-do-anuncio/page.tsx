import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTitle, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { listMyProperties } from "@/lib/data/properties";
import { painelDesempenho } from "@/lib/data/desempenho-anuncio";
import { casasParaComparar, SEM_CASAS } from "@/lib/ferramentas/comparar";

export const metadata: Metadata = { title: "Desempenho do anúncio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const fmt = (v: number | null, unidade: "" | "%") => (v == null ? "—" : `${v.toLocaleString("pt-BR")}${unidade}`);

/**
 * E1472 (1): o Desempenho do anúncio deixa de cair em Meus imóveis — a página dele mostra cada anúncio deste dono com
 * os números dos últimos 30 dias (o mesmo painel do Prompt 54) e leva ao detalhe com as fórmulas.
 */
export default async function DesempenhoFerramentaPage() {
  const casas = casasParaComparar(await listMyProperties({ exigir: true }));
  const paineis = await Promise.all(casas.map((c) => painelDesempenho(c.id).catch(() => null)));
  return (
    <div data-testid="ferramenta-desempenho">
      <PageTitle title="Desempenho do anúncio" />
      {casas.length === 0 ? (
        <EmptyState
          ilustracao="anunciar"
          title={SEM_CASAS.titulo}
          text={SEM_CASAS.texto}
          action={
            <ButtonLink href="/dashboard/imoveis/novo" variant="primary">
              {SEM_CASAS.acao}
            </ButtonLink>
          }
        />
      ) : (
        <ul className="space-y-3" data-testid="desempenho-casas">
          {casas.map((c, i) => {
            const p = paineis[i];
            return (
              <li key={c.id} className="rounded-xl border border-sage-200 bg-white p-4" data-testid="desempenho-casa">
                <Link href={`/dashboard/imoveis/${c.id}/desempenho`} className="flex min-h-11 items-center gap-3">
                  <span className="min-w-0 flex-1 font-title text-base font-semibold text-ink">{c.title}</span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
                </Link>
                {p ? (
                  <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {p.metricas.slice(0, 3).map((m) => (
                      <div key={m.chave}>
                        <dt className="text-xs text-muted">{m.rotulo}</dt>
                        <dd className="font-title text-lg font-semibold tabular-nums text-ink">{fmt(m.valor, m.unidade)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-2 text-sm text-muted" data-testid="desempenho-casa-indisponivel">
                    Não conseguimos ler os números deste anúncio agora.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
