import Link from "@/components/ui/link";
import { ArrowRight, Wallet } from "lucide-react";
import { formatBRL } from "@/lib/utils";
import { ROTULOS_DINHEIRO, type CartaoDoDinheiro } from "@/lib/painel/dinheiro-dono";

const SEM_VALOR = "—";
const contratosTexto = (n: number) => `${n} ${n === 1 ? "contrato" : "contratos"}`;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "dezembro de 2026" a partir de "2026-12". */
export const mesPorExtenso = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1] ?? mes} de ${mes.slice(0, 4)}`;

/**
 * E1425, fatia 1 — o cartão do dinheiro no Início do dono (Painel do proprietário). Três linhas: "Total contratado",
 * "Taxa da Viva", "Fica para você". As regras e as fontes estão em lib/painel/dinheiro-dono.ts e lib/data/dinheiro-dono.ts.
 * O que não foi lido ou não foi lançado aparece como "—" com o porquê, nunca como R$ 0.
 */
export function CartaoDinheiro({ cartao }: { cartao: CartaoDoDinheiro }) {
  if (cartao.estado === "vazio") return null;
  const pronto = cartao.estado === "pronto" ? cartao : null;
  const valor = (v: number | null | undefined) => (v == null ? SEM_VALOR : formatBRL(v));
  return (
    <section className="rounded-lg border border-line bg-white p-4 sm:p-6" data-testid="cartao-dinheiro" aria-labelledby="cartao-dinheiro-titulo">
      <div className="flex items-center gap-2">
        <Wallet className="h-5 w-5 text-forest" aria-hidden />
        <h2 id="cartao-dinheiro-titulo" className="font-title text-lg font-semibold text-ink">
          {pronto ? `Seu mês em reais · ${mesPorExtenso(pronto.mes)}` : "Seu mês em reais"}
        </h2>
      </div>
      <dl className="mt-4 divide-y divide-line">
        <div className="flex items-baseline justify-between gap-4 py-2" data-testid="dinheiro-total">
          <dt className="text-sm text-muted">{ROTULOS_DINHEIRO.total}</dt>
          <dd className="font-semibold tabular-nums text-ink">{valor(pronto?.total)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2" data-testid="dinheiro-taxa">
          <dt className="text-sm text-muted">{ROTULOS_DINHEIRO.taxa}</dt>
          <dd className="font-semibold tabular-nums text-ink">{valor(pronto?.taxa)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2" data-testid="dinheiro-fica">
          <dt className="text-sm font-semibold text-ink">{ROTULOS_DINHEIRO.fica}</dt>
          <dd className="text-lg font-semibold tabular-nums text-forest">{valor(pronto?.fica)}</dd>
        </div>
      </dl>
      {cartao.estado === "sem_leitura" && (
        <p role="status" className="mt-3 text-sm text-amber-800" data-testid="dinheiro-sem-leitura">
          Não conseguimos ler seus contratos agora. Tente de novo em instantes.
        </p>
      )}
      {pronto && pronto.semCobranca > 0 && (
        <p className="mt-3 text-sm text-muted" data-testid="dinheiro-sem-cobranca">
          A taxa da Viva de {pronto.semCobranca} de {contratosTexto(pronto.contratos)} ainda não tem o valor da cobrança gravado. O valor que fica para você aparece quando todas tiverem.
        </p>
      )}
      {pronto && (
        <p className="mt-3 text-xs text-muted" data-testid="dinheiro-nota">
          {contratosTexto(pronto.contratos)} com noites neste mês, pelos valores combinados (contrato ou renovação aceite), contados pelas noites do mês. A limpeza de preparo, cobrada uma vez, fica fora. O aluguel vai direto do morador para você; a Viva não toca nesse dinheiro.
        </p>
      )}
      <Link href="/dashboard/contratos" className="area-de-toque-44 mt-2 inline-flex items-center gap-1 text-sm font-medium text-forest hover:underline">
        Ver contratos <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </section>
  );
}
