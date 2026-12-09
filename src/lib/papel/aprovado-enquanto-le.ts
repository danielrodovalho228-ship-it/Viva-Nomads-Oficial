import type { PapelInicialServidor } from "./papel-inicial.ts";

/**
 * E464: "a parceria está aprovada?" enquanto a leitura do servidor não volta. Antes valia `false` até a resposta — e o
 * cabeçalho de quem escolheu o papel parceiro nascia como proprietário/morador e trocava depois. Agora, sem resposta,
 * vale o papel guardado (só é gravado como parceiro com a parceria aprovada); com resposta, vale a resposta. PURO.
 */
export function parceiroAprovadoAgora(lido: boolean | null, preferenciaParceiro: boolean): boolean {
  return lido ?? preferenciaParceiro;
}

/**
 * E1359: a aprovação enquanto a leitura do navegador não volta. Antes valia só o papel guardado (E464) — e a conta parceira
 * aprovada cujo papel efectivo não é "parceiro escolhido" (papel proprietário, ou "parceiro" gravado sem o carimbo do E668)
 * via o 1º quadro de /dashboard/parceiro com o topo de proprietário. Agora: a leitura do navegador, se já voltou; senão a
 * parceria que o SERVIDOR leu ao montar o painel para ESTA conta; senão (sem leitura, outra conta, leitura antiga) o papel
 * guardado, como antes. PURO.
 */
export function parceiroAprovadoEnquantoLe(e: { lido: boolean | null; conta: string | null | undefined; servidor: PapelInicialServidor | null; preferencia: boolean }): boolean {
  if (e.lido !== null) return e.lido;
  if (e.conta && e.servidor && e.servidor.conta === e.conta && typeof e.servidor.parceriaAtiva === "boolean") return e.servidor.parceriaAtiva;
  return parceiroAprovadoAgora(null, e.preferencia);
}
