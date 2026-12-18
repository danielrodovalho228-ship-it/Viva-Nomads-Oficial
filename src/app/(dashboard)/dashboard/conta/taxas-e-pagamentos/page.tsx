import Link from "@/components/ui/link";
import { CascaConta } from "@/components/account/casca-conta";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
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
import { NOTA_MORADOR } from "@/lib/conta/tela-pagamentos";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: TITULO_TAXAS_E_PAGAMENTOS, robots: { index: false } };

/**
 * Menu, tela 10 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Conta › Taxas e pagamentos. O plano (anunciar
 * é grátis; a taxa de hoje pela regra única), como a taxa é paga, os recebimentos, a última taxa, os recibos e o extrato.
 * As regras e os textos moram em lib/conta/taxas-e-pagamentos.ts; a leitura, em lib/data/taxas-e-pagamentos.ts.
 * Curas CD-1 a CD-5 da Pista 4: a cabeça do mockup (cabecaDoMenu), os cartões, a letra e o botão das telas do menu.
 */
export default async function TaxasEPagamentosPage() {
  const d = await taxasDaConta();
  return (
    <CascaConta ativo="taxas-e-pagamentos" cabecaDoMenu titulo={TITULO_TAXAS_E_PAGAMENTOS} subtitulo={SUBTITULO_TAXAS_E_PAGAMENTOS}>
      {d && (
        <div className="flex flex-col gap-3">
          <CartaoDoFim titulo="Seu plano" testId="taxas-plano">
            <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>
              {INTRO_PLANO}
              {d.dono && d.faixa && (
                <>
                  {" "}Sua faixa hoje: <b className={COR_DO_FIM.tinta} data-testid="taxas-faixa">{d.faixa.taxa}</b> ({d.faixa.linha}).
                </>
              )}
            </p>
            {d.dono && d.taxaFalhou && (
              <p role="alert" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="taxas-faixa-falha">
                {MSG_TAXA_FALHA}
              </p>
            )}
          </CartaoDoFim>

          {d.dono ? (
            <>
              <CartaoDoFim testId="taxas-linhas">
                <ul className="divide-y divide-divisor">
                  <Linha testid="taxas-pagamento-da-taxa" titulo={PAGAMENTO_DA_TAXA.titulo} detalhe={PAGAMENTO_DA_TAXA.detalhe} />
                  {d.recebimentos && (
                    <Linha
                      testid="taxas-recebimentos"
                      titulo="Recebimentos"
                      detalhe={d.recebimentos.detalhe}
                      tom={d.recebimentos.tom}
                      href={d.recebimentos.href}
                      acao={d.recebimentos.tom === "atencao" ? "Cadastrar" : "Ver"}
                    />
                  )}
                  <Linha
                    testid="taxas-ultima"
                    titulo="Última taxa"
                    detalhe={d.ultimaFalhou ? MSG_ULTIMA_FALHA : d.ultima ? `contrato ${d.ultima.contrato}` : SEM_TAXA_AINDA}
                    valor={d.ultima?.valor}
                  />
                </ul>
              </CartaoDoFim>
              {HREF_RECIBOS && (
                <CartaoDoFim testId="taxas-recibos">
                  <Link href={HREF_RECIBOS} className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>
                    {NOTA_RECIBOS}
                  </Link>
                </CartaoDoFim>
              )}
              {HREF_EXTRATO && (
                <ButtonLink href={HREF_EXTRATO} variant="fim" className="w-full" data-testid="taxas-extrato">
                  {ROTULO_EXTRATO}
                </ButtonLink>
              )}
            </>
          ) : (
            <CartaoDoFim testId="taxas-morador">
              <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{NOTA_MORADOR}</p>
              <Link href={HREF_RECEBIMENTOS} className={cn("mt-1 inline-flex min-h-11 items-center", COR_DO_FIM.tinta, LETRA_DO_FIM.valor)}>
                Ver os pagamentos ›
              </Link>
            </CartaoDoFim>
          )}
        </div>
      )}
    </CascaConta>
  );
}

/** Uma linha do cartão como a do mockup (.row): o nome e o apoio à esquerda; o valor ou "Ver ›" à direita. */
function Linha({
  testid,
  titulo,
  detalhe,
  tom = "neutro",
  href,
  acao,
  valor,
}: {
  testid: string;
  titulo: string;
  detalhe: string;
  tom?: TomLinhaTaxas;
  href?: string;
  acao?: string;
  valor?: string;
}) {
  return (
    <li className="flex min-h-12 items-center gap-3 py-3" data-testid={testid} data-tom={tom}>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{titulo}</span>
        <span className={cn("block break-words", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{detalhe}</span>
      </span>
      {valor && (
        <span className={cn("shrink-0", COR_DO_FIM.tinta, LETRA_DO_FIM.valor)} data-testid={`${testid}-valor`}>
          {valor}
        </span>
      )}
      {href && acao && (
        <Link
          href={href}
          className={cn("inline-flex min-h-11 shrink-0 items-center", LETRA_DO_FIM.valor, tom === "atencao" ? "text-amber-800" : COR_DO_FIM.tinta)}
          data-testid={`${testid}-ver`}
        >
          {acao} ›
        </Link>
      )}
    </li>
  );
}
