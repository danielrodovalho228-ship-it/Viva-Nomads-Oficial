/*
  E1471, fatia 2 (ferramentas do proprietário, mockups aprovados em 12/12/2026): os desenhos das ferramentas de decidir.
  Só desenham o que as contas puras (lib/ferramentas/decidir.ts) devolvem — nenhum número nasce aqui.
*/
import Link from "next/link";
import { formatBRL } from "@/lib/utils";
import type { CurvaMobilia, EscadaDaTaxa as Escada, MesDoAno, RetornoSimplesMobilia } from "@/lib/ferramentas/decidir";
import type { MesDoGrafico } from "@/lib/ferramentas/dia-a-dia";

/** O ano mês a mês: 12 colunas; o mês vazio aparece como coluna tracejada com "mês vazio" (nunca some). */
export function GraficoAnoMesAMes({ meses }: { meses: MesDoAno[] }) {
  const maior = Math.max(1, ...meses.map((m) => Math.abs(m.valor)));
  const vazios = meses.filter((m) => m.vazio).length;
  return (
    <figure data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="grafico-ano">
      <figcaption className="mb-3">
        <span className="block font-title font-semibold text-ink">O seu ano, mês a mês</span>
        <span className="block text-xs text-apoio">
          O líquido de cada mês com os seus números. {vazios > 0 ? `${vazios} ${vazios === 1 ? "mês vazio" : "meses vazios"}, como você informou.` : "Nenhum mês vazio."}
        </span>
      </figcaption>
      <ol className="grid h-40 grid-cols-12 items-end gap-1" aria-label="Líquido de cada mês do ano">
        {meses.map((m) => {
          const altura = m.vazio ? 100 : Math.max(4, Math.round((Math.max(0, m.valor) / maior) * 100));
          return (
            <li key={m.rotulo} className="flex h-full flex-col items-center justify-end gap-1" data-testid="grafico-ano-mes" data-vazio={m.vazio ? "sim" : "nao"} data-valor={m.valor}>
              <span
                className={m.vazio ? "w-full rounded-lg border border-dashed border-line bg-surface-2" : "w-full rounded-lg bg-forest"}
                style={{ height: `${altura}%` }}
                aria-hidden
              />
              <span className="text-[11px] text-apoio">{m.rotulo}</span>
              <span className="sr-only">
                {m.rotulo}: {m.vazio ? `mês vazio${m.valor < 0 ? `, ${formatBRL(m.valor)}` : ""}` : formatBRL(m.valor)}
              </span>
            </li>
          );
        })}
      </ol>
      {vazios > 0 && (
        <p className="mt-2 flex items-center gap-2 text-xs text-apoio">
          <span className="inline-block h-3 w-3 rounded-lg border border-dashed border-line bg-surface-2" aria-hidden /> mês vazio: sem morador, o que é do proprietário continua a ser pago.
        </p>
      )}
    </figure>
  );
}

/** A escada da taxa: os degraus publicados, o do dono marcado, e a frase dita. */
export function EscadaDaTaxa({ escada }: { escada: Escada }) {
  return (
    <section data-cartao className="rounded-xl border border-sage-200 bg-white p-4" aria-labelledby="escada-taxa-titulo" data-testid="escada-taxa">
      <h2 id="escada-taxa-titulo" className="font-title font-semibold text-ink">A taxa de serviço, pela escada</h2>
      <p className="mt-1 text-sm text-ink" data-testid="escada-taxa-frase">{escada.frase}</p>
      <ol className="mt-3 grid gap-2 sm:grid-cols-5">
        {escada.degraus.map((d) => (
          <li
            key={d.rotulo}
            className={d.atual ? "rounded-lg border-2 border-forest bg-sage-100 p-3" : "rounded-lg border border-line bg-white p-3"}
            data-testid="escada-taxa-degrau"
            data-atual={d.atual ? "sim" : "nao"}
          >
            <span className="block text-xs text-apoio">{d.rotulo}</span>
            <span className="block font-title font-semibold text-ink">{d.taxa}</span>
            {d.atual && <span className="mt-1 block text-xs font-medium text-forest">Você está aqui</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A curva da mobília: o valor acumulado mês a mês, a linha do zero e o mês em que se paga. */
export function CurvaDaMobilia({ curva }: { curva: CurvaMobilia }) {
  const L = 320;
  const A = 140;
  const acumulados = curva.pontos.map((p) => p.acumulado);
  const min = Math.min(0, ...acumulados);
  const max = Math.max(0, ...acumulados);
  const faixa = Math.max(1, max - min);
  const ultimo = Math.max(1, curva.pontos.length - 1);
  const x = (mes: number) => (mes / ultimo) * L;
  const y = (v: number) => A - ((v - min) / faixa) * A;
  const linha = curva.pontos.map((p) => `${x(p.mes).toFixed(1)},${y(p.acumulado).toFixed(1)}`).join(" ");
  return (
    <figure data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="curva-mobilia" data-paga-no-mes={curva.pagaNoMes ?? ""}>
      <figcaption className="mb-3">
        <span className="block font-title font-semibold text-ink">Quando a mobília se paga</span>
        <span className="block text-xs text-apoio">O investimento que volta, mês a mês, com o ganho a mais sobre o contrato tradicional.</span>
      </figcaption>
      <svg viewBox={`0 0 ${L} ${A}`} className="h-40 w-full" role="img" aria-label={curva.pagaNoMes === null ? "Com estes números, a mobília não se paga." : `A mobília se paga no ${curva.pagaNoMes}º mês.`}>
        <line x1={0} x2={L} y1={y(0)} y2={y(0)} className="stroke-line" strokeWidth={1} />
        <polyline points={linha} fill="none" className="stroke-forest" strokeWidth={2.5} strokeLinejoin="round" />
        {curva.pagaNoMes !== null && curva.pagaNoMes > 0 && (
          <circle cx={x(curva.pagaNoMes)} cy={y(curva.pontos[curva.pagaNoMes]?.acumulado ?? 0)} r={4} className="fill-forest" data-testid="curva-mobilia-ponto" />
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-apoio">
        <span>mês 0 · {formatBRL(curva.pontos[0]?.acumulado ?? 0)}</span>
        <span>mês {ultimo}</span>
      </div>
    </figure>
  );
}

/**
 * E1471, fatia 3: as barras de meses das ferramentas do dia a dia (os 6 meses de Ganhos, o ano do resumo do mês). Só
 * desenha o que as contas puras (lib/ferramentas/dia-a-dia.ts) devolvem. O mês sem nada aparece tracejado, nunca some;
 * `destaque` marca o mês escolhido; com `hrefDoMes`, cada mês abre o seu.
 */
export function GraficoMeses({
  meses,
  titulo,
  texto,
  testid,
  destaque,
  hrefDoMes,
}: {
  meses: MesDoGrafico[];
  titulo: string;
  texto: string;
  testid: string;
  destaque?: string;
  hrefDoMes?: (mes: string) => string;
}) {
  const maior = Math.max(1, ...meses.map((m) => m.valor));
  const colunas = meses.length === 12 ? "grid-cols-12" : "grid-cols-6";
  return (
    <figure data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid={testid}>
      <figcaption className="mb-3">
        <span className="block font-title font-semibold text-ink">{titulo}</span>
        <span className="block text-xs text-apoio">{texto}</span>
      </figcaption>
      <ol className={`grid h-36 ${colunas} items-end gap-1`} aria-label={titulo}>
        {meses.map((m) => {
          const altura = m.vazio ? 100 : Math.max(4, Math.round((m.valor / maior) * 100));
          const marcado = destaque === m.mes;
          const barra = (
            <>
              <span
                className={m.vazio ? "w-full rounded-lg border border-dashed border-line bg-surface-2" : marcado ? "w-full rounded-lg bg-forest" : "w-full rounded-lg bg-sage"}
                style={{ height: `${altura}%` }}
                aria-hidden
              />
              <span className={marcado ? "text-[11px] font-semibold text-ink" : "text-[11px] text-apoio"}>{m.rotulo}</span>
              <span className="sr-only">
                {m.rotulo}: {m.vazio ? "nada registrado" : formatBRL(m.valor)}
              </span>
            </>
          );
          return (
            <li key={m.mes} className="h-full" data-testid={`${testid}-mes`} data-mes={m.mes} data-vazio={m.vazio ? "sim" : "nao"} data-valor={m.valor} data-destaque={marcado ? "sim" : "nao"}>
              {hrefDoMes ? (
                <Link href={hrefDoMes(m.mes)} className="flex h-full flex-col items-center justify-end gap-1" aria-current={marcado ? "true" : undefined}>
                  {barra}
                </Link>
              ) : (
                <span className="flex h-full flex-col items-center justify-end gap-1">{barra}</span>
              )}
            </li>
          );
        })}
      </ol>
      {meses.some((m) => m.vazio) && (
        <p className="mt-2 flex items-center gap-2 text-xs text-apoio">
          <span className="inline-block h-3 w-3 rounded-lg border border-dashed border-line bg-surface-2" aria-hidden /> mês sem nada registrado
        </p>
      )}
    </figure>
  );
}

/**
 * Cura da Pista 4 (ronda 7, tela 3): quando a mobília se paga, em barras — o aluguel a mais acumulado mês a mês, a
 * linha do custo da mobília e a barra escura no mês em que se paga.
 */
export function BarrasDaMobilia({ r }: { r: RetornoSimplesMobilia }) {
  const topo = Math.max(r.custo, ...r.barras.map((b) => b.acumulado)) || 1;
  const linha = Math.round((r.custo / topo) * 100);
  return (
    <figure data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="mobilia-barras" data-paga-no-mes={r.pagaNoMes}>
      <figcaption className="mb-3 font-title font-semibold text-ink">Quando a mobília se paga</figcaption>
      <div className="relative h-40">
        <ol className="grid h-full items-end gap-px" style={{ gridTemplateColumns: `repeat(${r.barras.length}, minmax(0, 1fr))` }} aria-label="Aluguel a mais acumulado, mês a mês">
          {r.barras.map((b) => (
            <li key={b.mes} className="flex h-full items-end" data-testid="mobilia-barra" data-mes={b.mes} data-paga={b.paga ? "sim" : "nao"}>
              <span className={b.paga ? "w-full rounded-lg bg-forest" : "w-full rounded-lg bg-sage-200"} style={{ height: `${Math.max(2, Math.round((b.acumulado / topo) * 100))}%` }} aria-hidden />
              <span className="sr-only">
                Mês {b.mes}: {formatBRL(b.acumulado)}
                {b.paga ? " — a mobília paga-se aqui" : ""}
              </span>
            </li>
          ))}
        </ol>
        <span className="pointer-events-none absolute inset-x-0 border-t-2 border-red-600" style={{ bottom: `${linha}%` }} data-testid="mobilia-linha-custo" aria-hidden />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-apoio">
        <span>mês 1</span>
        <span>mês {r.barras.length}</span>
      </div>
      <p className="mt-2 text-xs text-apoio">
        Cada barra é o valor mensal a mais acumulado, mês a mês. A linha vermelha é o custo da mobília, {formatBRL(r.custo)}: a barra escura, no mês {r.pagaNoMes}, é quando ela se
        paga. Daí para a frente é ganho.
      </p>
    </figure>
  );
}
