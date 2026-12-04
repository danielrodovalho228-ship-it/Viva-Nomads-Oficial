"use client";

import { useEffect, useState } from "react";

/**
 * `true` quando o site roda DENTRO do app (Expo, iPhone e Android). Usa a marca
 * `<html data-app="1">`, posta antes da 1ª pintura (lib/app-mode). SSR-safe:
 * começa `false` (igual ao servidor) e vira `true` depois de montar.
 */
export function useIsNative(): boolean {
  const [native, setNative] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNative(document.documentElement.getAttribute("data-app") === "1");
  }, []);
  return native;
}

/**
 * ORDEM-DUET-1766: o mesmo sinal, mas `null` enquanto não se sabe (o primeiro desenho, do servidor e da hidratação).
 * Quem só pode desenhar algo depois de saber se é o aplicativo (os botões sociais) usa este.
 */
export function useModoApp(): boolean | null {
  const [modo, setModo] = useState<boolean | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (document.documentElement.getAttribute("data-app") === "1") setModo(true);
  }, []);
  return modo;
}
