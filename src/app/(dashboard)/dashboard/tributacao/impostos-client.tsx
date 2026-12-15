"use client";

import { nomeDaFerramenta } from "@/config/ferramentas-dono";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { NumInput } from "@/components/simulador/ui";
import { buttonClasses } from "@/components/ui/button";
import { AVISO_CONTADOR, impostosPFPJ, type EntradaImpostos } from "@/lib/ferramentas/decidir";
import { anunciosParaSimular, lerMeusAnuncios } from "@/lib/simulador-meu-anuncio";
import { MAX_ALUGUEL_MENSAL } from "@/lib/campos-valor";
import { formatBRL } from "@/lib/utils";

const VAZIA: EntradaImpostos = { valorMensal: 0, imoveis: 0, deducoesMensais: 0, outrosRendimentosMensais: 0, custoEmpresaAnual: 0 };
const pct = (v: number) => `${(Math.round(v * 1000) / 10).toString().replace(".", ",")}%`;
const NOME = { pf: "Como PF", pj: "Como PJ" } as const;

/**
 * Cura da Pista 4 (ronda 7, tela 4): a tabela do mockup está à vista desde o início — com "—" até haver renda. A renda
 * vem dos anúncios do dono (a soma dos valores mensais), quando há; sem anúncio, os campos ficam vazios. Nenhum número
 * aparece que não venha da conta do dono ou do que ele digitou.
 */
export function ImpostosClient() {
  const [e, setE] = useState<EntradaImpostos>(VAZIA);
  const [doAnuncio, setDoAnuncio] = useState(false);
  const muda = (k: keyof EntradaImpostos) => (v: number) => {
    if (k === "valorMensal" || k === "imoveis") setDoAnuncio(false);
    setE((x) => ({ ...x, [k]: v }));
  };
  useEffect(() => {
    let vivo = true;
    lerMeusAnuncios().then((l) => {
      if (!vivo || !l.ok) return;
      const casas = anunciosParaSimular(l.properties);
      if (casas.length === 0) return;
      const soma = casas.reduce((t, c) => t + (c.valores.valorMensal ?? 0), 0);
      setE((x) => (x.valorMensal > 0 ? x : { ...x, valorMensal: soma, imoveis: casas.length }));
      setDoAnuncio(true);
    });
    return () => {
      vivo = false;
    };
  }, []);
  const r = useMemo(() => impostosPFPJ(e), [e]);
  const pronto = e.valorMensal > 0;
  const maior = Math.max(1, r.sobraNoAno.pf, r.sobraNoAno.pj);
  const traco = (v: string) => (pronto ? v : "—");

  return (
    <>
      <PageTitle
        title={nomeDaFerramenta("/dashboard/tributacao")}
        subtitle={
          pronto && doAnuncio
            ? `A sua renda ${e.imoveis === 1 ? "da casa" : `das ${e.imoveis} casas`}, ${formatBRL(e.valorMensal)} por mês, nos dois caminhos. Em estimativa.`
            : "A mesma renda como pessoa física e como empresa, lado a lado, em estimativa."
        }
        subtituloDaTela={pronto && doAnuncio ? `A sua renda de aluguel ${e.imoveis === 1 ? "da casa" : `das ${e.imoveis} casas`}, ${formatBRL(e.valorMensal)} por mês, nos dois caminhos. Em estimativa.` : undefined}
      />
      <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800" data-testid="impostos-estimativa">
        Estimativa
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div data-cartao className="overflow-x-auto rounded-xl border border-sage-200 bg-white">
            <table className="w-full text-sm" data-testid="impostos-tabela">
              <thead>
                <tr className="border-b border-line text-left text-sm text-apoio">
                  <th className="p-3 font-medium">
                    <span className="sr-only">Linha</span>
                  </th>
                  <th className="p-3 text-right font-medium">{NOME.pf}</th>
                  <th className="p-3 text-right font-medium">{NOME.pj}</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                <tr className="border-b border-divisor" data-linha="imposto-mes">
                  <td className="p-3">Imposto do mês</td>
                  <td className="p-3 text-right tabular-nums">{traco(formatBRL(r.impostoMes.pf))}</td>
                  <td className="p-3 text-right tabular-nums">{traco(formatBRL(r.impostoMes.pj))}</td>
                </tr>
                <tr className="border-b border-divisor" data-linha="como-se-paga">
                  <td className="p-3">Como se paga</td>
                  <td className="p-3 text-right">Carnê-leão, todo o mês</td>
                  <td className="p-3 text-right">Guia da empresa, todo o mês</td>
                </tr>
                <tr className="border-b border-divisor" data-linha="contador">
                  <td className="p-3">Contador</td>
                  <td className="p-3 text-right">Não precisa</td>
                  <td className="p-3 text-right">{r.contadorMes > 0 ? `Precisa, cerca de ${formatBRL(r.contadorMes)}/mês` : "Precisa"}</td>
                </tr>
                <tr className="font-semibold" data-linha="sobra">
                  <td className="p-3">Sobra no ano</td>
                  <td className="p-3 text-right tabular-nums">{traco(formatBRL(r.sobraNoAno.pf))}</td>
                  <td className="p-3 text-right tabular-nums">{traco(formatBRL(r.sobraNoAno.pj))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-ink" data-testid="impostos-aviso-contador">
            <Info className="mt-1 h-4 w-4 shrink-0 text-amber-800" aria-hidden />
            <span>{AVISO_CONTADOR}</span>
          </p>
          {pronto ? (
            <>
              <figure data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="impostos-barras">
                <figcaption className="mb-3 font-title font-semibold text-ink">A diferença, em barras</figcaption>
                {(["pf", "pj"] as const).map((k) => (
                  <div key={k} className="mb-3 last:mb-0" data-testid="impostos-barra" data-caminho={k} data-valor={r.sobraNoAno[k]}>
                    <div className="mb-1 flex flex-wrap justify-between gap-x-2 text-sm">
                      <span className="text-ink">Sobra no ano {k === "pf" ? "como PF" : "como PJ"}</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {formatBRL(r.sobraNoAno[k])}
                        {k === r.compensa && r.diferencaAnual > 0 && <> · {formatBRL(r.diferencaAnual)} a mais no ano</>}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-surface-2">
                      <div className={k === r.compensa ? "h-3 rounded-full bg-forest" : "h-3 rounded-full bg-sage"} style={{ width: `${Math.max(2, (Math.max(0, r.sobraNoAno[k]) / maior) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </figure>
              <details data-cartao className="rounded-xl border border-sage-200 bg-white" data-testid="impostos-detalhe">
                <summary className="cursor-pointer p-3 font-medium text-ink">A conta do ano, linha a linha</summary>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" data-testid="impostos-tabela-ano">
                    <tbody>
                      {r.linhas.map((l) => (
                        <tr key={l.id} className={l.id === "total" ? "font-semibold text-ink" : "border-b border-divisor text-ink"} data-linha-ano={l.id}>
                          <td className="p-3">{l.rotulo}</td>
                          <td className="p-3 text-right tabular-nums">{l.formato === "pct" ? pct(l.pf) : formatBRL(l.pf)}</td>
                          <td className="p-3 text-right tabular-nums">{l.formato === "pct" ? pct(l.pj) : formatBRL(l.pj)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          ) : (
            <p data-cartao className="rounded-xl border border-sage-200 bg-white p-4 text-muted" data-testid="impostos-vazio">
              Digite o valor mensal que recebe para ver a comparação.
            </p>
          )}
        </div>
        <div className="space-y-4">
          <div data-cartao className="space-y-3 rounded-xl border border-sage-200 bg-white p-4" data-testid="impostos-campos">
            <NumInput
              label="Valor mensal recebido (todos os imóveis)"
              value={e.valorMensal}
              onChange={muda("valorMensal")}
              step={100}
              prefix="R$"
              max={MAX_ALUGUEL_MENSAL * 50}
              vazioQuandoZero
              testid="impostos-valor"
              marca={doAnuncio ? { texto: "dos seus anúncios", origem: "anuncio", id: "impostos-valor" } : null}
            />
            <NumInput label="Imóveis locados" value={e.imoveis} onChange={muda("imoveis")} step={1} max={500} vazioQuandoZero testid="impostos-imoveis" />
            <NumInput label="Despesas que você paga e deduz (IPTU, condomínio), por mês" value={e.deducoesMensais} onChange={muda("deducoesMensais")} step={50} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-deducoes" />
            <NumInput label="Outros rendimentos tributáveis por mês (salário, pró-labore)" value={e.outrosRendimentosMensais} onChange={muda("outrosRendimentosMensais")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-outros" />
            <NumInput label="Custo de manter a empresa por ano (contador, taxas)" value={e.custoEmpresaAnual} onChange={muda("custoEmpresaAnual")} step={100} prefix="R$" max={MAX_ALUGUEL_MENSAL * 50} vazioQuandoZero testid="impostos-custo-empresa" />
          </div>
          <section data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="impostos-recibos">
            <h2 className="font-title font-semibold text-ink">O que a Viva lhe dá para isso</h2>
            <p className="mt-1 text-sm text-muted">Os recibos de cada pagamento ficam em Recibos e documentos, para si e para o seu contador, seja PF ou PJ.</p>
            <Link href="/dashboard/recibos" className={buttonClasses({ variant: "secondary", size: "md", className: "mt-3" })}>
              Ver recibos e documentos
            </Link>
          </section>
          <p className="text-sm text-muted">Estimativa para decidir, não é aconselhamento fiscal.</p>
        </div>
      </div>
    </>
  );
}
