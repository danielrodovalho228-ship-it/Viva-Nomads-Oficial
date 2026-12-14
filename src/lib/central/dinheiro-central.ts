/*
  Central da equipe, fatia 4d — "Dinheiro e documentos" (mockup central-equipe-sequencia-completa, tela 11, aprovado pelo
  Daniel em 12/12/2026). PURO (node --test). A visão da equipe sobre o dinheiro: só lê, nada decide.
  Regra de ouro (0029): a plataforma NÃO movimenta dinheiro. A caução e o aluguel são pagos ao proprietário, fora da
  plataforma; aqui só se acompanha o que as partes declararam e confirmaram. As contas de teste e as da equipe ficam fora
  dos números (cerca 3).
*/
import { prazosDaSaida } from "../caucao/prazos.ts";

export const TEXTO_DINHEIRO_CONTEXTO = "A visão da equipe sobre o dinheiro. Quem não tem a permissão de dinheiro não vê esta tela.";
export const TEXTO_DINHEIRO_REGRA =
  "A Viva não movimenta dinheiro: a caução e o aluguel são pagos ao proprietário, fora da plataforma. Aqui só se acompanha o que as partes declararam e confirmaram.";
export const TEXTO_CAUCOES_NOTA = "A caução devolve-se no check-out, depois da conferência de saída. Conta aqui desde que o morador confirma o pagamento até à devolução confirmada.";
export const TEXTO_RECIBOS_NOTA = "A cada pagamento confirmado sai um documento para quem pagou: recibo do aluguel ou comprovante da caução. O que não saiu fica aqui até ser emitido.";
export const TEXTO_DINHEIRO_RESTRITO = "Esta tela é de quem tem a permissão de dinheiro. O seu acesso é de observador: vê as filas e a saúde, sem os valores.";

/** Uma caução recebida (confirmada pelo morador, não anulada), com a saída do contrato e as partes. */
export interface CaucaoDoContrato {
  contratoId: string;
  ref: string;
  /** O morador e o proprietário (para tirar as contas de teste e as da equipe). */
  contas: readonly (string | null | undefined)[];
  valor: number;
  /** AAAA-MM-DD (Brasília), ou null se o contrato não tem blocos. */
  saida: string | null;
  /** Já devolvida (acerto confirmado ou prazos com a devolução). */
  devolvida: boolean;
}

export interface ResumoDasCaucoes {
  n: number;
  total: number;
  /** A devolução mais próxima: a saída mais cedo de hoje em diante. */
  proxima: { saida: string; ref: string } | null;
  /** Saída já passada, ainda por devolver. */
  porFazer: number;
  /** Dessas, as que passaram do prazo de devolução. */
  atrasadas: number;
  /** Quantas cauções ficaram fora (contas de teste ou da equipe). */
  fora: number;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

/** Uma conta das partes fora do número tira o contrato inteiro (cerca 3). */
export function contratoFora(contas: readonly (string | null | undefined)[], fora: ReadonlySet<string>): boolean {
  return contas.some((c) => !!c && fora.has(c));
}

export function resumoDasCaucoes(caucoes: readonly CaucaoDoContrato[], fora: ReadonlySet<string>, hoje: string): ResumoDasCaucoes {
  const abertas = caucoes.filter((c) => !c.devolvida && c.valor > 0);
  const reais = abertas.filter((c) => !contratoFora(c.contas, fora));
  const futuras = reais.filter((c) => c.saida && c.saida >= hoje).sort((a, b) => (a.saida! < b.saida! ? -1 : a.saida! > b.saida! ? 1 : a.ref.localeCompare(b.ref)));
  const passadas = reais.filter((c) => c.saida && c.saida < hoje);
  return {
    n: reais.length,
    total: centavos(reais.reduce((s, c) => s + c.valor, 0)),
    proxima: futuras[0] ? { saida: futuras[0].saida!, ref: futuras[0].ref } : null,
    porFazer: passadas.length,
    atrasadas: passadas.filter((c) => prazosDaSaida(c.saida!).devolucaoAte < hoje).length,
    fora: abertas.length - reais.length,
  };
}

/** "R$ 4.100" / "R$ 4.100,50". */
export function reais(v: number): string {
  const inteiro = Number.isInteger(v);
  return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: inteiro ? 0 : 2, maximumFractionDigits: 2 });
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "10 de abril" a partir de AAAA-MM-DD. */
export function diaPorExtenso(dia: string): string {
  const [, m, d] = dia.split("-").map(Number);
  return `${d} de ${MESES[m - 1]}`;
}

export function textoDasGuardadas(r: Pick<ResumoDasCaucoes, "n" | "total">): string {
  return r.n === 0 ? "Nenhuma" : `${r.n} · ${reais(r.total)}`;
}

export function textoDaProxima(r: Pick<ResumoDasCaucoes, "proxima">): string {
  return r.proxima ? `${diaPorExtenso(r.proxima.saida)} · ${r.proxima.ref}` : "Nenhuma marcada";
}

/** "Nenhuma atrasada" só quando não há nenhuma por fazer atrasada; o resto diz quantas. */
export function textoDasDevolucoes(r: Pick<ResumoDasCaucoes, "porFazer" | "atrasadas">): { texto: string; certo: boolean } {
  if (r.atrasadas > 0) return { texto: `${r.atrasadas} ${r.atrasadas === 1 ? "atrasada" : "atrasadas"}, de ${r.porFazer} por fazer`, certo: false };
  if (r.porFazer > 0) return { texto: `${r.porFazer} por fazer, nenhuma atrasada`, certo: true };
  return { texto: "Nenhuma atrasada", certo: true };
}

export function textoDosPagamentos(n: number): string {
  return n === 0 ? "Nenhum confirmado ainda" : `${n} ${n === 1 ? "confirmado" : "confirmados"}`;
}

export function textoDosRecibos(n: number): string {
  return n === 0 ? "Nenhum por emitir" : `${n} ${n === 1 ? "documento que não saiu" : "documentos que não saíram"}`;
}

/** Fora: "(N fora: contas de teste e da equipe)". */
export function textoDeFora(n: number): string | null {
  return n > 0 ? `${n} ${n === 1 ? "caução ficou" : "cauções ficaram"} fora (contas de teste e da equipe).` : null;
}
