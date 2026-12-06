"use client";

import { Sparkles } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { BOTAO_CONFIRMAR_LIDOS, MARCA_LIDO, MARCA_SUGESTAO_LIDA, listaDosLidos, type CampoLido } from "@/lib/anuncio/lidos-das-fotos";

/**
 * E1355 (ORDEM-DUET-2032): o toque da etapa. Mostra o que a IA leu das fotos e ainda não foi confirmado ("Lido das suas
 * fotos: Quartos, Banheiros e Pessoas.") e UM botão, "Confirmar estes dados", que confirma todos os campos lidos da etapa.
 * Mexer num campo também o confirma (sai da lista). Título e descrição são sugestão: "Sugestão lida das suas fotos".
 * Sem nada por confirmar, não aparece.
 */
export function ConfirmarLidos({ campos, onConfirmar }: { campos: readonly CampoLido[]; onConfirmar: () => void }) {
  if (!campos.length) return null;
  const sugestao = campos.every((c) => c === "titulo" || c === "descricao");
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-champagne/15 px-3 py-3 text-sm text-forest sm:flex-row sm:items-center sm:justify-between" data-testid="confirmar-lidos">
      <p className="flex items-start gap-2">
        <Sparkles className="mt-1 h-4 w-4 shrink-0" aria-hidden />
        <span>
          {`${sugestao ? MARCA_SUGESTAO_LIDA : MARCA_LIDO}: ${listaDosLidos(campos)}.`}
          {/* PROPOSTA DE TEXTO (E1355) */}
          <span className="block text-xs text-muted">Confira. Se algo estiver errado, corrija o campo.</span>
        </span>
      </p>
      <button type="button" onClick={onConfirmar} className={buttonClasses({ variant: "secondary", className: "shrink-0" })} data-testid="confirmar-lidos-botao">
        {BOTAO_CONFIRMAR_LIDOS}
      </button>
    </div>
  );
}
