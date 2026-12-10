/*
  E1368 (i) — para onde vai cada página pública de SERVIÇOS quando a flag NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO está
  desligada. PURO (node --test). A porta (/parceiros) leva ao recrutamento de avaliadores; as outras não existem (404).
*/
import { ROTA_RECRUTAMENTO } from "../vistoria/entrada.ts";

export type PaginaServicos = "porta" | "buscar" | "fotografos" | "parceiro";
export type SaidaSemServicos = { tipo: "redirecionar"; para: string } | { tipo: "nao-existe" };

export function saidaSemServicos(pagina: PaginaServicos): SaidaSemServicos {
  return pagina === "porta" ? { tipo: "redirecionar", para: ROTA_RECRUTAMENTO } : { tipo: "nao-existe" };
}
