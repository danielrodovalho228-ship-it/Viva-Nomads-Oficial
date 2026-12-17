import { FormulaDoTotal } from "@/components/property/formula-total";
import type { Property } from "@/lib/types";
import { calcularTotalMensal, precoDoImovel } from "@/lib/precos";
import { limpezasUnicasDoAnuncio, valorETotalDoAnuncio } from "@/lib/cartao-modelo";
import { rotuloPreco } from "@/lib/cartao-preco";
import { composicaoDoMes } from "@/lib/cartao-estadia";

/**
 * I3 (delta 2, ORDEM-DUET-2006): o topo da caixa de preço — "R$ X/mês · Total por N meses: R$ Y", a composição do mês, a
 * conta e a linha das limpezas únicas à parte. É o MESMO componente na página pública (PriceCard) e na prévia do Passo 10
 * (etapa-revisar): o mesmo anúncio dá o mesmo total e as mesmas linhas nas duas telas.
 * O total vem de totalDaPagina (= o cartão da busca): sem datas, mensal × N meses; com datas, "Total por N dias" pela
 * mesma função. As limpezas únicas nunca entram no total.
 * A20 (16/12): o valor da página passa a "Valor por N meses/dias" e, logo por baixo, "Total da estadia, com as limpezas"
 * (valorETotalDoAnuncio): "Total" só num valor com todos os custos obrigatórios da estadia.
 */
export function CaixaDoTotal({
  property,
  meses,
  dias = null,
  estadiaMinimaAviso = null,
}: {
  property: Property;
  meses: number;
  /** Dias exatos das datas escolhidas (página); sem datas, null. */
  dias?: number | null;
  /** E725: duração escolhida abaixo do mínimo (em dias do mínimo): mostra só o aviso, sem total. */
  estadiaMinimaAviso?: number | null;
}) {
  const mes = calcularTotalMensal(property);
  const preco = rotuloPreco({ mensal: mes.total, meses });
  // Sem valor mensal não há total (E139); abaixo do mínimo, só o aviso (E725).
  const temTotal = estadiaMinimaAviso == null && precoDoImovel(property, Math.max(1, meses)).totalContrato != null;
  const total = temTotal ? valorETotalDoAnuncio(property, meses, dias) : null;
  const limpezas = total ? limpezasUnicasDoAnuncio(property) : null;
  return (
    <>
      <p className="tabular-nums" data-testid="cartao-lateral-preco">
        <span className="text-xl font-semibold text-ink" data-testid="cartao-lateral-mes">
          {preco.valor}
        </span>
        <span className="text-sm text-ink">/mês</span>
        {/* 4420 delta 3 (t1603): o separador fica FORA do texto do total, que é exatamente o do cartão. */}
        {total && (
          <span className="text-sm text-muted">
            {" "}
            <span aria-hidden>· </span>
            <span data-testid="cartao-lateral-estadia">{total.valor.texto}</span>
          </span>
        )}
      </p>
      {total && (
        <p className="text-sm font-semibold text-ink tabular-nums" data-testid="cartao-lateral-estadia-total">
          {total.total.texto}
        </p>
      )}
      {/* E899: a composição do mês fica perto do preço, pela MESMA função (composicaoDoMes). */}
      <p className="mt-1 text-xs text-muted tabular-nums" data-testid="cartao-lateral-mes-composicao">
        {composicaoDoMes(property)}
      </p>
      {estadiaMinimaAviso != null && (
        <p className="text-sm font-medium text-ink" data-testid="cartao-lateral-estadia-minima" role="status">
          Estadia mínima de {estadiaMinimaAviso} dias.
        </p>
      )}
      {total && <FormulaDoTotal conta={total.conta} testid="cartao-lateral-estadia-conta" />}
      {limpezas && (
        <p className="mt-1 text-xs text-ink tabular-nums" data-testid="linha-limpezas-unicas">
          {limpezas.linha}
        </p>
      )}
    </>
  );
}
