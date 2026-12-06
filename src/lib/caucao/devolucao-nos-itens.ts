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
import { prazoDeRespostaTerminou } from "./devolucao-maquina.ts";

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

/**
 * Lote 31 (D22): o valor devido fixa-se no que já foi devolvido — a caução encerra sem devolução nova (havendo alguma).
 * E1261 PR 4 (lote 36, 2): com o valor devido fixado em zero, encerra também sem nenhuma devolução (o termo sem devolução).
 */
export function encerraSemDevolucaoNova(p: { valorDevido: number | null; total: number; n: number }): boolean {
  const zero = p.valorDevido != null && centavos(p.valorDevido) === 0;
  return (p.n > 0 || zero) && prazosFicamDevolvidos({ valorDevido: p.valorDevido, total: p.total });
}

/**
 * E1261 PR 4 (lote 38, C): os descontos já valem — e o valor devido está fixado — quando a disputa acabou (acordo ou
 * resultado), ou, sem item contestado, quando o morador enviou as respostas ou a janela de resposta terminou (o relógio do
 * E1248: 5 × 24 horas da hora do aviso do parecer). Com a janela aberta, o morador ainda pode contestar: nada fecha.
 */
export function descontosValem(p: { fim: FimDaDisputa; itens: readonly Item[]; respostasEm: string | null; avisoParecerEm: string | null; agora: Date }): boolean {
  if (p.fim) return true;
  if (p.itens.some((i) => i.status === "contestado")) return false;
  if (p.respostasEm) return true;
  return !!p.avisoParecerEm && prazoDeRespostaTerminou(p.avisoParecerEm, p.agora);
}

/**
 * E1261 PR 4 (PRONTIDAO-E1261-PR4-v4, 3.1; lote 36, 1): o que é devido AGORA — o valor fixado pelo fim da disputa (acordo ou
 * resultado); senão, a caução menos os descontos que contam (com a disputa aberta ou arquivada, é a parte indiscutível); menos
 * o já devolvido e confirmado. Nunca negativo. Com zero, o motivo (lote 37, dúvida 4).
 */
export const MOTIVOS_DO_ZERO = {
  disputa: "o que já foi devolvido cobre a parte que ninguém discute, e o resto depende da disputa",
  completo: "a caução deste contrato já foi devolvida por inteiro",
  zero: "os descontos cobrem a caução inteira",
} as const;
export type MotivoDoZero = keyof typeof MOTIVOS_DO_ZERO;
export const msgSemValorADevolver = (motivo: string): string => `Não há valor a devolver agora: ${motivo}.`;

export function devidoAgora(p: { caucao: number; itens: readonly Item[]; fim: FimDaDisputa; total: number }): { valor: number; motivo: MotivoDoZero | null } {
  const emDisputa = !p.fim && p.itens.some((i) => i.status === "contestado");
  const descontos = p.itens.filter((i) => i.status !== "retirado").reduce((s, i) => s + centavos(i.valor), 0);
  const base = p.fim ? centavos(p.fim.valor) : Math.max(0, centavos(p.caucao) - descontos);
  const falta = Math.max(0, base - centavos(p.total));
  if (falta > 0) return { valor: falta / 100, motivo: null };
  return { valor: 0, motivo: emDisputa ? "disputa" : base === 0 ? "zero" : "completo" };
}
