"use client";

import { useEstadoIdentidade } from "@/lib/identidade/use-estado-identidade";
import { IDENTIDADE_OPCIONAL, ROTULO_SITUACAO_IDENTIDADE } from "@/lib/identidade/situacao";

/**
 * E1324 (PR 2, W-4): a identidade não é condição para publicar. A MESMA frase e a MESMA situação no Passo 1 e na revisão:
 * a frase é a constante; a situação (quatro estados) vem decidida do servidor (/api/caf/status → situacaoIdentidadeDoServidor)
 * — aqui só se mostra o rótulo, nunca se calcula.
 */
export function IdentidadeOpcional() {
  const { situacao, indisponivel } = useEstadoIdentidade();
  const chave = situacao?.situacao ?? null;
  return (
    <div className="text-sm" data-testid="identidade-opcional">
      <p className="text-ink">{IDENTIDADE_OPCIONAL}</p>
      {/* PROPOSTA DE TEXTO: "Situação:" e as duas linhas de espera. */}
      <p className="mt-1 text-xs text-muted" data-testid="identidade-situacao" data-situacao={chave ?? ""}>
        Situação: {chave ? ROTULO_SITUACAO_IDENTIDADE[chave] : indisponivel ? "não deu para conferir agora" : "conferindo…"}
      </p>
    </div>
  );
}
