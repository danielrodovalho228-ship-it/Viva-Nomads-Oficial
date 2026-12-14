import Link from "next/link";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { CascaConta } from "@/components/account/casca-conta";
import { Panel } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { documentosDaConta } from "@/lib/data/documentos-e-verificacao";
import {
  MSG_CASAS_FALHA,
  ROTULO_ENVIAR_QUE_FALTA,
  SUBTITULO_DOCUMENTOS_E_VERIFICACAO,
  TITULO_DOCUMENTOS_E_VERIFICACAO,
  documentoQueFalta,
  porQuePedimos,
  type LinhaDocumentoConta,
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
    <CascaConta ativo="seguranca" titulo={TITULO_DOCUMENTOS_E_VERIFICACAO} subtitulo={SUBTITULO_DOCUMENTOS_E_VERIFICACAO}>
      {d && (
        <>
          <Panel className="mt-6">
            <ul className="divide-y divide-sage-200">
              <Linha linha={d.identidade} testid="documentos-identidade" />
              {d.casas.map((c, i) => (
                <Linha key={`${c.titulo}-${i}`} linha={c} testid="documentos-casa" />
              ))}
            </ul>
            {d.casasFalhou && (
              <p role="alert" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="documentos-casas-falha">
                {MSG_CASAS_FALHA}
              </p>
            )}
          </Panel>
          <section className="mt-6 rounded-xl border border-sage-200 bg-surface-2 p-4" data-testid="documentos-por-que" aria-labelledby="documentos-por-que-titulo">
            <h2 id="documentos-por-que-titulo" className="text-sm font-semibold text-ink">
              Por que pedimos
            </h2>
            <p className="mt-1 text-sm text-muted">{porQuePedimos(d.casas.length > 0)}</p>
          </section>
          {enviar && (
            <ButtonLink href={enviar} className="mt-6 w-full sm:w-auto" data-testid="documentos-enviar">
              {ROTULO_ENVIAR_QUE_FALTA}
            </ButtonLink>
          )}
        </>
      )}
    </CascaConta>
  );
}

function Linha({ linha, testid }: { linha: LinhaDocumentoConta; testid: string }) {
  const Icone = linha.tom === "ok" ? CheckCircle2 : linha.tom === "atencao" ? Circle : Clock;
  return (
    <li className="py-3" data-testid={testid} data-tom={linha.tom}>
      <div className="flex min-h-11 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{linha.titulo}</p>
          <p className="mt-1 text-xs text-muted">{linha.detalhe}</p>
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
      {linha.href && linha.tom !== "ok" && (
        <Link href={linha.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-2" data-testid={`${testid}-resolver`}>
          {linha.titulo.startsWith("Documento:") ? (linha.estado === "Envie de novo" ? "Enviar de novo" : "Enviar") : "Confirmar"}
        </Link>
      )}
    </li>
  );
}
