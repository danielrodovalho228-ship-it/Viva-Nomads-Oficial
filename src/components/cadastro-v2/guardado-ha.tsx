"use client";

import { useEffect, useState } from "react";
import { textoGuardado } from "@/lib/cadastro-v2/moldura";

/**
 * Cadastro v2 (E1328, etapa C) — "Guardado há 2 s" no rodapé do assistente real, a contar sozinho (um relógio só aqui:
 * a página do assistente não volta a desenhar-se a cada segundo). `desde` é o instante do último salvamento; `hora`, o
 * "HH:MM" dele, para quando já passou mais de uma hora.
 */
export function GuardadoHa({ desde, hora }: { desde: number; hora: string | null }) {
  const [agora, setAgora] = useState(() => Date.now());
  // Quem desenha passa key={desde}: um salvamento novo recomeça o relógio do zero.
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <>{textoGuardado((agora - desde) / 1000, hora)}</>;
}
