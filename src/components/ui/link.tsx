"use client";

import NextLink from "next/link";
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { prefetchDoLink } from "./prefetch-do-link.ts";

/**
 * O Link da casa: o next/link com o pré-carregamento só com intenção dentro do painel logado (§39). Ver
 * prefetch-do-link.ts. Todo o código usa este Link (a trava link-com-intencao.test.ts reprova o next/link direto).
 */
const NoPainel = createContext(false);

/** Liga o modo com intenção para todos os links de dentro (o layout do painel logado envolve a casca nele). */
export function PreCarregarComIntencao({ children }: { children: ReactNode }) {
  return <NoPainel.Provider value={true}>{children}</NoPainel.Provider>;
}

export default function Link({ prefetch, onMouseEnter, onTouchStart, onFocus, ...resto }: ComponentProps<typeof NextLink>) {
  const noPainel = useContext(NoPainel);
  const [intencao, setIntencao] = useState(false);
  const marcar = () => {
    if (noPainel && !intencao) setIntencao(true);
  };
  const efetivo = prefetchDoLink({ explicito: prefetch, noPainel, intencao });
  return (
    <NextLink
      {...resto}
      {...(efetivo === undefined ? {} : { prefetch: efetivo })}
      onMouseEnter={(e) => {
        marcar();
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        marcar();
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        marcar();
        onFocus?.(e);
      }}
    />
  );
}
