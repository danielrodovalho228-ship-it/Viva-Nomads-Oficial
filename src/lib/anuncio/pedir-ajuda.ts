/*
  P1 — "Pedir ajuda para publicar" (/para-proprietarios): o destino é uma rota interna FIXA. `etapa=tipo` abre o Passo 1
  (as 5 telas de qualificação são opcionais por desenho e não abrem com etapa na URL) e `ajuda=1` abre o formulário
  "Publicamos para você" no rodapé do Passo 1. Quem não tem sessão passa pelo login de sempre e volta a este destino
  (o mecanismo existente preserva caminho e busca). PURO.
*/
export const DESTINO_PEDIR_AJUDA = "/dashboard/imoveis/novo?etapa=tipo&ajuda=1";

/** O assistente abre o formulário de ajuda só com `ajuda=1` na URL. */
export function pediuAjudaNaUrl(valor: string | null | undefined): boolean {
  return valor === "1";
}
