/*
  §39(3) (decisões do coordenador de 17/12) — a tela 6 do acerto entra na máquina da devolução da E1248, sem a chave
  CAUCAO_PRAZOS_ATIVA: cada desconto da devolução aponta para um item da vistoria de saída do contrato. PURO.
   - regraDosItensDoDesconto: a devolução com desconto sem item é recusada; o item tem de ser da vistoria de saída deste
     contrato e ter a foto da saída; um item uma vez só; a soma dos itens é a caução menos o devolvido, ao centavo; a
     devolução integral não leva itens.
   - linhasDosItensRetidos: o que o termo de devolução lista.
  O servidor (documentos-actions.ts) aplica a regra antes de gravar; a função 0423 (registrar_devolucao_com_itens_e1248)
  confere o mesmo no banco e grava o acerto e os itens juntos. O regime dos itens da E1261 (atrás da chave) não passa por aqui.
  Trava: acerto-itens-e1248.test.ts.
*/
import { brl } from "./devolucao-maquina.ts";

export type ItemDoDesconto = { itemId: string; valor: number };
export type ItemDaSaida = { id: string; comodo: string; descricao: string; temFoto: boolean };

export const MSG_DESCONTO_SEM_ITEM = "Com desconto, aponte cada valor descontado a um item da vistoria de saída.";
export const MSG_ITEM_FORA_DA_VISTORIA = "Cada desconto tem de apontar para um item da vistoria de saída deste contrato.";
export const MSG_ITEM_SEM_FOTO = "Só desconta um item da vistoria de saída que tenha foto.";
export const MSG_ITEM_REPETIDO = "Cada item da vistoria entra uma vez só nos descontos.";
export const MSG_VALOR_DO_ITEM = "Informe o valor descontado em cada item (maior que zero).";
export const MSG_SOMA_DOS_DESCONTOS = "A soma dos descontos dos itens tem de ser igual à caução menos o valor devolvido.";
export const MSG_ITENS_SEM_DESCONTO = "Na devolução integral não há itens descontados.";

export const TITULO_ITENS_RETIDOS = "Itens retidos, da vistoria de saída:";

// ——— o formulário do dono ———
export const TITULO_DOS_ITENS_DO_DESCONTO = "Desconto por item da vistoria de saída";
export const SEM_ITENS_COM_FOTO = "A vistoria de saída não tem item com foto: sem item, não há desconto.";
export const LEITURA_DA_VISTORIA_FALHOU = "Não foi possível ler a vistoria de saída agora. Tente de novo antes de registrar um desconto.";
/** "Desconto a apontar: R$ 200,00 · apontado nos itens: R$ 150,00". */
export function linhaDaSomaDosItens(p: { caucaoTotal: number; valor: number; itens: readonly (number | null)[] }): string {
  const desconto = Math.max(0, centavos(p.caucaoTotal) - centavos(p.valor)) / 100;
  const apontado = p.itens.reduce<number>((s, v) => s + (v != null && v > 0 ? centavos(v) : 0), 0) / 100;
  return `Desconto a apontar: ${brl(desconto)} · apontado nos itens: ${brl(apontado)}`;
}

const centavos = (n: number) => Math.round(Number(n) * 100);

export function regraDosItensDoDesconto(p: {
  caucaoTotal: number;
  valor: number;
  itens: readonly ItemDoDesconto[] | null | undefined;
  itensDaSaida: readonly ItemDaSaida[];
}): { ok: true; itens: ItemDoDesconto[] } | { ok: false; error: string } {
  const itens = p.itens ?? [];
  const desconto = centavos(p.caucaoTotal) - centavos(p.valor);
  if (desconto <= 0) return itens.length ? { ok: false, error: MSG_ITENS_SEM_DESCONTO } : { ok: true, itens: [] };
  if (!itens.length) return { ok: false, error: MSG_DESCONTO_SEM_ITEM };
  const daSaida = new Map(p.itensDaSaida.map((i) => [i.id, i]));
  const vistos = new Set<string>();
  for (const i of itens) {
    const item = daSaida.get(i.itemId);
    if (!item) return { ok: false, error: MSG_ITEM_FORA_DA_VISTORIA };
    if (!item.temFoto) return { ok: false, error: MSG_ITEM_SEM_FOTO };
    if (vistos.has(i.itemId)) return { ok: false, error: MSG_ITEM_REPETIDO };
    vistos.add(i.itemId);
    if (!Number.isFinite(Number(i.valor)) || centavos(i.valor) <= 0) return { ok: false, error: MSG_VALOR_DO_ITEM };
  }
  const soma = itens.reduce((s, i) => s + centavos(i.valor), 0);
  if (soma !== desconto) return { ok: false, error: MSG_SOMA_DOS_DESCONTOS };
  return { ok: true, itens: itens.map((i) => ({ itemId: i.itemId, valor: centavos(i.valor) / 100 })) };
}

/** As linhas do termo: "Cômodo — descrição: R$ 0,00", pela ordem dada. */
export function linhasDosItensRetidos(itens: readonly { comodo: string; descricao: string; valor: number }[]): string[] {
  return itens.map((i) => `${i.comodo} — ${i.descricao}: ${brl(i.valor)}`);
}
