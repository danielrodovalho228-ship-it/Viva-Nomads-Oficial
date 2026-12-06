"use client";

import { Sparkles } from "lucide-react";
import { TIPOS_ASSISTENTE } from "@/lib/anuncio/assistente-telas";
import { useEstadoIdentidade } from "@/lib/identidade/use-estado-identidade";
import { ESTADO_IDENTIDADE } from "@/lib/prototipos/cadastro/textos";
import { TipoVista } from "@/components/cadastro-v2/etapa-tipo";

/**
 * Passo 1 do assistente. E1328 (Cadastro v2, etapa D): o desenho aprovado (capturas passo-01-*), a mesma vista do
 * protótipo (TipoVista) — os nove tipos em linhas grandes, à vista (saiu o botão que abria os outros seis da grade de três, E607),
 * cada uma com a foto do acervo e o nome; nada escolhido de início (W-3); o erro do "Continuar" junto da lista; e a
 * linha da identidade opcional com a situação de uma fonte só (E748, a mesma da Revisão).
 * O tipo sugerido pelas fotos (a IA do Passo 2) continua dito acima da lista, para o dono conferir.
 */
export function EtapaTipo({ tipo, onTipo, sugerido, erro }: { tipo: string; onTipo: (v: string) => void; sugerido: boolean; erro: string | null }) {
  const { situacao } = useEstadoIdentidade();
  const chave = situacao?.situacao ?? null;
  return (
    <TipoVista
      tipos={TIPOS_ASSISTENTE}
      escolhido={tipo || null}
      aoEscolher={onTipo}
      erro={erro}
      // Enquanto a situação não chega, só o nome; nunca um estado inventado (a mesma regra da Revisão).
      identidade={chave ? ESTADO_IDENTIDADE[chave] : "Identidade"}
      aviso={
        sugerido ? (
          <p className="mb-4 flex items-start gap-2 rounded-lg bg-champagne/15 px-3 py-2 text-sm text-forest" data-testid="tipo-sugerido">
            <Sparkles className="mt-1 h-4 w-4 shrink-0" aria-hidden />
            Sugerido pelas fotos · confira.
          </p>
        ) : null
      }
    />
  );
}
