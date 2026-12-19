import Link from "@/components/ui/link";
import { ButtonLink } from "@/components/ui/button";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { minhasVerificacoes } from "@/lib/data/minhas-verificacoes";
import {
  HREF_DOCUMENTOS_DA_CONTA,
  HREF_VER_CONTA,
  ROTULO_VER_CONTA,
  SUBTITULO_MINHAS_VERIFICACOES,
  TITULO_MINHAS_VERIFICACOES,
  notaDocumentos,
  type LinhaVerif,
  type TomVerif,
} from "@/lib/verificacoes/minhas-verificacoes";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: TITULO_MINHAS_VERIFICACOES, robots: { index: false } };

/**
 * Menu, tela 5 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Ferramentas do morador › As minhas
 * verificações. A identidade, o telefone e o e-mail com o estado de cada um, a validade da identidade, o "Para que
 * serve" e "Ver a minha conta". O "← Voltar" é o da casca do painel, na letra do mockup (voltarDoFim). As regras e os
 * textos moram em lib/verificacoes/minhas-verificacoes.ts; a leitura, em lib/data/minhas-verificacoes.ts.
 */
export default async function MinhasVerificacoesPage() {
  const v = await minhasVerificacoes();
  return (
    <TelaDoFim titulo={TITULO_MINHAS_VERIFICACOES} subtitulo={SUBTITULO_MINHAS_VERIFICACOES} testId="tela-verificacoes">
      {v && (
        <>
          <CartaoDoFim testId="verificacoes-lista">
            <ul className="divide-y divide-divisor">
              {/* Item 54 (c): a identidade só com a chave §34 (IDENTIDADE_FORNECEDOR_CONTRATADO), como em Documentos. */}
              {v.identidade && <Linha linha={v.identidade} testid="verificacoes-identidade" />}
              <Linha linha={v.telefone} testid="verificacoes-telefone" />
              <Linha linha={v.email} testid="verificacoes-email" />
              {v.validade && (
                <li className="flex min-h-11 items-center gap-3 py-3" data-testid="verificacoes-validade">
                  <div className="min-w-0 flex-1">
                    <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{v.validade.titulo}</span>
                    <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{v.validade.detalhe}</span>
                  </div>
                  <span className={cn("shrink-0", COR_DO_FIM.tinta, LETRA_DO_FIM.valor)} data-testid="verificacoes-validade-valor">
                    {v.validade.valor}
                  </span>
                </li>
              )}
            </ul>
          </CartaoDoFim>
          <CartaoDoFim titulo="Para que serve" testId="verificacoes-para-que">
            <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{v.paraQueServe}</p>
            {/* E1492: esta tela é o estado das verificações; os documentos da conta e das casas são da tela 12. */}
            <p className={cn("mt-2", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>
              <Link href={HREF_DOCUMENTOS_DA_CONTA} className="font-semibold text-forest underline underline-offset-2" data-testid="verificacoes-documentos">
                {notaDocumentos(v.dono)}
              </Link>
            </p>
          </CartaoDoFim>
        </>
      )}
      <ButtonLink href={HREF_VER_CONTA} variant="fim" className="w-full" data-testid="verificacoes-ver-conta">
        {ROTULO_VER_CONTA}
      </ButtonLink>
    </TelaDoFim>
  );
}

/**
 * A pílula do estado (CD-6, veredito da Pista 4): a .pill do mockup, sem ícone, 11,5 px, borda de 1,5 px (contínua na
 * confirmada, tracejada nas outras), com o fundo e a borda do mockup. Três valores do mockup ficam nas travas da casa,
 * para decisão do Gerente: o peso 700 (Prompt 45: só 400 e 600), o espaço de 2 × 10 px (grade de 4 px) e as tintas
 * #0B5136 e #0A5C63 (MU-7 e MU-10: só no Button e no VoltarPainel).
 */
const PILULA = "inline-block shrink-0 rounded-full border-[1.5px] px-3 py-1 text-[11.5px] font-semibold";
const TOM_DA_PILULA: Record<TomVerif, string> = {
  ok: "border-solid border-[#9fd3ae] bg-[#eefaf1] text-forest",
  atencao: "border-dashed border-[#e5c07b] bg-[#fdf6e3] text-amber-800",
  neutro: cn("border-dashed border-[#7ba7ad]", COR_DO_FIM.apoio),
};

function Linha({ linha, testid }: { linha: LinhaVerif; testid: string }) {
  return (
    <li className="py-3" data-testid={testid} data-tom={linha.tom}>
      <div className="flex min-h-11 items-center gap-3">
        <div className="min-w-0 flex-1">
          <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{linha.titulo}</span>
          <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{linha.detalhe}</span>
        </div>
        <span className={cn(PILULA, TOM_DA_PILULA[linha.tom])} data-testid={`${testid}-estado`}>{linha.estado}</span>
      </div>
      {/* "Onde se resolve" (a legenda do mockup): o caminho de cada coisa por fazer, na própria linha. */}
      {linha.href && (
        <Link href={linha.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-2" data-testid={`${testid}-resolver`}>
          {linha.titulo === "Identidade" ? "Confirmar" : linha.titulo === "Telefone" ? "Confirmar o telefone" : "Ver o e-mail"}
        </Link>
      )}
    </li>
  );
}
