import Link from "next/link";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { minhasVerificacoes } from "@/lib/data/minhas-verificacoes";
import {
  HREF_DOCUMENTOS_DA_CONTA,
  HREF_VER_CONTA,
  NOTA_DOCUMENTOS,
  ROTULO_VER_CONTA,
  TITULO_MINHAS_VERIFICACOES,
  type LinhaVerif,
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
    <TelaDoFim titulo={TITULO_MINHAS_VERIFICACOES} testId="tela-verificacoes">
      {v && (
        <>
          <CartaoDoFim testId="verificacoes-lista">
            <ul className="divide-y divide-divisor">
              <Linha linha={v.identidade} testid="verificacoes-identidade" />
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
                {NOTA_DOCUMENTOS}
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

function Linha({ linha, testid }: { linha: LinhaVerif; testid: string }) {
  const Icone = linha.tom === "ok" ? CheckCircle2 : linha.tom === "atencao" ? Circle : Clock;
  return (
    <li className="py-3" data-testid={testid} data-tom={linha.tom}>
      <div className="flex min-h-11 items-center gap-3">
        <div className="min-w-0 flex-1">
          <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{linha.titulo}</span>
          <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{linha.detalhe}</span>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold",
            linha.tom === "ok" ? "bg-sage-100 text-forest" : linha.tom === "atencao" ? "bg-amber-50 text-amber-800" : "bg-surface-2 text-muted",
          )}
          data-testid={`${testid}-estado`}
        >
          <Icone className="h-3.5 w-3.5" aria-hidden />
          {linha.estado}
        </span>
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
