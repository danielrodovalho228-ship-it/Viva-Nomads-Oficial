import type { Property } from "../types.ts";
import { formatBRL } from "../utils.ts";
import { calcularTotalMensal, situacaoDasContas } from "../precos.ts";
import { mesesDoCartao } from "../cartao-preco.ts";
import { valorETotalDoAnuncio } from "../cartao-modelo.ts";
import { caucaoDoPrimeiroBloco } from "../reserva-imovel.ts";
import { textoValorPet } from "./pets-regras.ts";

/*
  E1454 fatia 1 — a composição de custos ABERTA junto ao preço (mockup aprovado da página do anúncio, celular e
  computador). Os rótulos são os do mockup; os números vêm só do cadastro, pelas contas de sempre (calcularTotalMensal,
  caucaoDoPrimeiroBloco, mesesDoCartao): nenhum número novo. Linha que não tem dado não aparece.
*/

export interface LinhaComposicao {
  chave: string;
  rotulo: string;
  valor: string;
}

export interface ComposicaoCustos {
  /** As parcelas do mês: aluguel, condomínio, contas de valor fixo, limpeza paga durante a estadia. */
  mensais: LinhaComposicao[];
  /** "R$ 4.100" — o total do mês (o mesmo número do cartão e da barra). */
  totalMes: string;
  /** A20 (16/12): "Valor por 2 meses" (a estadia mínima, sem as limpezas únicas; valorETotalDoAnuncio). */
  rotuloPeriodo: string;
  /** "R$ 8.200" (com " aprox." quando há encargos estimados). */
  totalPeriodo: string;
  /** A20: "Total da estadia, com as limpezas" (ou "Total da estadia", sem limpezas): todos os custos obrigatórios. */
  rotuloTotalEstadia: string;
  /** A20: "R$ 8.900". */
  totalEstadia: string;
  /** Fora do mês: limpezas únicas, valor pet e caução. */
  foraDoMes: LinhaComposicao[];
  /** Contas medidas à parte ou não informadas: uma linha honesta, sem valor inventado. */
  contasAParte: string | null;
  taxaViva: LinhaComposicao;
  nota: string;
}

export const ROTULO_ALUGUEL = "Aluguel";
export const ROTULO_CONTAS_FIXAS = "Contas (valor fixo por mês)";
export const ROTULO_TOTAL_MES = "/mês, o total";
export const ROTULO_PREPARO = "Limpeza de preparo (uma vez só, fora do mês)";
export const ROTULO_SAIDA = "Limpeza de saída (uma vez só, no fim)";
export const ROTULO_CAUCAO = "Caução (devolvida na saída)";
export const TAXA_VIVA: LinhaComposicao = { chave: "viva", rotulo: "Taxa da Viva", valor: "Paga pelo proprietário" };
export const NOTA_COMPOSICAO =
  "Todos os custos à vista na hora de contratar. O que não está aqui não pode ser cobrado depois.";
export const CONTAS_MEDIDAS = "Água, luz e gás: medidos e pagos à parte, pelo consumo";
export const CONTAS_NAO_INFORMADAS = "Água, luz e gás: não informados neste anúncio, pergunte antes de pedir";

const positivo = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function composicaoDeCustos(p: Property): ComposicaoCustos {
  const mes = calcularTotalMensal(p);
  const mensais: LinhaComposicao[] = [];
  for (const l of mes.linhas) {
    if (l.chave === "mensal") mensais.push({ chave: "aluguel", rotulo: ROTULO_ALUGUEL, valor: formatBRL(l.valor) });
    else if (l.chave === "condominio") mensais.push({ chave: "condominio", rotulo: "Condomínio", valor: formatBRL(l.valor) });
    else if (l.chave === "contas") mensais.push({ chave: "contas", rotulo: ROTULO_CONTAS_FIXAS, valor: formatBRL(l.valor) });
    else if (l.chave === "limpeza" && !l.incluida) mensais.push({ chave: "limpeza", rotulo: l.rotulo, valor: formatBRL(l.valor) });
  }
  const meses = mesesDoCartao(undefined, p.minPeriodDays);
  // A20: o valor da estadia mínima e o total com as limpezas, pela função única do anúncio.
  const vt = valorETotalDoAnuncio(p, meses);
  const foraDoMes: LinhaComposicao[] = [];
  if (positivo(p.prepFee)) foraDoMes.push({ chave: "preparo", rotulo: ROTULO_PREPARO, valor: formatBRL(p.prepFee) });
  if (p.checkoutCleaningEnabled && positivo(p.checkoutCleaningFee))
    foraDoMes.push({ chave: "saida", rotulo: ROTULO_SAIDA, valor: formatBRL(p.checkoutCleaningFee) });
  const pet = p.petsAllowed ? textoValorPet(p.petsRegras) : null;
  if (pet) {
    const [rotulo, resto] = pet.split(" R$ ");
    foraDoMes.push({ chave: "pet", rotulo: `${rotulo} (${resto.replace(/^[\d.,]+ — /, "")})`, valor: `R$ ${resto.split(" — ")[0]}` });
  }
  const caucao = caucaoDoPrimeiroBloco(p.monthlyPrice, p.minPeriodDays);
  if (caucao) foraDoMes.push({ chave: "caucao", rotulo: ROTULO_CAUCAO, valor: formatBRL(caucao.valor) });
  const contas = situacaoDasContas(p);
  return {
    mensais,
    totalMes: formatBRL(mes.total),
    rotuloPeriodo: vt.valor.rotulo,
    totalPeriodo: vt.valor.valor,
    rotuloTotalEstadia: vt.total.rotulo,
    totalEstadia: vt.total.valor,
    foraDoMes,
    contasAParte: contas === "medidas" ? CONTAS_MEDIDAS : contas === "nao_informadas" ? CONTAS_NAO_INFORMADAS : null,
    taxaViva: TAXA_VIVA,
    nota: NOTA_COMPOSICAO,
  };
}
