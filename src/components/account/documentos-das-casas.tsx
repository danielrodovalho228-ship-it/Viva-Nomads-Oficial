import Link from "next/link";
import { Panel } from "@/components/dashboard/primitives";
import { cn } from "@/lib/utils";
import { lerDocumentosDasCasas } from "@/lib/data/documentos-das-casas";
import { TEXTO_POR_QUE_DOCUMENTO, type EstadoDocumentoCasa } from "@/lib/documento/documentos-das-casas";

const TOM: Record<EstadoDocumentoCasa, string> = {
  falta: "bg-amber-50 text-amber-900",
  corrigir: "bg-red-50 text-red-700",
  analise: "bg-surface-2 text-muted",
  ok: "bg-green-50 text-green-800",
};

/**
 * Menu telas 5 e 12 (Documentos e verificação): o documento de cada casa, logo depois da identidade e dos contatos
 * (a lista de confiança). Quem não tem casa não vê o bloco.
 */
export async function DocumentosDasCasas() {
  const itens = await lerDocumentosDasCasas().catch(() => []);
  if (itens.length === 0) return null;
  return (
    <Panel className="mt-6" title="Documentos das casas" data-testid="documentos-das-casas">
      <ul className="divide-y divide-line">
        {itens.map((d) => (
          <li key={d.id} data-testid="documento-da-casa" data-estado={d.estado}>
            <Link href={d.href} className="flex min-h-11 items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block truncate font-medium text-ink">{d.titulo}</span>
                <span className="block text-sm text-muted">{d.detalhe}</span>
              </span>
              <span className={cn("shrink-0 rounded-full px-2 py-1 text-xs font-semibold", TOM[d.estado])}>{d.rotulo}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{TEXTO_POR_QUE_DOCUMENTO}</p>
    </Panel>
  );
}
