"use client";

import { nomeDaFerramenta } from "@/config/ferramentas-dono";

import { useState } from "react";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/primitives";
import { NumInput } from "@/components/simulador/ui";
import { BarrasDaMobilia } from "@/components/ferramentas/graficos";
import { retornoSimplesDaMobilia } from "@/lib/ferramentas/decidir";
import { NIVEIS, ROTULO_NIVEL, type Nivel } from "@/config/niveis";
import { MAX_ALUGUEL_MENSAL, MAX_INVESTIMENTO } from "@/lib/campos-valor";
import { buttonClasses } from "@/components/ui/button";
import { formatBRL } from "@/lib/utils";

/**
 * Cura da Pista 4 (ronda 7, tela 3): o retorno da mobília na forma do mockup — o nível, o custo e o valor mensal a mais, o
 * resumo e as barras. Os campos começam vazios: não há no código um custo por nível que se possa pôr ali, e nenhum
 * número aparece que o dono não digitou.
 */
export function MobiliaClient() {
  const [nivel, setNivel] = useState<Nivel>("conforto");
  const [custo, setCusto] = useState(0);
  const [aluguelAMais, setAluguelAMais] = useState(0);
  const r = retornoSimplesDaMobilia({ custo, aluguelAMaisMes: aluguelAMais });

  return (
    <>
      <PageTitle title={nomeDaFerramenta("/dashboard/mobilia")} subtitle="Quanto custa mobiliar e em quantos meses o valor mensal a mais paga a mobília. Refaça a conta quando quiser." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div data-cartao className="space-y-4 rounded-xl border border-sage-200 bg-white p-4" data-testid="mobilia-campos">
          <fieldset>
            <legend className="mb-2 font-title font-semibold text-ink">A que nível quer chegar?</legend>
            <div className="grid grid-cols-3 gap-2" data-testid="mobilia-nivel" role="radiogroup">
              {NIVEIS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={nivel === n}
                  onClick={() => setNivel(n)}
                  data-nivel={n}
                  className={`min-h-11 rounded-full border px-3 text-sm font-medium ${nivel === n ? "border-forest bg-forest text-white" : "border-sage-200 text-ink hover:border-sage"}`}
                >
                  {ROTULO_NIVEL[n]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">O nível muda o preço que a casa alcança e o que a mobília custa. O Essencial é o mínimo para anunciar.</p>
          </fieldset>
          <NumInput label={`Custo estimado da mobília (${ROTULO_NIVEL[nivel]})`} value={custo} onChange={setCusto} step={500} prefix="R$" max={MAX_INVESTIMENTO} vazioQuandoZero testid="mobilia-custo" />
          <NumInput
            label={nivel === "essencial" ? "Valor mensal a mais, face a não mobiliar" : "Valor mensal a mais, face ao Essencial"}
            value={aluguelAMais}
            onChange={setAluguelAMais}
            step={50}
            prefix="R$"
            max={MAX_ALUGUEL_MENSAL}
            vazioQuandoZero
            testid="mobilia-aluguel-a-mais"
          />
        </div>
        <div className="space-y-4" data-testid="mobilia-resultado">
          {r ? (
            <dl data-cartao className="grid grid-cols-2 gap-4 rounded-xl border border-forest bg-forest p-4 text-white" role="status">
              <div data-testid="mobilia-paga-em">
                <dt className="text-sm text-white/80">A mobília paga-se em</dt>
                <dd className="font-title text-2xl font-semibold tabular-nums">{r.pagaNoMes} {r.pagaNoMes === 1 ? "mês" : "meses"}</dd>
              </div>
              <div data-testid="mobilia-tres-anos">
                <dt className="text-sm text-white/80">Em 3 anos, a mais</dt>
                <dd className="font-title text-2xl font-semibold tabular-nums">{formatBRL(r.emTresAnos)}</dd>
              </div>
            </dl>
          ) : (
            <p data-cartao className="rounded-xl border border-sage-200 bg-white p-4 text-ink" role="status" data-testid="mobilia-frase">
              Digite o custo da mobília e o valor mensal a mais para ver em quantos meses ela se paga.
            </p>
          )}
          <p className="text-sm text-muted">Conta simples: o custo dividido pelo valor mensal a mais, sem contar a ocupação maior que o nível costuma trazer.</p>
          {r && <BarrasDaMobilia r={r} />}
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/imoveis" className={buttonClasses({ size: "md" })} data-testid="mobilia-usar-anuncio">
              Usar no meu anúncio
            </Link>
            <Link href="/guias/checklist-imovel-mobiliado" className={buttonClasses({ variant: "secondary", size: "md" })} data-testid="mobilia-guia">
              Ver o guia de mobília
            </Link>
          </div>
          <p className="text-sm text-muted">
            A conta completa, com o contrato tradicional, a ocupação e a reposição, está no{" "}
            <Link href="/dashboard/simulador" className="font-medium text-forest underline underline-offset-4">
              Simulador do imóvel
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}
