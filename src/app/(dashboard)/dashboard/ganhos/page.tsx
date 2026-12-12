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
import { seisMesesDeGanhos, type MesDoGrafico } from "@/lib/ferramentas/dia-a-dia";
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
  const seisMeses = await seisMesesDaConta();
  return (
    <div data-testid="ganhos">
      <PageTitle title="Ganhos" subtitle={SUBTITULO_GANHOS} />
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
              <p className="rounded-xl border border-line bg-white p-4 text-sm text-muted" role="status" data-testid="ganhos-seis-meses-indisponivel">
                Não conseguimos ler os pagamentos dos seus contratos agora, então o gráfico dos 6 meses não aparece. Tente de novo em instantes.
              </p>
            )}
          </div>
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
        </>
      )}
      {reforma && "numeros" in reforma && <EnquadramentoReforma {...reforma.numeros} />}
      {reforma && "indisponivel" in reforma && (
        // Estados vazios: sem os contratos e imóveis lidos, não há conta a fazer — nunca "R$ 0" nem "não entra".
        <section className="mt-12 rounded-xl border border-line bg-white p-4 text-sm text-muted sm:p-6" role="status" data-testid="enquadramento-reforma-indisponivel">
          Não conseguimos ler seus contratos e imóveis agora, então não calculamos se você entra na regra nova. Tente de novo em instantes.
        </section>
      )}
    </div>
  );
}

/**
 * E1471, fatia 3: os 6 meses dos pagamentos registrados nos contratos DESTE dono (getMeusContratos lê só os imóveis
 * dele, sem os pagamentos anulados). Uma falha de leitura não vira "R$ 0": devolve null e a tela diz que não leu.
 */
async function seisMesesDaConta(): Promise<MesDoGrafico[] | null> {
  if (!isSupabaseConfigured()) return seisMesesDeGanhos([], hojeBR());
  try {
    const contratos = await getMeusContratos({ exigir: true });
    return seisMesesDeGanhos(contratos, hojeBR());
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
