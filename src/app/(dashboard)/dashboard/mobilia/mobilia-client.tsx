"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/primitives";
import { NumInput } from "@/components/simulador/ui";
import { CurvaDaMobilia } from "@/components/ferramentas/graficos";
import { calcularImovel, entradaVazia, type EntradaImovel } from "@/lib/calculo-imovel";
import { curvaDaMobilia } from "@/lib/ferramentas/decidir";
import { faixaPorImoveisAtivos } from "@/lib/cobranca/regra";
import { MAX_ALUGUEL_MENSAL, MAX_INVESTIMENTO } from "@/lib/campos-valor";
import { formatBRL } from "@/lib/utils";

/** E1471, F2: a tela começa vazia — nenhum número aparece que o dono não digitou. */
export function MobiliaClient() {
  const [e, setE] = useState<EntradaImovel>(entradaVazia);
  const muda = <K extends keyof EntradaImovel>(k: K) => (v: EntradaImovel[K]) => setE((x) => ({ ...x, [k]: v }));
  const mudaTrad = (v: number) => setE((x) => ({ ...x, tradicional: { ...x.tradicional, valorMensal: v } }));
  // A taxa de serviço da 1.ª faixa (a do simulador quando o dono não diz quantos imóveis tem ativos).
  const taxa = faixaPorImoveisAtivos(1).taxa;
  const calc = useMemo(() => calcularImovel(e, taxa), [e, taxa]);
  const curva = calc.pronto ? curvaDaMobilia(calc.comparacao, e.investimentoMobilia) : null;
  const paga = calc.mobiliaSePaga;

  return (
    <>
      <PageTitle title="Retorno da mobília" subtitle="Quanto custa mobiliar e em que mês o ganho a mais sobre o contrato tradicional devolve o investimento." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-3 rounded-xl border border-sage-200 bg-white p-4" data-testid="mobilia-campos">
          <NumInput label="Investimento na mobília" value={e.investimentoMobilia} onChange={muda("investimentoMobilia")} step={500} prefix="R$" max={MAX_INVESTIMENTO} vazioQuandoZero testid="mobilia-investimento" />
          <NumInput label="Valor mensal mobiliado" value={e.valorMensal} onChange={muda("valorMensal")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="mobilia-valor" />
          <NumInput label="Meses ocupados por ano" value={e.mesesOcupados} onChange={muda("mesesOcupados")} step={1} max={12} vazioQuandoZero testid="mobilia-meses" />
          <NumInput label="Valor mensal no contrato tradicional (sem mobília)" value={e.tradicional.valorMensal} onChange={mudaTrad} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="mobilia-tradicional" />
          <NumInput label="Condomínio + IPTU (mês)" value={e.condoIptu} onChange={muda("condoIptu")} step={50} prefix="R$" max={MAX_ALUGUEL_MENSAL} vazioQuandoZero testid="mobilia-condo" />
          <NumInput label="Reposição e desgaste da mobília (% ao ano)" value={e.reposicaoPct} onChange={muda("reposicaoPct")} step={1} max={100} vazioQuandoZero testid="mobilia-reposicao" />
        </div>
        <div className="space-y-4" data-testid="mobilia-resultado">
          <p className="rounded-xl border border-sage-200 bg-white p-4 text-ink" role="status" data-testid="mobilia-frase">
            {!calc.pronto || !calc.comparacao ? (
              <>Digite o investimento, o valor mobiliado, os meses ocupados e o valor do tradicional para ver quando a mobília se paga.</>
            ) : paga === null ? (
              <>Com estes números, a mobília não se paga: o mobiliado não rende mais que o tradicional.</>
            ) : paga.meses === 0 ? (
              <>Sem investimento na mobília, não há nada a recuperar.</>
            ) : (
              <>
                A mobília se paga no <strong>{paga.meses}º mês</strong> ({paga.mesDoAno}º mês do ano {paga.ano}). Ganho a mais sobre o tradicional:{" "}
                <strong>{formatBRL(calc.comparacao.ganhoAdicionalAnual)}</strong> por ano.
              </>
            )}
          </p>
          {curva && <CurvaDaMobilia curva={curva} />}
          <p className="text-sm text-muted">
            A mesma conta do{" "}
            <Link href="/dashboard/simulador" className="font-medium text-forest underline underline-offset-4">
              Simulador do imóvel
            </Link>
            , onde entram também o prazo médio, as contas e os cenários.
          </p>
        </div>
      </div>
    </>
  );
}
