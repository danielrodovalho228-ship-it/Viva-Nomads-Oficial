"use client";

import { PropertyCard } from "@/components/property-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProperties } from "@/lib/use-properties";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";

/**
 * E961 — "Imóveis em destaque" da página 404, no cliente.
 * O Next monta o not-found.tsx da raiz em todo pedido e manda o resultado no HTML de cada página. Com a vitrine no
 * servidor, toda página do site consultava os imóveis e carregava três cartões (com preço) no próprio HTML, inclusive
 * as telas logadas. Aqui a consulta só acontece quando a 404 aparece de verdade.
 * Enquanto busca, mostra três cartões-fantasma na mesma grade (sem salto quando os destaques chegam).
 * `data-estado` (carregando → pronto | vazio): os testes esperam a vitrine assentar antes de medir.
 */
/**
 * Cartão-fantasma com as medidas do PropertyCard de hoje (E1358, padrão FF): foto 4:3, 12 px, e as seis linhas do
 * texto (selo de exemplo, tipo · local, título, disponível, total, chips) com 4 px entre elas: 161 px de texto. O
 * cartão real varia com os dados (sem selo, sem data, sem chips…); por isso o fantasma e o texto de cada destaque
 * reservam a mesma altura (ALTURA_TEXTO) e a página não salta quando os destaques chegam.
 * Lab de 1384ffd4e (09/12): o cartão ganhou caixa (borda + p-3); o fantasma usa a mesma. Com ela, o total pode
 * quebrar em 2 linhas (a 390 e a 768): a reserva passa a 179 px (161 + 18 da 2.ª linha do total).
 */
function CartaoFantasma() {
  return (
    <div aria-hidden className="flex h-full flex-col gap-3 rounded-xl border border-line bg-white p-3" data-testid="skeleton-cartao">
      <Skeleton className="aspect-[4/3] w-full rounded-xl" />
      <div className="flex min-h-[179px] flex-1 flex-col gap-1">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-[23px] w-3/4" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-7 w-1/3" />
        <Skeleton className="h-[26px] w-1/2" />
      </div>
    </div>
  );
}

const GRADE = "grid gap-6 text-left sm:grid-cols-2 sm:max-lg:[&>:nth-child(3)]:hidden lg:grid-cols-3";
/** O texto de cada cartão dos destaques ocupa pelo menos a altura do texto do cartão-fantasma (179 px). */
const ALTURA_TEXTO = "[&_[data-testid=cartao-texto]]:min-h-[179px]";

export function DestaquesDa404() {
  const { properties, loading } = useProperties("/api/properties");
  const destaques = properties.slice(0, 3);
  if (!loading && destaques.length === 0) return <span hidden data-testid="nao-encontrada-vitrine" data-estado="vazio" />;
  return (
    <section className="mt-12 w-full" aria-label="Imóveis em destaque" aria-busy={loading} data-testid="nao-encontrada-vitrine" data-estado={loading ? "carregando" : "pronto"}>
      <h2 className="mb-4 font-title text-lg font-semibold text-ink">Imóveis em destaque</h2>
      {/* Grade par: em 2 colunas (tablet) aparecem 2 destaques — um 3º esticado viraria uma foto enorme; em 1 e 3 colunas, os três. */}
      {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
      <BarraCompararDaPagina />
      {loading ? (
        // Esqueleto (decisão do Gerente, ORDEM-DUET-069): três cartões-fantasma na mesma grade, para a página não saltar
        // quando os destaques chegam.
        <div className={GRADE} data-testid="nao-encontrada-esqueleto">
          <CartaoFantasma />
          <CartaoFantasma />
          <CartaoFantasma />
        </div>
      ) : (
        <div className={`${GRADE} ${ALTURA_TEXTO}`} data-testid="nao-encontrada-destaques">
          {destaques.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}
    </section>
  );
}
