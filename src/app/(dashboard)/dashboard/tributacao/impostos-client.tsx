"use client";

import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { NumInput } from "@/components/simulador/ui";
import { AVISO_CONTADOR, impostosPFPJ, type EntradaImpostos } from "@/lib/ferramentas/decidir";
import { MAX_ALUGUEL_MENSAL } from "@/lib/campos-valor";
import { formatBRL } from "@/lib/utils";

const VAZIA: EntradaImpostos = { valorMensal: 0, imoveis: 0, deducoesMensais: 0, outrosRendimentosMensais: 0, custoEmpresaAnual: 0 };
const pct = (v: number) => `${(Math.round(v * 1000) / 10).toString().replace(".", ",")}%`;

/** E1471, F2: começa vazia — nenhum número que o dono não digitou. */
export function ImpostosClient() {
  const [e, setE] = useState<EntradaImpostos>(VAZIA);
  const muda = (k: keyof EntradaImpostos) => (v: number) => setE((x) => ({ ...x, [k]: v }));
  const r = useMemo(() => impostosPFPJ(e), [e]);
  const pronto = e.valorMensal > 0;
  const maior = Math.max(1, r.barras.pf, r.barras.pj);

  return (
    <>
      <PageTitle title="Impostos: pessoa física ou empresa" subtitle="Compare o que sai do seu bolso no ano recebendo como pessoa física ou por uma empresa." />
      <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800" data-testid="impostos-estimativa">
        Estimativa
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-3 rounded-xl border border-sage-200 bg-white p-4" data-testid="impostos-campos">
          <NumInput label="Valor mensal recebido (todos os imóveis)" value={e.valorMensal} onChange={muda("valorMensal")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-valor" />
          <NumInput label="Imóveis locados" value={e.imoveis} onChange={muda("imoveis")} step={1} max={500} vazioQuandoZero testid="impostos-imoveis" />
          <NumInput label="Despesas que você paga e deduz (IPTU, condomínio), por mês" value={e.deducoesMensais} onChange={muda("deducoesMensais")} step={50} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-deducoes" />
          <NumInput label="Outros rendimentos tributáveis por mês (salário, pró-labore)" value={e.outrosRendimentosMensais} onChange={muda("outrosRendimentosMensais")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-outros" />
          <NumInput label="Custo de manter a empresa por ano (contador, taxas)" value={e.custoEmpresaAnual} onChange={muda("custoEmpresaAnual")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-custo-empresa" />
        </div>
        <div className="space-y-4">
          {pronto ? (
            <>
              <p className="rounded-xl border border-sage-200 bg-white p-4 text-ink" role="status" data-testid="impostos-conclusao">
                {r.diferencaAnual === 0 ? (
                  <>Com estes números, os dois caminhos custam o mesmo no ano.</>
                ) : (
                  <>
                    Com estes números, <strong>{r.compensa === "pj" ? "a empresa" : "a pessoa física"}</strong> sai mais em conta: cerca de{" "}
                    <strong>{formatBRL(r.diferencaAnual)}</strong> a menos por ano.
                  </>
                )}
              </p>
              <figure className="rounded-xl border border-sage-200 bg-white p-4" data-testid="impostos-barras">
                <figcaption className="mb-3 font-title font-semibold text-ink">Sai do seu bolso no ano</figcaption>
                {(["pf", "pj"] as const).map((k) => (
                  <div key={k} className="mb-3 last:mb-0" data-testid="impostos-barra" data-caminho={k} data-valor={r.barras[k]}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-ink">{k === "pf" ? "Pessoa física" : "Empresa"}</span>
                      <span className="font-semibold text-ink tabular-nums">{formatBRL(r.barras[k])}</span>
                    </div>
                    <div className="h-3 rounded-full bg-surface-2">
                      <div className={k === r.compensa ? "h-3 rounded-full bg-forest" : "h-3 rounded-full bg-sage"} style={{ width: `${Math.max(2, (r.barras[k] / maior) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </figure>
              <div className="overflow-x-auto rounded-xl border border-sage-200 bg-white">
                <table className="w-full text-sm" data-testid="impostos-tabela">
                  <thead>
                    <tr className="border-b border-line text-left text-sm text-apoio">
                      <th className="p-3 font-medium">No ano</th>
                      <th className="p-3 text-right font-medium">Pessoa física</th>
                      <th className="p-3 text-right font-medium">Empresa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.linhas.map((l) => (
                      <tr key={l.id} className={l.id === "total" ? "font-semibold text-ink" : "border-b border-divisor text-ink"} data-linha={l.id}>
                        <td className="p-3">{l.rotulo}</td>
                        <td className="p-3 text-right tabular-nums">{l.formato === "pct" ? pct(l.pf) : formatBRL(l.pf)}</td>
                        <td className="p-3 text-right tabular-nums">{l.formato === "pct" ? pct(l.pj) : formatBRL(l.pj)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-sage-200 bg-white p-4 text-muted" data-testid="impostos-vazio">
              Digite o valor mensal que você recebe para ver a comparação.
            </p>
          )}
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-ink" data-testid="impostos-aviso-contador">
            <Info className="mt-1 h-4 w-4 shrink-0 text-amber-800" aria-hidden />
            <span>{AVISO_CONTADOR}</span>
          </p>
        </div>
      </div>
    </>
  );
}
