import Link from "next/link";
import { CascaConta } from "@/components/account/casca-conta";
import { Panel } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { taxasDaConta } from "@/lib/data/taxas-e-pagamentos";
import {
  HREF_EXTRATO,
  HREF_RECEBIMENTOS,
  HREF_RECIBOS,
  INTRO_PLANO,
  MSG_TAXA_FALHA,
  MSG_ULTIMA_FALHA,
  NOTA_RECIBOS,
  PAGAMENTO_DA_TAXA,
  ROTULO_EXTRATO,
  SEM_TAXA_AINDA,
  SUBTITULO_TAXAS_E_PAGAMENTOS,
  TITULO_TAXAS_E_PAGAMENTOS,
  type TomLinhaTaxas,
} from "@/lib/conta/taxas-e-pagamentos";
import { BASE_DA_TAXA } from "@/lib/cobranca/bolso";
import { FRASE_ESCADA_TAXAS } from "@/config/textos-regulados";
import { NOTA_MORADOR } from "@/lib/conta/tela-pagamentos";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: TITULO_TAXAS_E_PAGAMENTOS, robots: { index: false } };

/**
 * Menu, tela 10 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Conta › Taxas e pagamentos. O plano (anunciar
 * é grátis; a taxa de hoje pela regra única), como a taxa é paga, os recebimentos, a última taxa, os recibos e o extrato.
 * As regras e os textos moram em lib/conta/taxas-e-pagamentos.ts; a leitura, em lib/data/taxas-e-pagamentos.ts.
 */
export default async function TaxasEPagamentosPage() {
  const d = await taxasDaConta();
  return (
    <CascaConta ativo="pagamentos" titulo={TITULO_TAXAS_E_PAGAMENTOS} subtitulo={SUBTITULO_TAXAS_E_PAGAMENTOS}>
      {d && (
        <>
          <Panel className="mt-6" data-testid="taxas-plano">
            <h2 className="font-title text-xl font-semibold text-ink">Seu plano</h2>
            <p className="mt-2 text-sm text-ink">{INTRO_PLANO}</p>
            <p className="mt-1 text-sm text-muted">{BASE_DA_TAXA}</p>
            {d.dono && d.faixa && (
              <p className="mt-3 text-sm text-ink" data-testid="taxas-faixa">
                Sua faixa hoje: <span className="font-title text-2xl font-semibold text-forest">{d.faixa.taxa}</span> ({d.faixa.linha}).
              </p>
            )}
            {d.dono && d.taxaFalhou && (
              <p role="alert" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="taxas-faixa-falha">
                {MSG_TAXA_FALHA}
              </p>
            )}
            <p className="mt-3 text-xs text-muted">{FRASE_ESCADA_TAXAS}</p>
          </Panel>

          {d.dono ? (
            <>
              <Panel className="mt-6">
                <ul className="divide-y divide-sage-200">
                  <Linha testid="taxas-pagamento-da-taxa" titulo={PAGAMENTO_DA_TAXA.titulo} detalhe={PAGAMENTO_DA_TAXA.detalhe} />
                  {d.recebimentos && (
                    <Linha
                      testid="taxas-recebimentos"
                      titulo="Recebimentos"
                      detalhe={d.recebimentos.detalhe}
                      estado={d.recebimentos.estado}
                      tom={d.recebimentos.tom}
                      href={d.recebimentos.href}
                    />
                  )}
                  <Linha
                    testid="taxas-ultima"
                    titulo="Última taxa"
                    detalhe={d.ultimaFalhou ? MSG_ULTIMA_FALHA : d.ultima ? `contrato ${d.ultima.contrato}` : SEM_TAXA_AINDA}
                    valor={d.ultima?.valor}
                  />
                </ul>
              </Panel>
              {HREF_RECIBOS && (
                <p className="mt-4 text-sm text-muted" data-testid="taxas-recibos">
                  <Link href={HREF_RECIBOS} className="font-semibold text-forest underline underline-offset-2">
                    {NOTA_RECIBOS}
                  </Link>
                </p>
              )}
              {HREF_EXTRATO && (
                <ButtonLink href={HREF_EXTRATO} variant="secondary" className="mt-6 w-full sm:w-auto" data-testid="taxas-extrato">
                  {ROTULO_EXTRATO}
                </ButtonLink>
              )}
            </>
          ) : (
            <section className="mt-6 rounded-xl border border-sage-200 bg-surface-2 p-4" data-testid="taxas-morador">
              <p className="text-sm text-ink">{NOTA_MORADOR}</p>
              <Link href={HREF_RECEBIMENTOS} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-2">
                Ver os pagamentos
              </Link>
            </section>
          )}
        </>
      )}
    </CascaConta>
  );
}

function Linha({
  testid,
  titulo,
  detalhe,
  estado,
  tom = "neutro",
  href,
  valor,
}: {
  testid: string;
  titulo: string;
  detalhe: string;
  estado?: string;
  tom?: TomLinhaTaxas;
  href?: string;
  valor?: string;
}) {
  return (
    <li className="py-3" data-testid={testid} data-tom={tom}>
      <div className="flex min-h-11 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{titulo}</p>
          <p className="mt-1 break-words text-xs text-muted">{detalhe}</p>
        </div>
        {valor && (
          <span className="shrink-0 font-title text-lg font-semibold text-ink" data-testid={`${testid}-valor`}>
            {valor}
          </span>
        )}
        {estado && (
          <span
            className={cn(
              "inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold",
              tom === "ok" ? "bg-sage-100 text-forest" : tom === "atencao" ? "bg-amber-50 text-amber-800" : "bg-surface-2 text-muted",
            )}
            data-testid={`${testid}-estado`}
          >
            {estado}
          </span>
        )}
      </div>
      {href && (
        <Link href={href} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-2" data-testid={`${testid}-ver`}>
          Ver
        </Link>
      )}
    </li>
  );
}
