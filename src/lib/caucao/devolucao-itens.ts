/*
  E1261 PR 4 — a devolução no regime dos itens, nas telas (PURO; ESPEC-E1261 v21, 10.1 e 10.11: os textos do lote 30, na
  íntegra do coordenador; casos V1 a V8, D15, D16, D21). O formulário sem valor escrito (o valor é o devido agora, que o
  servidor calcula), os estados com devolução, a lista das devoluções e a linha da devolução parcial. A leitura vive no
  servidor (src/lib/data/devolucao-itens-dados.ts); os componentes usam estas funções. A trava é
  src/lib/caucao/e1261-devolucao-telas.test.ts.
*/
import { brl } from "./devolucao-maquina.ts";

export type ContaDoDevido = "liberacao" | "descontos" | "disputa" | "acordo" | "resultado";
export type DevolucaoNosItensView = {
  contratoId?: string;
  papel: "dono" | "morador";
  caucao: number;
  /** O total devolvido e confirmado. */
  devolvido: number;
  /** Os descontos que contam (sem os retirados). */
  descontos: number;
  /** A parte indiscutível: a caução menos os descontos que contam. */
  indiscutivel: number;
  /** O valor devido fixado (o fim da disputa, ou a caução menos os descontos sem disputa); null com a disputa aberta. */
  valorDevido: number | null;
  conta: ContaDoDevido;
  /** O devido agora (devidoAgora). */
  falta: number;
  devolverAte: string | null;
  lista: { k: number; valor: number; data: string; meio: string; estado: string }[];
  /** A devolução à espera da confirmação do morador. */
  aguardando: { valor: number } | null;
  /** Lote 39: a caução fechou no zero — o cartão encerrado sem devolução, com a origem. */
  semDevolucao?: OrigemDoZero | null;
};

const centavos = (n: number) => Math.round(Number(n) * 100);
const dataBR = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
/** O meio, como o termo o escreve. */
const MEIO: Record<string, string> = { pix: "Pix", transferencia: "transferência", dinheiro: "dinheiro", outro: "outra forma" };
const meioDe = (m: string) => MEIO[m] ?? m;

// ——— 1. O formulário (lote 30) ———
export const TITULO_DO_REGISTO = "Registrar a devolução";
export const rotuloDoValorAgora = (p: { falta: number }) => `Valor a devolver agora: ${brl(p.falta)}`;
export const CAMPO_DA_DATA = "Data da devolução";
export const CAMPO_DO_MEIO = "Meio";
export const botaoDoRegisto = (p: { falta: number }) => `Registrar a devolução de ${brl(p.falta)}`;
export const textoConfirmarRegisto = (p: { falta: number; data: string; meio: string }) =>
  `Registrar a devolução de ${brl(p.falta)}, feita em ${dataBR(p.data)}, por ${meioDe(p.meio)}? O morador vai confirmar se recebeu.`;

/** A conta do formulário, por estado. Nas duas primeiras, o "menos {devolvido}" só aparece quando há devolvido. */
export function textoDaConta(v: DevolucaoNosItensView): string {
  const menos = centavos(v.devolvido) > 0 ? `, menos ${brl(v.devolvido)} já devolvidos` : "";
  if (v.conta === "liberacao") return `A caução inteira, ${brl(v.caucao)}${menos}.`;
  if (v.conta === "descontos") return `Caução de ${brl(v.caucao)}, menos ${brl(v.descontos)} de descontos${menos}.`;
  if (v.conta === "disputa") return `A parte que ninguém discute, ${brl(v.indiscutivel)}, menos ${brl(v.devolvido)} já devolvidos. O resto depende da disputa.`;
  return `O total ${v.conta === "acordo" ? "do acordo" : "do resultado"}, ${brl(v.valorDevido ?? 0)}, menos ${brl(v.devolvido)} já devolvidos.`;
}

// ——— 2. Os estados com devolução (lote 30) ———
/** O que cada papel lê no estado: o já devolvido (os dois); a parte indiscutível devolvida (os dois); o que falta (só o dono, com o valor fixado). */
export function linhasDoEstado(v: DevolucaoNosItensView): string[] {
  const out: string[] = [];
  if (centavos(v.devolvido) > 0) out.push(`Já devolvido: ${brl(v.devolvido)} de ${brl(v.caucao)}.`);
  if (v.conta === "disputa" && centavos(v.indiscutivel) > 0 && centavos(v.devolvido) >= centavos(v.indiscutivel)) {
    out.push(`A parte que ninguém discute já foi devolvida. O resto, ${brl(Math.max(0, centavos(v.caucao) - centavos(v.devolvido)) / 100)}, depende da disputa.`);
  }
  if (v.papel === "dono" && v.valorDevido != null && centavos(v.falta) > 0 && v.devolverAte) out.push(`Falta devolver: ${brl(v.falta)}, até ${dataBR(v.devolverAte)}.`);
  return out;
}

/** V1 e V8: o formulário só ao dono, com valor a devolver agora e nenhuma devolução à espera do morador. */
export const mostraFormulario = (v: DevolucaoNosItensView): boolean => v.papel === "dono" && centavos(v.falta) > 0 && !v.aguardando;

// ——— 4. A lista das devoluções (lote 30) ———
export const linhaDaLista = (p: { k: number; valor: number; data: string; meio: string; estado: string }) =>
  `Devolução ${p.k}: ${brl(p.valor)}, em ${dataBR(p.data)}, por ${meioDe(p.meio)} · ${p.estado}`;
export const linhaDoTotalDevolvido = (p: { total: number; caucao: number }) => `Total devolvido: ${brl(p.total)} de ${brl(p.caucao)}.`;
/** Leitura 41: o {estado} de cada linha é o rótulo do E1248 sem a parte "com descontos". */
export const estadoDaLinha = (rotulo: string) => rotulo.replace(" com descontos", "");

// ——— 6. O cartão com uma devolução à espera (lote 30) ———
export const linhaDaDevolucaoParcial = (p: { aberto: number }) => `Esta devolução é uma parte da caução: depois dela, ficam ${brl(p.aberto)} em aberto.`;
/** Leitura 38: com o valor fixado, o que falta depois desta; com a disputa aberta, a caução menos o devolvido. Null: não é parcial. */
export function abertoDepoisDaEspera(v: DevolucaoNosItensView): number | null {
  if (!v.aguardando) return null;
  const topo = v.valorDevido ?? v.caucao;
  const aberto = centavos(topo) - centavos(v.devolvido) - centavos(v.aguardando.valor);
  return aberto > 0 ? aberto / 100 : null;
}

// ——— 10.1: "Não recebi este valor", com a linha da fronteira (LINHA_DA_FRONTEIRA, em resposta.ts) ———
export const BOTAO_NAO_RECEBI = "Não recebi este valor";

// ——— Lote 39 (ORDEM-DUET 1449): o cartão encerrado sem devolução, para os dois papéis ———
export type OrigemDoZero = "descontos" | "acordo" | "vistoriador" | "juizado";
export const TITULO_ENCERRADA_SEM_DEVOLUCAO = "Caução encerrada sem devolução";
const PELO: Record<Exclude<OrigemDoZero, "descontos">, string> = {
  acordo: "Pelo acordo entre as partes",
  vistoriador: "Pelo resultado do vistoriador parceiro",
  juizado: "Pelo resultado do Juizado Especial",
};
/** O corpo, por origem; fica no lugar da frase "{valor} devolvidos em {data}". */
export const textoEncerradaSemDevolucao = (o: OrigemDoZero): string =>
  `${o === "descontos" ? "Os descontos cobrem toda a caução: não há valor a devolver." : `${PELO[o]}, não há valor a devolver.`} O termo de encerramento está nos documentos do contrato.`;
/** A origem do zero: só com a caução fechada e o valor devido zero (pelos centavos); com o fim da disputa, a saída dele. */
export function origemDoZero(p: { devolvida: boolean; valorDevido: number | null; fim: { saida: string; valor: number } | null }): OrigemDoZero | null {
  if (!p.devolvida || p.valorDevido == null || centavos(p.valorDevido) !== 0) return null;
  const s = p.fim?.saida;
  return s === "acordo" || s === "vistoriador" || s === "juizado" ? s : "descontos";
}
