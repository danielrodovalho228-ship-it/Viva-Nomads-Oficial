"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
import { IDIOMAS, ROTULO_EM_BREVE } from "@/config/idiomas";
import type { CodigoIdioma } from "@/lib/menu-unico/configuracoes";
import { setIdiomaApp } from "@/lib/data/configuracoes-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { cn } from "@/lib/utils";

/** O que a tela diz depois de gravar. */
export const TEXTO_GUARDADO = "Guardado.";

/**
 * E1427 fatia B, d17 (decisão do Gerente): "Guardar" activo, como no mockup, e ligado à gravação real. O formulário
 * envolve os cartões da tela; Guardar lê a escolha do idioma (rádios abaixo) e grava na conta pela ação.
 */
export function FormConfiguracoes({ children }: { children: ReactNode }) {
  const [gravando, setGravando] = useState(false);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const escolha = new FormData(e.currentTarget).get("idioma_app");
        setGravando(true);
        setEstado(null);
        // Sem conexão a ação rejeita: embrulhada, devolve a recusa em português e o botão não fica preso.
        const r = await semQuedaDeRede(setIdiomaApp(escolha));
        setGravando(false);
        setEstado(r.ok ? { ok: true, texto: TEXTO_GUARDADO } : { ok: false, texto: r.error ?? "Não foi possível guardar agora." });
      }}
      // A mesma coluna da TelaDoFim (flex, gap 12 px): os cartões dentro do formulário não se colam.
      className="flex flex-col gap-3"
      data-testid="form-configuracoes"
    >
      {children}
      <Button type="submit" variant="fim" disabled={gravando} className="mt-3 w-full" data-testid="config-guardar">
        Guardar
      </Button>
      <p role="status" className={cn("text-center empty:hidden", LETRA_DO_FIM.texto, estado?.ok === false ? "text-red-700" : COR_DO_FIM.apoio)} data-testid="config-guardado">
        {estado?.texto}
      </p>
    </form>
  );
}

/** A escolha do idioma do aplicativo: o guardado vem marcado; o que está "em breve" não se escolhe. */
export function EscolhaDoIdioma({ idioma }: { idioma: CodigoIdioma }) {
  return (
    <fieldset className="pb-3" data-testid="config-idioma-opcoes">
      <legend className="sr-only">Idioma do aplicativo</legend>
      {IDIOMAS.map((i) => (
        <label
          key={i.codigo}
          className={cn("flex min-h-11 items-center gap-3", LETRA_DO_FIM.texto, i.disponivel ? COR_DO_FIM.tinta : COR_DO_FIM.apoio)}
          data-testid={`config-idioma-${i.codigo}`}
        >
          <input type="radio" name="idioma_app" value={i.codigo} defaultChecked={i.codigo === idioma} disabled={!i.disponivel} className="h-4 w-4 accent-forest" />
          {i.nome}
          {!i.disponivel && <span>({ROTULO_EM_BREVE})</span>}
        </label>
      ))}
    </fieldset>
  );
}
