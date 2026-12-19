import Link from "@/components/ui/link";
import { CascaConta } from "@/components/account/casca-conta";
import { ButtonLink } from "@/components/ui/button";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
import { dadosFiscaisDaConta } from "@/lib/data/tela-dados-fiscais";
import { resolveInitialMode } from "@/lib/data/mode-actions";
import {
  HREF_EDITAR_DADOS_FISCAIS,
  LEGENDA_DADOS_FISCAIS,
  MSG_DADOS_FISCAIS_FALHA,
  ROTULO_EDITAR_DADOS_FISCAIS,
  TEXTO_DO_RECIBO,
  TITULO_DADOS_FISCAIS,
  linhasDosDadosFiscais,
  papelFiscalDoModo,
  type LinhaDadoFiscal,
} from "@/lib/conta/tela-dados-fiscais";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: TITULO_DADOS_FISCAIS, robots: { index: false } };

/**
 * Menu, tela 13 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Conta › Dados fiscais. O tipo, o documento
 * mascarado e o endereço que sai no recibo, o cartão "O recibo de aluguel" e o caminho para editar. A tela só lê; o
 * formulário do documento continua em Meus dados (#documento). As regras e os textos moram em
 * lib/conta/tela-dados-fiscais.ts; a leitura, em lib/data/tela-dados-fiscais.ts. CD-7: a apoio do Tipo segue o modo da
 * sessão no servidor (o mesmo da casca); se a leitura do modo falhar, vale a do morador.
 */
export default async function DadosFiscaisPage() {
  const [d, modo] = await Promise.all([dadosFiscaisDaConta(), resolveInitialMode().catch(() => null)]);
  return (
    <CascaConta ativo="dados-fiscais" cabecaDoMenu titulo={TITULO_DADOS_FISCAIS} subtitulo={LEGENDA_DADOS_FISCAIS}>
      {d && (
        <div className="mt-6 flex flex-col gap-3 pb-8">
          {d.falhou ? (
            <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="dados-fiscais-falha">
              {MSG_DADOS_FISCAIS_FALHA}
            </p>
          ) : (
            <CartaoDoFim testId="dados-fiscais-lista">
              <ul className="divide-y divide-divisor">
                {linhasDosDadosFiscais(d.perfil, papelFiscalDoModo(modo)).map((l) => (
                  <Linha key={l.id} linha={l} />
                ))}
              </ul>
            </CartaoDoFim>
          )}
          <CartaoDoFim titulo="O recibo de aluguel" testId="dados-fiscais-recibo">
            <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{TEXTO_DO_RECIBO}</p>
          </CartaoDoFim>
          <ButtonLink href={HREF_EDITAR_DADOS_FISCAIS} variant="fim" className="w-full" data-testid="dados-fiscais-editar">
            {ROTULO_EDITAR_DADOS_FISCAIS}
          </ButtonLink>
        </div>
      )}
    </CascaConta>
  );
}

function Linha({ linha }: { linha: LinhaDadoFiscal }) {
  const testid = `dados-fiscais-${linha.id}`;
  return (
    <li className="flex min-h-12 items-center gap-3 py-3" data-testid={testid} data-tom={linha.tom}>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{linha.rotulo}</span>
        <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{linha.apoio}</span>
      </span>
      {linha.valor &&
        (linha.href ? (
          <Link href={linha.href} className={cn("shrink-0 text-amber-800", LETRA_DO_FIM.valor)} data-testid={`${testid}-valor`}>
            {linha.valor} ›
          </Link>
        ) : (
          <span className={cn("shrink-0", COR_DO_FIM.tinta, LETRA_DO_FIM.valor)} data-testid={`${testid}-valor`}>
            {linha.valor}
          </span>
        ))}
    </li>
  );
}
