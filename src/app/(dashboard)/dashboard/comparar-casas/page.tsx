import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { PrecoJustoBadge } from "@/components/ui/badge";
import { listMyProperties } from "@/lib/data/properties";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRECO_JUSTO_COMPARADOR } from "@/lib/flags";
import { entradasPrecoJusto } from "@/lib/comparador-airbnb/painel-dono";
import {
  casasParaComparar,
  lerPrecoJustoParaTela,
  mediaSeisMesesPorCasa,
  ondeGanhaMais,
  telaComparar,
  NOTA_FONTE_COMPARAR,
  SEM_CASAS,
  TITULO_MEDIA_SEIS_MESES,
  TRACO_SEM_LEITURA,
  UMA_CASA,
} from "@/lib/ferramentas/comparar";
import { getMeusContratos } from "@/lib/data/contratos-actions";
import { isSupabaseConfigured } from "@/lib/env";
import { precoDoImovel } from "@/lib/precos";
import { formatBRL, hojeBR } from "@/lib/utils";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/comparar-casas"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const SITUACAO: Record<string, string> = { active: "Ativo", paused: "Pausado" };

/** A leitura do servidor; sem o cliente de serviço também não se leu (lança → a tela dá o aviso, nunca "sem link"). */
async function lerDoServidor(ids: string[]) {
  const admin = createAdminClient();
  if (!admin) throw new Error("sem cliente de serviço");
  return entradasPrecoJusto(admin, ids);
}

/**
 * E1471, fatia 4 (ordem do Gerente de 12/12/2026, mockups aprovados pelo Daniel): as casas DESTE dono lado a lado —
 * o total por mês (a mesma conta do cartão e da página do imóvel), os quartos, a situação e o Preço justo de cada uma
 * (o selo do motor, até quando vale e, quando a consulta envelhece, há quantos dias foi). Sem casa: o estado sem casas.
 */
export default async function CompararCasasPage() {
  const casas = casasParaComparar(await listMyProperties({ exigir: true }));
  const agora = new Date();
  // Preço justo: só com a chave ligada (desligada, nada é lido). Uma falha de leitura não vira "sem selo": a coluna diz
  // que não leu. As decisões da tela são todas de telaComparar (lib/ferramentas/comparar.ts, testada).
  const leitura = await lerPrecoJustoParaTela(PRECO_JUSTO_COMPARADOR, casas.map((c) => c.id), lerDoServidor);
  const tela = telaComparar(casas, leitura, agora);
  // E1471 F6+, tela 9: o que cada casa rendeu por mês nos últimos 6 meses (null = os pagamentos não se leram → "—").
  const medias = casas.length ? mediaSeisMesesPorCasa(await contratosDaConta(), casas.map((c) => c.id), hojeBR()) : null;
  const ganhaMais = ondeGanhaMais(casas, medias);

  return (
    <div data-testid="comparar-casas">
      <PageTitle title={nomeDaFerramenta("/dashboard/comparar-casas")} subtitle="As suas casas lado a lado, com o total por mês e o selo Preço justo de cada uma." />
      {tela.vazio ? (
        <div data-testid="comparar-casas-vazio">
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
        </div>
      ) : (
        <>
          {tela.aviso && (
            <p data-cartao className="mb-4 rounded-xl border border-line bg-white p-4 text-sm text-muted" role="status" data-testid="comparar-casas-pj-indisponivel">
              Não conseguimos ler o Preço justo das suas casas agora. O resto da comparação está certo; tente de novo em instantes.
            </p>
          )}
          <div data-cartao className="overflow-x-auto rounded-xl border border-sage-200 bg-white">
            <table className="w-full min-w-[640px] text-sm" data-testid="comparar-casas-tabela">
              <thead>
                <tr className="border-b border-line text-left text-sm text-apoio">
                  <th className="p-3 font-medium">Casa</th>
                  <th className="p-3 font-medium">Situação</th>
                  <th className="p-3 text-right font-medium">Total por mês</th>
                  <th className="p-3 text-right font-medium">{TITULO_MEDIA_SEIS_MESES}</th>
                  <th className="p-3 text-right font-medium">Quartos</th>
                  {tela.colunaPJ && <th className="p-3 font-medium">Preço justo</th>}
                </tr>
              </thead>
              <tbody>
                {tela.linhas.map(({ casa: c, pj }) => {
                  return (
                    <tr key={c.id} className="border-b border-divisor align-top text-ink last:border-0" data-testid="comparar-casa" data-preco-justo={pj?.estado}>
                      <td className="p-3">
                        <Link href={`/dashboard/imoveis/${c.id}/editar`} className="font-semibold text-ink underline-offset-2 hover:underline">
                          {c.title}
                        </Link>
                        <span className="block text-xs text-muted">{c.city}</span>
                      </td>
                      <td className="p-3">{SITUACAO[c.status] ?? c.status}</td>
                      <td className="p-3 text-right font-semibold tabular-nums">{formatBRL(precoDoImovel(c).totalPorMes)}</td>
                      <td className="p-3 text-right tabular-nums" data-testid="comparar-casa-media">
                        {medias ? formatBRL(medias.get(c.id) ?? 0) : TRACO_SEM_LEITURA}
                      </td>
                      <td className="p-3 text-right tabular-nums">{c.bedrooms}</td>
                      {tela.colunaPJ && pj && (
                        <td className="p-3" data-testid="comparar-casa-preco-justo">
                          {pj.estado === "indisponivel" ? (
                            <span className="text-xs text-muted">{pj.texto}</span>
                          ) : (
                            <>
                              {pj.selo && <PrecoJustoBadge />}
                              <span className="mt-1 block text-xs text-muted" data-testid="comparar-casa-preco-justo-texto">
                                {pj.texto}
                              </span>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {tela.umaCasa && (
            <p className="mt-4 text-sm text-muted" data-testid="comparar-casas-uma">
              {UMA_CASA}
            </p>
          )}
          {ganhaMais && (
            <div data-cartao className="mt-4 rounded-xl border border-sage-200 bg-white p-4" data-testid="comparar-onde-ganha-mais">
              <p className="font-title text-base font-semibold text-ink">Onde ganha mais</p>
              <p className="mt-1 text-sm text-ink">{ganhaMais}</p>
            </div>
          )}
          {!medias && (
            <p className="mt-4 text-sm text-muted" role="status" data-testid="comparar-casas-media-indisponivel">
              Não conseguimos ler os pagamentos dos seus contratos agora, então a média dos 6 meses não aparece. Tente de novo em instantes.
            </p>
          )}
          <ButtonLink href="/dashboard/mobilia" variant="secondary" className="mt-4 w-full">
            Ver o retorno da mobília
          </ButtonLink>
          <p className="mt-3 text-xs text-muted" data-testid="comparar-nota-fonte">
            {NOTA_FONTE_COMPARAR}
          </p>
        </>
      )}
    </div>
  );
}

/** Os contratos deste dono com os pagamentos. Falha de leitura: null (a coluna mostra "—", nunca R$ 0). */
async function contratosDaConta(): Promise<Awaited<ReturnType<typeof getMeusContratos>> | null> {
  if (!isSupabaseConfigured()) return [];
  try {
    return await getMeusContratos({ exigir: true });
  } catch {
    return null;
  }
}
