"use client";

import { AlertTriangle } from "lucide-react";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { TEXTO_COERENCIA_CONFIRMADA, TEXTO_CONFIRMAR_COERENCIA, avisoCoerenciaPartes, type VereditoCoerencia } from "@/lib/fotos/coerencia";

/**
 * E1436 — o aviso da etapa Fotos quando o conjunto parece de mais de um imóvel: nomeia as fotos suspeitas e pede a
 * confirmação do dono (a mesma peça de confirmação na página do "é do imóvel?"). Coerente: nada. Já confirmado: a
 * frase de que o dono confirmou (o aviso sai). Fica junto da grelha (W-1): é o que a publicação vai pedir.
 */
export function AvisoCoerencia({
  veredito,
  confirmadoEm,
  onConfirmar,
  erro,
}: {
  veredito: VereditoCoerencia | null | undefined;
  confirmadoEm: string | null | undefined;
  onConfirmar: () => unknown;
  erro?: string | null;
}) {
  const partes = avisoCoerenciaPartes(veredito);
  if (!partes) return null;
  if (confirmadoEm) {
    return (
      <p className="mt-3 text-sm text-muted" data-testid="coerencia-confirmada">
        {TEXTO_COERENCIA_CONFIRMADA}
      </p>
    );
  }
  return (
    <div role="alert" className="mt-3 flex gap-3 rounded-lg border border-red-600 bg-red-50 p-3 text-sm text-red-800" data-testid="aviso-coerencia" data-suspeitas={veredito?.suspeitas.join(",")}>
      <AlertTriangle className="mt-1 h-4 w-4 shrink-0" aria-hidden />
      <div>
        <p>
          <strong>{partes.titulo}</strong> {partes.texto}
        </p>
        <span className="mt-2 flex flex-wrap items-start gap-2">
          <ConfirmarNaPagina aviso={TEXTO_CONFIRMAR_COERENCIA} confirmar="Confirmo, são do mesmo imóvel" onConfirmar={onConfirmar} size="sm" variant="ghost" testid="coerencia-confirmar">
            {partes.botao}
          </ConfirmarNaPagina>
        </span>
        {erro && (
          <p className="mt-2 font-semibold" data-testid="coerencia-erro">
            {erro}
          </p>
        )}
      </div>
    </div>
  );
}
