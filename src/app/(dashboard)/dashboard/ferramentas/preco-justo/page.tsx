import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { PrecoJustoBadge } from "@/components/ui/badge";
import { listMyProperties } from "@/lib/data/properties";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRECO_JUSTO_COMPARADOR } from "@/lib/flags";
import { entradasPrecoJusto } from "@/lib/comparador-airbnb/painel-dono";
import { casasParaComparar, comparacaoAFazer, precoJustoDaCasa, rotuloDoSelo, NOTA_CONFIANCA_PJ, SEM_CASAS } from "@/lib/ferramentas/comparar";
import { PRECO_JUSTO_DESLIGADO } from "@/lib/ferramentas/paginas";
import type { EntradaSelo } from "@/lib/comparador-airbnb/comparacao";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/preco-justo"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1472 (1): o Preço Justo tem a página dele (antes era uma âncora em Comparar casas): o selo de cada casa, com a
 * validade, lido do mesmo motor (comparador-airbnb). Chave desligada: diz que a comparação ainda não está ligada.
 */
export default async function PrecoJustoPage() {
  const casas = casasParaComparar(await listMyProperties({ exigir: true }));
  const agora = new Date();
  let entradas: Map<string, EntradaSelo> | null = null;
  let falhou = false;
  const admin = PRECO_JUSTO_COMPARADOR && casas.length ? createAdminClient() : null;
  if (admin) {
    try {
      entradas = await entradasPrecoJusto(admin, casas.map((c) => c.id));
    } catch {
      falhou = true;
    }
  }
  return (
    <div data-testid="preco-justo">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/preco-justo")} />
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
      ) : !PRECO_JUSTO_COMPARADOR ? (
        <Panel>
          <p className="text-sm text-muted" data-testid="preco-justo-desligado">
            {PRECO_JUSTO_DESLIGADO}
          </p>
        </Panel>
      ) : falhou ? (
        <Panel>
          <p className="text-sm text-muted" role="status" data-testid="preco-justo-indisponivel">
            Não conseguimos ler o Preço Justo das suas casas agora. Tente de novo em instantes.
          </p>
        </Panel>
      ) : (
        (() => {
          const linhas = casas.map((c) => ({ casa: c, pj: precoJustoDaCasa(entradas?.get(c.id) ?? null, agora) }));
          // E1471 F6+, tela 10: o que o dono pode fazer já (sem link ou link que não confere), da primeira casa.
          const fazer = comparacaoAFazer(linhas.map((l) => ({ id: l.casa.id, title: l.casa.title, estado: l.pj.estado })));
          return (
            <>
              <ul data-cartao className="divide-y divide-line rounded-xl border border-sage-200 bg-white" data-testid="preco-justo-casas">
                {linhas.map(({ casa: c, pj }) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3" data-testid="preco-justo-casa" data-estado={pj.estado}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{c.title}</span>
                      <span className="block text-xs text-muted">{pj.texto}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className={`text-xs font-semibold ${pj.selo ? "text-forest" : "text-muted"}`} data-testid="preco-justo-rotulo">
                        {rotuloDoSelo(pj.selo)}
                      </span>
                      {pj.selo && <PrecoJustoBadge />}
                    </span>
                  </li>
                ))}
              </ul>
              {fazer && (
                <ButtonLink href={fazer.href} variant="secondary" className="mt-4 w-full" data-testid="preco-justo-fazer-comparacao">
                  {fazer.texto}
                </ButtonLink>
              )}
              <p className="mt-3 text-xs text-muted" data-testid="preco-justo-nota">
                {NOTA_CONFIANCA_PJ}
              </p>
            </>
          );
        })()
      )}
    </div>
  );
}
