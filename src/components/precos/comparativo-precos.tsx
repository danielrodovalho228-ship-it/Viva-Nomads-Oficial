import Link from "@/components/ui/link";
import { Check, Scale } from "lucide-react";
import { COMPARE_ALUGUEL, COMPARE_CONTRATO, COMPARE_MESES, COMPARE_RODAPE, DIFERENCIAIS_VIVA, EXEMPLO_TAXA_VIVA, linhasPublicas, type LinhaCompare } from "@/config/compare-precos";
import { reaisInteiros } from "@/config/planos";
import { pctTexto } from "@/lib/cobranca/regra";
import { cartoesCompare, type CartaoCompare } from "@/lib/precos-pagina";
import { PRECOS_VISIVEL } from "@/config/precos-visivel";

/**
 * "Compare" — regra única de 12% × o que o mercado cobra. Números só de
 * config/compare-precos.ts; cada linha exibida tem fonte e data conferidas.
 */

function dataBR(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

const aprox = (p: number) => `≈ ${pctTexto(p)}`;

function Fonte({ l }: { l: Pick<LinhaCompare, "fonte" | "conferidoEm"> | CartaoCompare }) {
  if (!l.fonte || !l.conferidoEm) return null;
  const interna = l.fonte.url.startsWith("/");
  return (
    <>
      {interna ? (
        <Link href={l.fonte.url} className="underline">{l.fonte.nome}</Link>
      ) : (
        <a href={l.fonte.url} target="_blank" rel="noopener noreferrer" className="underline">{l.fonte.nome}</a>
      )}
      {`, conferido em ${dataBR(l.conferidoEm)}`}
    </>
  );
}

/** `semMoldura` (H17, /para-proprietarios): a versão curta sem a caixa à volta, para uma secção própria em largura total. */
export function ComparativoPrecos({ variante = "completo", semMoldura = false }: { variante?: "completo" | "curto"; semMoldura?: boolean }) {
  const linhas = linhasPublicas();
  const airbnb = linhas.find((l) => l.id === "airbnb");
  const quintoandar = linhas.find((l) => l.id === "quintoandar");

  if (variante === "curto") {
    return (
      <div className={semMoldura ? "text-ink" : "rounded-xl border border-sage-200 bg-white p-4 text-ink"}>
        <p className="flex items-center gap-2 font-title text-lg font-semibold">
          <Scale className="h-5 w-5 text-forest" aria-hidden /> Quanto você paga
        </p>
        <p className="mt-2 text-sm text-muted">
          {`Contrato de ${COMPARE_MESES} meses a ${reaisInteiros(COMPARE_ALUGUEL)} por mês (${reaisInteiros(COMPARE_CONTRATO)} no contrato):`}
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 text-center sm:grid-cols-3" data-testid="comparativo-curto">
          <div className="rounded-xl bg-sage-100 p-3">
            <p className="text-xs text-muted">Viva Nomads (contrato de 3 meses)</p>
            {/* ORDEM-1786 P3: o exemplo exato (faixa dos 12%), em reais e com o momento da cobrança — sem "≈". */}
            <p className="font-title text-2xl font-semibold text-forest">{EXEMPLO_TAXA_VIVA.pct}</p>
            <p className="text-xs text-muted" data-testid="exemplo-taxa-viva">{EXEMPLO_TAXA_VIVA.texto}</p>
          </div>
          {airbnb && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs text-muted">Airbnb (taxa sobre o período)</p>
              <p className="font-title text-2xl font-semibold text-ink">{aprox(airbnb.pct ?? 0)}</p>
              <p className="text-xs text-muted">do total pago</p>
            </div>
          )}
          {quintoandar && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs text-muted">QuintoAndar (contrato de 30 meses)</p>
              <p className="font-title text-2xl font-semibold text-ink">{aprox(quintoandar.pct ?? 0)}</p>
              <p className="text-xs text-muted">do total pago, referência</p>
            </div>
          )}
        </div>
        {/* E563: o link para a página de preços só com a chave ligada. */}
        {PRECOS_VISIVEL && (
          <p className="mt-3 text-sm">
            <Link href="/precos#compare" className="alvo-toque web-only font-medium text-forest underline">
              Ver a comparação completa
            </Link>
          </p>
        )}
        <p className="mt-3 text-xs text-muted">{COMPARE_RODAPE}</p>
      </div>
    );
  }

  // Completo (/precos, prompt 13): 4 cartões — Viva, Airbnb, Booking.com e anúncio por conta própria.
  // Percentual só com fonte e data; sem fonte, nada de número.
  const cartoes = cartoesCompare();
  return (
    <section id="compare" className="rounded-xl border border-line bg-white p-4 sm:p-8" aria-labelledby="compare-titulo">
      <h2 id="compare-titulo" className="font-title text-2xl font-semibold text-ink">
        Compare
      </h2>
      <p className="mt-1 text-sm text-muted">
        {`Contrato de ${COMPARE_MESES} meses a ${reaisInteiros(COMPARE_ALUGUEL)} por mês (${reaisInteiros(COMPARE_CONTRATO)} no total).`} Os percentuais são sobre o total pago pelo morador, no formato típico de cada empresa.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="comparativo-linhas">
        {cartoes.map((l) => (
          <li
            key={l.id}
            data-compare={l.id}
            className={l.id === "viva" ? "flex flex-col rounded-xl border border-forest bg-sage-100 p-4" : "flex flex-col rounded-xl border border-line bg-surface-2 p-4"}
          >
            <p className="text-sm font-semibold text-ink">{l.nome}</p>
            <p className="mt-1 font-title text-2xl font-semibold text-ink" data-testid="compare-numero">
              {l.pct !== null ? aprox(l.pct) : l.id === "booking" ? "Varia por contrato" : "Sem taxa, mais trabalho"}
            </p>
            <p className="mt-1 flex-1 text-sm text-muted">{l.regra}</p>
            {l.fonte && (
              <p className="mt-2 text-xs text-muted" data-testid="compare-fonte">
                Fonte: <Fonte l={l} />
              </p>
            )}
          </li>
        ))}
      </ul>
      <h3 className="mt-8 font-title text-lg font-semibold text-ink">O que a Viva entrega além do preço</h3>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="diferenciais-viva">
        {DIFERENCIAIS_VIVA.map((d) => (
          <li key={d} className="flex items-start gap-2 text-sm text-ink">
            <Check className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden /> {d}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">{COMPARE_RODAPE}</p>
    </section>
  );
}
