import Link from "@/components/ui/link";
import { CascaConta } from "@/components/account/casca-conta";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
import { ButtonLink } from "@/components/ui/button";
import { documentosDaConta } from "@/lib/data/documentos-e-verificacao";
import { DESTINOS_DO_MAPA } from "@/lib/menu-unico/menu-unico";
import {
  MSG_CASAS_FALHA,
  NOTA_VERIFICACOES,
  ROTULO_ENVIAR_QUE_FALTA,
  SUBTITULO_DOCUMENTOS_E_VERIFICACAO,
  TITULO_DOCUMENTOS_E_VERIFICACAO,
  documentoQueFalta,
  porQuePedimos,
  type LinhaDocumentoConta,
  type TomLinha,
} from "@/lib/conta/documentos-e-verificacao";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: TITULO_DOCUMENTOS_E_VERIFICACAO, robots: { index: false } };

/**
 * Menu, tela 12 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Conta › Documentos e verificação. A identidade
 * (fonte única) e o documento de cada casa (o da prontidão, obrigatório para publicar), com o estado de cada um, o botão
 * para o primeiro que falta e o porquê. As regras e os textos moram em lib/conta/documentos-e-verificacao.ts.
 */
export default async function DocumentosEVerificacaoPage() {
  const d = await documentosDaConta();
  const enviar = d ? documentoQueFalta(d.casas) : null;
  return (
    <CascaConta ativo="documentos-e-verificacao" cabecaDoMenu titulo={TITULO_DOCUMENTOS_E_VERIFICACAO} subtitulo={SUBTITULO_DOCUMENTOS_E_VERIFICACAO}>
      {d && (
        <div className="flex flex-col gap-3">
          {/* TD-6: as linhas num cartão branco do mockup (.card com .row), como as telas do fim do menu. */}
          <CartaoDoFim testId="documentos-lista">
            <ul className="divide-y divide-divisor">
              {/* §34: a identidade só com o fornecedor contratado (chave IDENTIDADE_FORNECEDOR_CONTRATADO). */}
              {d.identidade && <Linha linha={d.identidade} testid="documentos-identidade" />}
              {d.casas.map((c, i) => (
                <Linha key={`${c.titulo}-${i}`} linha={c} testid="documentos-casa" />
              ))}
            </ul>
            {d.casasFalhou && (
              <p role="alert" className="my-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="documentos-casas-falha">
                {MSG_CASAS_FALHA}
              </p>
            )}
          </CartaoDoFim>
          <CartaoDoFim titulo="Por que pedimos" testId="documentos-por-que">
            <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{porQuePedimos(d.casas.length > 0)}</p>
            {/* E1492: esta tela são os documentos da conta e das casas; o estado das verificações é da tela 5. */}
            <p className={cn("mt-2", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>
              <Link href={DESTINOS_DO_MAPA.verificacoes} className="font-semibold text-forest underline underline-offset-2" data-testid="documentos-verificacoes">
                {NOTA_VERIFICACOES}
              </Link>
            </p>
          </CartaoDoFim>
          {/* TD-3: o botão das telas do menu (variante "fim", o .btn do mockup). */}
          {enviar && (
            <ButtonLink href={enviar} variant="fim" className="w-full" data-testid="documentos-enviar">
              {ROTULO_ENVIAR_QUE_FALTA}
            </ButtonLink>
          )}
        </div>
      )}
    </CascaConta>
  );
}

/**
 * A pílula do estado (CD-6, veredito da Pista 4): a .pill do mockup, sem ícone, 11,5 px, borda de 1,5 px (contínua na
 * confirmada, tracejada nas outras), com o fundo e a borda do mockup. A mesma da tela 5 (#4777). Três valores do mockup
 * ficam nas travas da casa, para decisão do Gerente: o peso 700 (Prompt 45: só 400 e 600), o espaço de 2 × 10 px (grade
 * de 4 px) e as tintas #0B5136 e #0A5C63 (MU-7 e MU-10: só no Button e no VoltarPainel).
 */
const PILULA = "inline-block shrink-0 rounded-full border-[1.5px] px-3 py-1 text-[11.5px] font-semibold";
const TOM_DA_PILULA: Record<TomLinha, string> = {
  ok: "border-solid border-[#9fd3ae] bg-[#eefaf1] text-forest",
  atencao: "border-dashed border-[#e5c07b] bg-[#fdf6e3] text-amber-800",
  neutro: cn("border-dashed border-[#7ba7ad]", COR_DO_FIM.apoio),
};

function Linha({ linha, testid }: { linha: LinhaDocumentoConta; testid: string }) {
  return (
    <li className="py-3" data-testid={testid} data-tom={linha.tom}>
      <div className="flex min-h-11 items-center gap-3">
        {/* TD-2: a letra e as tintas do mockup (.row b e .row span), pelas classes únicas das telas do menu. */}
        <div className="min-w-0 flex-1">
          <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{linha.titulo}</span>
          <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{linha.detalhe}</span>
        </div>
        <span className={cn(PILULA, TOM_DA_PILULA[linha.tom])} data-testid={`${testid}-estado`}>{linha.estado}</span>
      </div>
      {/* TD-5: a casa não repete o botão de baixo; só a identidade (vencida, simulada) tem o caminho na linha. */}
      {linha.href && !linha.casa && linha.tom !== "ok" && (
        <Link href={linha.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-2" data-testid={`${testid}-resolver`}>
          Confirmar
        </Link>
      )}
    </li>
  );
}
