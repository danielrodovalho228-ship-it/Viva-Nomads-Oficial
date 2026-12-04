"use client";

import type { CaminhoCadastro, TipoEvento } from "@/lib/eventos/eventos";
import { primeiraVezNaSessao } from "@/lib/eventos/uma-vez";

/**
 * Registra um evento anônimo de uso (0067) sem atrasar a navegação: usa
 * navigator.sendBeacon (o navegador entrega mesmo se a página trocar) e cai
 * para fetch keepalive. Nunca lança erro, nunca espera resposta.
 */
/** O caminho do concluir_cadastro gravado pelo navegador: a entrada por código (0383; o Google grava-se no servidor). */
export const CAMINHO_DA_ENTRADA_POR_CODIGO = "codigo" satisfies CaminhoCadastro;

export function registrarEventoUmaVez(tipo: TipoEvento): void {
  let armazem: Storage | null = null;
  try {
    armazem = typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    armazem = null;
  }
  if (primeiraVezNaSessao(armazem, tipo)) registrarEvento(tipo);
}

export function registrarEvento(
  tipo: TipoEvento,
  extra: { imovelId?: string | null; cidade?: string | null; caminho?: CaminhoCadastro } = {}
): void {
  try {
    if (typeof window === "undefined") return;
    const app = document.documentElement.getAttribute("data-app") === "1";
    const corpo = JSON.stringify({
      tipo,
      imovel_id: extra.imovelId ?? undefined,
      cidade: extra.cidade ?? undefined,
      caminho: extra.caminho ?? undefined,
      app,
    });
    const blob = new Blob([corpo], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/evento", blob)) return;
    void fetch("/api/evento", {
      method: "POST",
      body: corpo,
      headers: { "content-type": "application/json" },
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* evento é opcional: nunca atrapalha a tela */
  }
}
