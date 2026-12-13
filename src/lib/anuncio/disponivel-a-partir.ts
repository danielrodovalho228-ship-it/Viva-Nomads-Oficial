/*
  E1454 fatia 1 — "Disponível a partir de 11 de dezembro." no topo do bloco Disponibilidade (mockup aprovado). A data é
  a mesma da página (dataDisponivelPublica: a calculada pela ocupação só vale sobre a declarada pelo dono). Sem data
  declarada, nenhuma frase. Ano só quando não é o ano de hoje.
*/
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function fraseDisponivelAPartirDe(data: string | null | undefined, hoje: string): string | null {
  const d = data?.slice(0, 10);
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  if (d <= hoje) return "Disponível agora.";
  const dia = Number(d.slice(8, 10));
  const mes = MESES[Number(d.slice(5, 7)) - 1];
  if (!mes) return null;
  const ano = d.slice(0, 4) === hoje.slice(0, 4) ? "" : ` de ${d.slice(0, 4)}`;
  return `Disponível a partir de ${dia} de ${mes}${ano}.`;
}
