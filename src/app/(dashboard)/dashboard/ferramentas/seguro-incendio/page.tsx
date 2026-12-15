import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { Flame } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { CTX_SEGURO, SEGURO_EM_ESTRUTURACAO } from "@/lib/ferramentas/paginas";
import { AviseSeguro } from "./avise-seguro";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/seguro-incendio"), robots: { index: false, follow: false } };

/**
 * E1472 (1): o Seguro incêndio ganha a sua página (tela 20 dos mockups unidos), com o estado em estruturação. O título e
 * a finalidade vêm da fonte (o PageTitle lê o cartão pelo caminho).
 */
export default function SeguroIncendioPage() {
  return (
    <div data-testid="seguro-incendio">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/seguro-incendio")} subtitle={CTX_SEGURO} />
      <Panel>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700" aria-hidden>
            <Flame className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800" data-testid="seguro-incendio-estado">
              {SEGURO_EM_ESTRUTURACAO.selo}
            </span>
            <p className="mt-3 text-sm text-ink">{SEGURO_EM_ESTRUTURACAO.texto}</p>
            <p className="mt-2 text-sm text-muted">{SEGURO_EM_ESTRUTURACAO.nada}</p>
          </div>
        </div>
      </Panel>
      <AviseSeguro />
    </div>
  );
}
