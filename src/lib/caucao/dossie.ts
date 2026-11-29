/*
  E1261 PR 3 — o dossiê da caução por versões (PURO; lote 28; ESPEC-E1261 v21, 10.5 e 10.10 texto 7; F30 e F31).
  Cada pedido gera uma versão nova só se a linha do tempo mudou desde a última; senão, entrega a última, com o mesmo
  ficheiro. Cada versão guarda a marca da linha do tempo de que nasceu (sha256 dos eventos), e nunca é gerada de novo.
  O guardar segue o molde dos recibos e do termo (src/lib/fiscal/emitir.ts): o cofre privado dos documentos.
*/
import { createHash } from "node:crypto";

export interface EventoDaLinhaDoTempo {
  /** ISO da hora do evento. */
  em: string;
  /** O texto do evento (texto 8 do lote 28). */
  texto: string;
}

/** A marca da linha do tempo: a mesma para os mesmos eventos, em qualquer ordem de leitura. */
export function marcaDaLinhaDoTempo(eventos: readonly EventoDaLinhaDoTempo[]): string {
  const canonicos = eventos.map((e) => JSON.stringify([e.em, e.texto])).sort();
  return createHash("sha256").update(JSON.stringify(canonicos)).digest("hex");
}

/** Entregar a última versão (a linha do tempo não mudou) ou gerar a seguinte. */
export function versaoDoDossie(
  ultima: { versao: number; marcaLinhaDoTempo: string; caminho: string } | null,
  marca: string,
): { acao: "entregar"; versao: number; caminho: string } | { acao: "gerar"; versao: number } {
  if (ultima && ultima.marcaLinhaDoTempo === marca) return { acao: "entregar", versao: ultima.versao, caminho: ultima.caminho };
  return { acao: "gerar", versao: (ultima?.versao ?? 0) + 1 };
}

const dataEHora = (iso: string) => {
  const d = new Date(iso);
  const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return `${data} às ${hora}`;
};

/** Texto 7 do lote 28: cada versão. A data e a hora são as de Brasília, na forma "10/12/2026 às 15:05". */
export function rotuloDaVersaoDoDossie(p: { geradoEm: string; versao: number }): string {
  return `Dossiê de ${dataEHora(p.geradoEm)} (versão ${p.versao})`;
}

/** Texto 7 do lote 28: a recusa e a espera. */
export const MSG_DOSSIE_FALHOU = "Não foi possível gerar o dossiê agora. Tente de novo em instantes.";
export const TEXTO_DOSSIE_EM_PREPARACAO = "Dossiê em preparação";
