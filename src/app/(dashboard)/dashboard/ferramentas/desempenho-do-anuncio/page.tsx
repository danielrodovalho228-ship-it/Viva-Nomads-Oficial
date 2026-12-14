import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTitle, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { listMyProperties } from "@/lib/data/properties";
import { painelDesempenho } from "@/lib/data/desempenho-anuncio";
import { pedidosDeVisitaPorCasa } from "@/lib/data/pedidos-de-visita";
import { casasParaComparar, SEM_CASAS } from "@/lib/ferramentas/comparar";
import {
  blocoDesempenho,
  CTA_DESEMPENHO,
  dicaDoDesempenho,
  CTX_DESEMPENHO,
  HREF_MEUS_IMOVEIS,
} from "@/lib/ferramentas/desempenho-tela";

export const metadata: Metadata = {
  title: nomeDaFerramenta("/dashboard/ferramentas/desempenho-do-anuncio"),
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * E1472 (1) e E1473 (tela 13 do mockup): a página do Desempenho do anúncio. Um bloco por casa deste dono com Visitas ·
 * Interessados · Nota de qualidade · Pedidos recebidos dos últimos 30 dias (o painel do Prompt 54 e os pedidos de
 * visita), o título da casa leva ao detalhe com as fórmulas, e "Ver em Meus imóveis" fecha a tela em largura total.
 * O que não se leu diz "—" (blocoDesempenho), nunca 0.
 */
/** As cores do mockup: Boa a verde, Média a âmbar; Baixa a vermelho. */
const COR_TOM_NOTA = { boa: "text-forest", media: "text-amber-700", baixa: "text-red-700" } as const;

export default async function DesempenhoFerramentaPage() {
  const casas = casasParaComparar(await listMyProperties({ exigir: true }));
  const agora = new Date();
  const [paineis, pedidos] = await Promise.all([
    Promise.all(casas.map((c) => painelDesempenho(c.id, agora).catch(() => null))),
    pedidosDeVisitaPorCasa(casas.map((c) => c.id), agora).catch(() => null),
  ]);
  return (
    <div data-testid="ferramenta-desempenho">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/desempenho-do-anuncio")} subtitle={CTX_DESEMPENHO} />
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
        <>
          <ul className="space-y-3" data-testid="desempenho-casas">
            {casas.map((c, i) => {
              const p = paineis[i];
              const numeros = blocoDesempenho(
                p
                  ? {
                      visualizacoes:
                        p.metricas.find((m) => m.chave === "visualizacoes")
                          ?.valor ?? null,
                      candidaturas:
                        p.metricas.find((m) => m.chave === "candidaturas")
                          ?.valor ?? null,
                      nota: p.nota,
                    }
                  : null,
                pedidos ? (pedidos.get(c.id) ?? null) : null,
              );
              return (
                <li data-cartao
                  key={c.id}
                  className="rounded-xl border border-sage-200 bg-white p-4"
                  data-testid="desempenho-casa"
                >
                  <Link
                    href={`/dashboard/imoveis/${c.id}/desempenho`}
                    className="flex min-h-11 items-center gap-3"
                  >
                    <span className="min-w-0 flex-1 font-title text-base font-semibold text-ink">
                      {c.title}
                    </span>
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-muted"
                      aria-hidden
                    />
                  </Link>
                  <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {numeros.map((n) => (
                      <div key={n.rotulo} data-testid="desempenho-numero">
                        <dt className="text-xs text-muted">{n.rotulo}</dt>
                        <dd className={`font-title text-lg font-semibold tabular-nums ${n.tom ? COR_TOM_NOTA[n.tom] : "text-ink"}`}>
                          {n.valor}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
          {(() => {
            // E1471 F6+, tela 13: a dica do fim, das ações reais da nota (nunca do plano).
            const dica = dicaDoDesempenho(
              casas.map((c, i) => ({ titulo: c.title, nota: paineis[i]?.nota ?? null, acoes: paineis[i]?.acoes ?? [] })),
            );
            return dica ? (
              <p data-cartao className="mt-4 rounded-xl border border-line bg-white p-4 text-sm text-ink" data-testid="desempenho-dica">
                {dica}
              </p>
            ) : null;
          })()}
          <ButtonLink
            href={HREF_MEUS_IMOVEIS}
            variant="secondary"
            className="mt-4 w-full"
          >
            {CTA_DESEMPENHO}
          </ButtonLink>
        </>
      )}
    </div>
  );
}
