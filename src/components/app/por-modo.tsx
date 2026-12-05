"use client";

import type { ReactNode } from "react";
import { useModoApp } from "@/lib/use-native";

/**
 * ORDEM-DUET-1966: desenha `site` no site e `app` no aplicativo, pela mesma deteção do modo app (useModoApp lê a marca
 * <html data-app>, posta antes da 1ª pintura pela regra de lib/app-mode). Enquanto não se sabe (servidor e hidratação),
 * desenha os dois com web-only/app-only — o CSS mostra só o certo, sem piscar; depois de montar, fica só um.
 */
export function PorModo({ site, app: app_ }: { site: ReactNode; app: ReactNode }) {
  const app = useModoApp();
  if (app === null) return <>{site}</>;
  if (app === true) return <>{app_}</>;
  if (app === false) return <>{site}</>;
  return (
    <>
      <span className="web-only">{site}</span>
      <span className="app-only">{app_}</span>
    </>
  );
}
