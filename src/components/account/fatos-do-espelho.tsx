"use client";

import { useModoDoPerfil } from "@/components/account/reputacao-do-modo";
import type { MeuPerfilPublico } from "@/lib/data/papeis-actions";
import { fatosDoEspelho } from "@/lib/perfil/fatos-do-dono";

/**
 * Item 54 (ronda de prova das 03h do Gerente, 19/12): no cabeçalho do cartão "Seu perfil público", o "Na Viva desde", os
 * imóveis e a resposta saem de fatosDoEspelho, a fonte da página pública (fatosDoDono), com o mesmo texto e o mesmo
 * data-fato. Imóveis e resposta só no modo proprietário de quem anuncia (DP-1: o cartão segue o modo ativo). São fatos do
 * cabeçalho, como a cidade; a lista de números do modo continua a ser uma só (NumerosDoModo), e a contagem de imóveis
 * sai dela para aparecer uma vez.
 */
export function FatosDoEspelho({ publico }: { publico: Pick<MeuPerfilPublico, "desde" | "imoveisAtivos" | "resposta" | "ehDono"> }) {
  const modo = useModoDoPerfil();
  const fatos = fatosDoEspelho({ desde: publico.desde, imoveisAtivos: publico.imoveisAtivos, resposta: publico.resposta, ehDono: publico.ehDono && modo === "proprietario" });
  return (
    <>
      {fatos.map((f) => (
        <p key={f.chave} className="text-sm text-muted" data-fato={f.chave}>
          {f.texto}
        </p>
      ))}
    </>
  );
}
