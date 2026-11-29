/*
  E1261 PR 3 — a conta da devolução no regime dos itens (PURO; ORDEM-1399, lote 28; ESPEC-E1261 v21, 5.2; PRONTIDAO-E1261-PR3-v7,
  3.9 e 3.10). Uma conta só, que a gravação nos prazos, a regra do registo e o termo leem:
   - o valor devido: o da disputa acabada (acordo ou resultado); com um item contestado (aberta ou arquivada), nenhum;
     senão, a caução menos os descontos que contam (os aceitos e os sem resposta; nunca os retirados);
   - o total confirmado: a soma das devoluções confirmadas (pelo morador, pela falta de resposta ou pela Central);
   - os prazos ficam "devolvida" só quando o total atinge o valor devido.
  O regime antigo não passa por aqui.
*/
import { formaDoTermoDosItens, type OrigemDosDescontos, type TermoDosItens } from "../fiscal/documento.ts";

export type FimDaDisputa = { saida: "acordo" | "vistoriador" | "juizado"; valor: number } | null;
type Item = { valor: number; status: string };
type Acerto = { id: string; status: string; valor_devolvido: number | string | null };

const centavos = (n: number) => Math.round(Number(n) * 100);
export const STATUS_CONFIRMADOS = ["devolvida_integral", "desconto_confirmado"] as const;

export function valorDevidoNosItens(p: { caucao: number; itens: readonly Item[]; fim: FimDaDisputa }): number | null {
  if (p.fim) return centavos(p.fim.valor) / 100;
  if (p.itens.some((i) => i.status === "contestado")) return null;
  const descontos = p.itens.filter((i) => i.status !== "retirado").reduce((s, i) => s + centavos(i.valor), 0);
  return Math.max(0, centavos(p.caucao) - descontos) / 100;
}

export function totalConfirmado(acertos: readonly Acerto[]): number {
  return acertos.filter((a) => (STATUS_CONFIRMADOS as readonly string[]).includes(a.status)).reduce((s, a) => s + centavos(Number(a.valor_devolvido ?? 0)), 0) / 100;
}

export function prazosFicamDevolvidos(p: { valorDevido: number | null; total: number }): boolean {
  return formaDoTermoDosItens({ valorDevido: p.valorDevido, totalDevolvido: p.total }) === "final";
}

export function origemDosDescontos(p: { fim: FimDaDisputa; temDescontos: boolean }): OrigemDosDescontos | null {
  if (!p.temDescontos) return null;
  return p.fim ? p.fim.saida : "aceitos";
}

/** O que o termo de UMA devolução confirmada precisa de saber (a devolução é `acertoId`, já confirmada). */
export function termoDosItensDaDevolucao(p: { acertoId: string; caucao: number; itens: readonly Item[]; fim: FimDaDisputa; acertos: readonly Acerto[] }): TermoDosItens {
  const valorDevido = valorDevidoNosItens(p);
  const devolvidoAntes = totalConfirmado(p.acertos.filter((a) => a.id !== p.acertoId));
  const total = totalConfirmado(p.acertos);
  const temDescontos = valorDevido != null && centavos(p.caucao) - centavos(Math.max(total, valorDevido)) > 0;
  return { devolvidoAntes, valorDevido, origem: origemDosDescontos({ fim: p.fim, temDescontos }) };
}

/** Lote 31 (D22): o valor devido fixa-se no que já foi devolvido — a caução encerra sem devolução nova (havendo alguma). */
export function encerraSemDevolucaoNova(p: { valorDevido: number | null; total: number; n: number }): boolean {
  return p.n > 0 && prazosFicamDevolvidos({ valorDevido: p.valorDevido, total: p.total });
}
