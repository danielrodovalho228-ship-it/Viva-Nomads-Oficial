import type { Metadata } from "next";
import Link from "next/link";
import { Wallet, Hourglass } from "lucide-react";
import { PageTitle, Panel, StatCard, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env";
import { getGanhosDoDono } from "@/lib/data/carteira";
import { ganhosDoDono } from "@/lib/ganhos-dono";
import { dataBR, formatBRL, hojeBR } from "@/lib/utils";
import { getMeusContratos } from "@/lib/data/contratos-actions";
import { listMyProperties } from "@/lib/data/properties";
import { enquadramentoReformaAtivo } from "@/lib/reforma/chave";
import { mostrarAvisoReforma, numerosNaViva, type NumerosNaViva } from "@/lib/reforma/enquadramento";
import { AvisoReforma, EnquadramentoReforma } from "@/components/reforma/enquadramento-reforma";
import { saidaPeloFim } from "@/lib/texto-do-periodo";
import { linhaDaTaxa, mesDeGanhos, SUBTITULO_GANHOS } from "@/lib/painel/ganhos";
import { aSeguir, mesDosGanhos, seisMesesDeGanhos, subtituloDoMes, type MesDosGanhos, type ProximoBloco } from "@/lib/ferramentas/dia-a-dia";
import { GraficoMeses } from "@/components/ferramentas/graficos";

export const metadata: Metadata = { title: "Ganhos" };

/**
 * E176 (D1): a subaba "Ganhos" de Contratos. O valor mensal de cada contrato em vigência ou a começar, somado,
 * contrato a contrato (E545: getGanhosDoDono — todos os contratos ativos, mesmo em anúncio pausado; a Análise da
 * carteira segue medindo a ocupação dos anúncios ativos). A Viva não recebe o valor mensal: ele vai direto do morador para o proprietário.
 */
export default async function GanhosPage() {
  // E545: um contrato por linha (inclusive em anúncio pausado depois de alugar) — não a carteira de anúncios ativos.
  const g = ganhosDoDono(isSupabaseConfigured() ? await getGanhosDoDono(undefined, { exigir: true }) : []);
  const reforma = await dadosDaReforma();
  const conta = await contratosDaConta();
  const hoje = hojeBR();
  const seisMeses = conta ? seisMesesDeGanhos(conta, hoje) : null;
  const doMes: MesDosGanhos | null = conta ? mesDosGanhos(conta, hoje) : null;
  const proximos: ProximoBloco[] | null = conta ? aSeguir(conta, hoje) : null;
  return (
    <div data-testid="ganhos">
      {/* Pista 4, ronda 7 (tela 5 do mockup): o subtítulo diz o mês e as casas; sem os contratos lidos, fica o de sempre. */}
      <PageTitle title="Ganhos" subtitle={doMes ? subtituloDoMes(doMes.mes, doMes.casas.length) : SUBTITULO_GANHOS} subtituloDaTela={doMes ? subtituloDoMes(doMes.mes, doMes.casas.length) : undefined} />
      {reforma && "aviso" in reforma && reforma.aviso && (
        <div className="mb-6">
          <AvisoReforma />
        </div>
      )}
      {g.linhas.length === 0 ? (
        <EmptyState
          ilustracao="dinheiro"
          title="Nenhum contrato em vigência ainda"
          text="Quando um morador assinar e o 1º pagamento for registrado, o valor mensal do contrato aparece aqui."
          action={<ButtonLink href="/dashboard/imoveis" variant="secondary" size="sm">Ver meus anúncios</ButtonLink>}
        />
      ) : (
        <>
          {/* Pista 4, ronda 7 (tela 5 do mockup): o mês casa a casa, a caução à parte como garantia. */}
          {doMes ? (
            <section data-cartao className="mb-6 rounded-xl border border-line bg-white p-4 sm:p-6" data-testid="ganhos-este-mes" data-valor={doMes.total}>
              <p className="inline-flex rounded-full bg-sage-100 px-3 py-1 text-sm font-semibold text-forest" data-testid="ganhos-pill">
                Este mês: {formatBRL(doMes.total)} seus
              </p>
              {doMes.casas.length > 0 ? (
                <ul className="mt-3 divide-y divide-line text-sm" data-testid="ganhos-casas">
                  {doMes.casas.map((c) => (
                    <li key={c.propertyId} className="flex items-center justify-between gap-3 py-2" data-testid="ganhos-casa">
                      <span className="min-w-0 text-ink">{c.titulo}</span>
                      <span className="font-semibold tabular-nums text-ink">{formatBRL(c.valor)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted" data-testid="ganhos-casas">Nenhum aluguel registrado ainda neste mês.</p>
              )}
              <p className="mt-2 text-xs text-muted" data-testid="ganhos-taxa-a-parte">
                A taxa de serviço não sai destes valores: é cobrada à parte, como cada contrato mostra abaixo.
              </p>
              {doMes.contratosComCaucao > 0 && (
                <p className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm" data-testid="ganhos-caucoes" data-valor={doMes.caucoesEmCustodia}>
                  <span className="min-w-0 text-ink">
                    Cauções em custódia sua
                    <span className="block text-xs text-muted">É a garantia de cada morador, não é ganho: volta a ele ao fim da estadia, pela regra do contrato.</span>
                  </span>
                  <span className="font-semibold tabular-nums text-ink">{formatBRL(doMes.caucoesEmCustodia)}</span>
                </p>
              )}
            </section>
          ) : (
            <p data-cartao className="mb-6 rounded-xl border border-line bg-white p-4 text-sm text-muted" role="status" data-testid="ganhos-mes-indisponivel">
              Não conseguimos ler os pagamentos dos seus contratos agora, então o mês casa a casa não aparece. Tente de novo em instantes.
            </p>
          )}
          {/* E1467, fatia 3: o cartão do mês (o desenho abre com o mês corrente). */}
          <p className="mb-2 text-sm font-semibold text-ink" data-testid="ganhos-mes">{mesDeGanhos(hojeBR())}</p>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div data-testid="ganhos-vigencia" data-valor={g.vigencia}>
              <StatCard label="Por mês, em vigência" value={formatBRL(g.vigencia)} icon={Wallet} />
            </div>
            <div data-testid="ganhos-a-comecar" data-valor={g.aComecar}>
              <StatCard label="Contratado a começar" value={formatBRL(g.aComecar)} icon={Hourglass} />
            </div>
          </div>
          {/* E1471, fatia 3: os 6 meses até o corrente, dos aluguéis registrados nos contratos desta conta. */}
          <div className="mt-6">
            {seisMeses ? (
              <GraficoMeses
                meses={seisMeses}
                titulo="Os últimos 6 meses"
                texto="Os aluguéis registrados nos seus contratos em cada mês, pela data do pagamento. A caução não entra."
                testid="ganhos-seis-meses"
                destaque={hojeBR().slice(0, 7)}
              />
            ) : (
              <p data-cartao className="rounded-xl border border-line bg-white p-4 text-sm text-muted" role="status" data-testid="ganhos-seis-meses-indisponivel">
                Não conseguimos ler os pagamentos dos seus contratos agora, então o gráfico dos 6 meses não aparece. Tente de novo em instantes.
              </p>
            )}
          </div>
          {/* Pista 4, ronda 7 (tela 5 do mockup): "A seguir", dos blocos reais que ainda vão começar. */}
          {proximos && (
            <Panel title="A seguir" className="mt-6" data-testid="ganhos-a-seguir">
              {proximos.length === 0 ? (
                <p className="text-sm text-muted">Nenhum bloco novo para começar nos seus contratos.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {proximos.map((p) => (
                    <li key={`${p.contratoId}-${p.data}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2" data-testid="ganhos-proximo">
                      <span className="min-w-0 text-ink">
                        Dia {dataBR(p.data)}: começa o bloco de {p.titulo}
                        <span className="block text-xs text-muted">Pago direto pelo morador a você.</span>
                      </span>
                      <span className="font-semibold tabular-nums text-ink">{formatBRL(p.valor)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3">
                <Link href="/dashboard/recibos#resumo" className="inline-flex min-h-11 items-center text-sm font-medium text-forest underline underline-offset-4" data-testid="ganhos-ver-resumo">
                  Ver o resumo do mês
                </Link>
              </p>
            </Panel>
          )}
          <Panel title="Por contrato" className="mt-6">
            <ul className="divide-y divide-line" data-testid="ganhos-lista">
              {g.linhas.map((l) => (
                <li key={l.contratoId ?? l.propertyId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm" data-testid="ganhos-linha">
                  <span className="min-w-0">
                    {l.contratoId ? (
                      <Link href={`/dashboard/contratos/${l.contratoId}`} className="font-semibold text-ink underline-offset-2 hover:underline">
                        {l.titulo}
                      </Link>
                    ) : (
                      <span className="font-semibold text-ink">{l.titulo}</span>
                    )}
                    <span className="block text-xs text-muted">
                      {l.situacao === "ocupado" ? "Em vigência" : "A começar"}
                      {/* E1089: `l.fim` é a última noite; a tela diz entrada e saída (o dia seguinte). */}
                      {l.inicio ? ` · entrada ${dataBR(l.inicio)}` : ""}
                      {l.fim ? ` · saída ${dataBR(saidaPeloFim(l.fim) || l.fim)}` : ""}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums text-ink">{formatBRL(l.valorMensal)}/mês</span>
                  {/* E1467, fatia 3: a taxa gravada no contrato (regra do dia do aceite), com o momento público da cobrança. */}
                  {linhaDaTaxa(l.taxa) && (
                    <span className="basis-full text-xs text-muted" data-testid="ganhos-taxa">
                      {linhaDaTaxa(l.taxa)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
          <p className="mt-4 text-xs text-muted" data-testid="ganhos-nota">
            O valor mensal vai direto do morador para você. A Viva não recebe esse valor; a taxa de serviço é cobrada à parte.
          </p>
          <p className="mt-2 text-xs text-muted" data-testid="ganhos-caminho-unico">
            Os Ganhos chegam por aqui, pelo Início e pelo menu, sempre pelo mesmo caminho.
          </p>
        </>
      )}
      {reforma && "numeros" in reforma && <EnquadramentoReforma {...reforma.numeros} />}
      {reforma && "indisponivel" in reforma && (
        // Estados vazios: sem os contratos e imóveis lidos, não há conta a fazer — nunca "R$ 0" nem "não entra".
        <section data-cartao className="mt-12 rounded-xl border border-line bg-white p-4 text-sm text-muted sm:p-6" role="status" data-testid="enquadramento-reforma-indisponivel">
          Não conseguimos ler seus contratos e imóveis agora, então não calculamos se você entra na regra nova. Tente de novo em instantes.
        </section>
      )}
    </div>
  );
}

/**
 * E1471, fatia 3: os contratos DESTE dono (getMeusContratos lê só os imóveis dele, sem os pagamentos anulados), de onde
 * saem os 6 meses, o mês casa a casa e "A seguir". Uma falha de leitura não vira "R$ 0": devolve null e a tela diz que
 * não leu.
 */
async function contratosDaConta(): Promise<Awaited<ReturnType<typeof getMeusContratos>> | null> {
  if (!isSupabaseConfigured()) return [];
  try {
    return await getMeusContratos({ exigir: true });
  } catch {
    return null;
  }
}

/**
 * E255 — "Você entra na regra nova?" (chave ENQUADRAMENTO_REFORMA, desligada até o parecer). Desligada: null, nada
 * aparece. Ligada: os números da Viva do PRÓPRIO dono (contratos e pagamentos dele, no servidor) e se o aviso aparece
 * (3 imóveis ou mais na Viva, ou R$ 200 mil ou mais no ano).
 */
async function dadosDaReforma(): Promise<{ aviso: boolean; numeros: NumerosNaViva & { imoveisComContrato: number } } | { indisponivel: true } | null> {
  if (!isSupabaseConfigured() || !(await enquadramentoReformaAtivo())) return null;
  // Estados vazios: uma falha de leitura não vira "nenhum contrato" — sem os números, o cartão diz que não calculou.
  let contratos: Awaited<ReturnType<typeof getMeusContratos>>;
  let imoveis: Awaited<ReturnType<typeof listMyProperties>>;
  try {
    [contratos, imoveis] = await Promise.all([getMeusContratos({ exigir: true }), listMyProperties({ exigir: true })]);
  } catch {
    return { indisponivel: true };
  }
  const numeros = numerosNaViva(
    contratos.map((c) => ({
      propertyId: c.propertyId,
      status: c.status,
      blocos: c.blocos.map((b) => ({ id: b.id, inicio: b.inicio, fim: b.fim, valor: b.valor })),
      pagamentos: c.pagamentos.map((p) => ({ blocoId: p.blocoId, tipo: p.tipo, valor: p.valor, dataPagamento: p.dataPagamento })),
    })),
    hojeBR(),
  );
  const imoveisNaViva = imoveis.filter((i) => i.status !== "draft").length;
  return { aviso: mostrarAvisoReforma({ imoveisNaViva, receitaAnoNaViva: numeros.receitaRegistrada + numeros.projecao }), numeros };
}
