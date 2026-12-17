import type { Property } from "@/lib/types";
import { composicaoDeCustos } from "@/lib/anuncio/composicao-custos";
import { IconeRelogio } from "@/components/property/icones-desenho";

/*
  E1454 fatia 1 — a composição de custos ABERTA junto ao preço, como no mockup aprovado: as parcelas do mês, o total do
  mês em destaque, o total da estadia mínima, o que é fora do mês (limpezas únicas e caução), a taxa da Viva e a nota.
  No celular fica no topo, logo depois das pílulas; no computador o cartão de preço da coluna da direita já a mostra.
  O tempo de resposta (só dado real) fecha o bloco, com o relógio.
*/
export function ComposicaoCustos({ property, resposta, className = "" }: { property: Property; resposta?: string | null; className?: string }) {
  if (!(Number.isFinite(property.monthlyPrice) && property.monthlyPrice > 0)) return null;
  const c = composicaoDeCustos(property);
  return (
    <div className={className} data-testid="composicao-custos">
      <dl className="rounded-xl border border-line bg-white px-4 py-3 text-sm">
        {c.mensais.map((l) => (
          <div key={l.chave} className="flex items-baseline justify-between gap-3 py-1" data-custo={l.chave}>
            <dt className="text-muted">{l.rotulo}</dt>
            <dd className="font-medium tabular-nums text-ink">{l.valor}</dd>
          </div>
        ))}
        <div className="mt-1 flex items-baseline gap-1 border-t border-line pt-2" data-testid="composicao-total-mes">
          <dt className="sr-only">Total por mês</dt>
          <dd className="text-xl font-semibold tabular-nums text-forest">{c.totalMes}</dd>
          <dd className="text-sm text-ink">/mês, o total</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-1" data-testid="composicao-periodo">
          <dt className="text-muted">{c.rotuloPeriodo}</dt>
          <dd className="font-medium tabular-nums text-ink">{c.totalPeriodo}</dd>
        </div>
        {/* A20: logo por baixo, o total da estadia com as limpezas (todos os custos obrigatórios). */}
        <div className="flex items-baseline justify-between gap-3 py-1" data-testid="composicao-total-estadia">
          <dt className="font-semibold text-ink">{c.rotuloTotalEstadia}</dt>
          <dd className="font-semibold tabular-nums text-ink">{c.totalEstadia}</dd>
        </div>
        {c.contasAParte && (
          <p className="py-1 text-xs text-muted" data-testid="composicao-contas">
            {c.contasAParte}
          </p>
        )}
        <div className="mt-1 border-t border-line pt-2">
          {c.foraDoMes.map((l) => (
            <div key={l.chave} className="flex items-baseline justify-between gap-3 py-1" data-custo={l.chave}>
              <dt className="text-muted">{l.rotulo}</dt>
              <dd className="font-medium tabular-nums text-ink">{l.valor}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 py-1" data-custo="viva">
            <dt className="text-muted">{c.taxaViva.rotulo}</dt>
            <dd className="font-semibold text-forest">{c.taxaViva.valor}</dd>
          </div>
        </div>
        <p className="mt-2 text-xs leading-snug text-muted" data-testid="composicao-nota">
          {c.nota}
        </p>
      </dl>
      {resposta && (
        <p className="mt-3 flex items-center gap-2 text-sm text-ink" data-testid="resposta-junto-preco">
          <IconeRelogio className="h-[19px] w-[19px] shrink-0 text-sage" aria-hidden />
          {resposta}
        </p>
      )}
    </div>
  );
}
