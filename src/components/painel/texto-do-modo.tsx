"use client";

import { usePathname } from "next/navigation";
import { useViewMode } from "@/lib/roles";
import { papelDaBarra } from "@/lib/nav-mobile";
import { useParceiroAprovado, usePreferenciaParceiro } from "@/lib/use-papel-barra";
import { modoDoTexto, textoDoModo, type ModoDoTexto, type TextosDoModo } from "@/lib/painel/textos-por-modo";

/**
 * Frente (c), PR 2 / §60 ponto B: o modo do texto de uma página partilhada é o papel ativo, o MESMO da faixa e da barra
 * (papelDaBarra, como a casca o calcula): Morador, Proprietário ou Avaliador. As páginas partilhadas nunca estão em
 * /admin, por isso o "admin" da regra não muda nada aqui.
 */
export function useModoDoTexto(): ModoDoTexto {
  const { mode } = useViewMode();
  const parceiroAprovado = useParceiroAprovado();
  const preferenciaParceiro = usePreferenciaParceiro();
  const pathname = usePathname();
  const papel = papelDaBarra({ admin: false, modo: mode, parceiroAprovado, preferenciaParceiro, pathname });
  return modoDoTexto(papel, mode);
}

/** O texto de uma página partilhada, no modo aberto. */
export function TextoDoModo({ textos }: { textos: TextosDoModo }) {
  const modo = useModoDoTexto();
  return <>{textoDoModo(textos, modo)}</>;
}
