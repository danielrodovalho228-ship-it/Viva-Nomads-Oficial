/*
  E1467, fatia 3 (painéis da área logada, desenho aprovado em 12/12/2026): o Início do morador com a estadia a chegar —
  a contagem dos dias, a entrada (paga, ou recebida no do dono: §79), a caução e a conferência de entrada. Tudo sai do que o contrato já guarda (o
  checklist antes da entrada, a mesma fonte da página da estadia): nada aqui inventa estado nem mecânica.
   - A caução diz o que o checklist diz (paga direto ao proprietário: CAUCAO_FRASE); o "guardada na Viva" do desenho
     não entra — o texto regulado diz o contrário (relatado no PR).
   - A conferência de entrada é a das duas partes (com o prazo); o desenho mostra uma vistoria agendada com um avaliador
     da Viva, mecânica que o contrato não tem (relatado no PR).
  Puro: sem React, sem banco.
*/
import type { ItemChecklist } from "../estadia/estadia.ts";
import { TEXTOS_ESTADIA_A_CHEGAR } from "./textos-por-modo.ts";

export interface EntradaAChegar {
  /** Dias até a entrada (0 = hoje). */
  dias: number;
  /** Dia da entrada (AAAA-MM-DD). */
  inicio: string;
  numeroContrato: string;
  assinadoPelasDuas: boolean;
  /** Soma do 1º pagamento (aluguel) registrado e não anulado; null = não há. */
  valorEntrada: number | null;
  /** A caução do contrato (0 = sem caução). */
  valorCaucao: number;
  checklist: readonly ItemChecklist[];
  /** E1467 (cura da ronda de produção): de que lado se lê. Sem ele, o do morador (como na fatia 3). */
  papel?: "inquilino" | "proprietario";
}

export interface CartaoAChegar {
  titulo: string;
  quando: string;
  contrato: string;
  linhas: { id: "entrada" | "caucao" | "conferencia" | "instrucoes"; rotulo: string; valor: string | null; detalhe: string; feito: boolean }[];
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "10 de fevereiro" (o dia da entrada, sem o ano). */
export function diaPorExtenso(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return m >= 1 && m <= 12 && d ? `${d} de ${MESES[m - 1]}` : iso;
}

export function tituloDaContagem(dias: number, papel: "inquilino" | "proprietario" = "inquilino"): string {
  // E1467 (cura): o proprietário lê a estadia do morador que chega — "a próxima estadia", não "a sua". §79: da fonte única.
  const quem = TEXTOS_ESTADIA_A_CHEGAR.inicioDaContagem[modoDoPapel(papel)];
  if (dias <= 0) return `${quem} começa hoje`;
  if (dias === 1) return `${quem} começa amanhã`;
  return `${quem} começa em ${dias} dias`;
}

/** §79: o modo dos textos é o papel da conta neste contrato (sem papel, o do morador, como na fatia 3). */
const modoDoPapel = (papel: "inquilino" | "proprietario" | undefined): "owner" | "tenant" => (papel === "proprietario" ? "owner" : "tenant");

/** O cartão da estadia a chegar (só antes da entrada; depois, null). */
export function cartaoAChegar(e: EntradaAChegar): CartaoAChegar | null {
  if (!Number.isFinite(e.dias) || e.dias < 0 || !e.inicio) return null;
  const item = (k: ItemChecklist["chave"]) => e.checklist.find((i) => i.chave === k);
  const pag = item("primeiro_pagamento");
  const cau = item("caucao");
  const conf = item("conferencia");
  const linhas: CartaoAChegar["linhas"] = [];
  if (pag) {
    linhas.push({
      id: "entrada",
      // §79: o dono recebe a entrada, o morador paga-a (o mesmo dado, as palavras de quem lê).
      rotulo: pag.feito ? TEXTOS_ESTADIA_A_CHEGAR.entradaFeita[modoDoPapel(e.papel)] : "1º pagamento",
      valor: e.valorEntrada && e.valorEntrada > 0 ? brl(e.valorEntrada) : null,
      detalhe: pag.detalhe,
      feito: pag.feito,
    });
  }
  if (cau) linhas.push({ id: "caucao", rotulo: "Caução", valor: e.valorCaucao > 0 ? brl(e.valorCaucao) : null, detalhe: cau.detalhe, feito: cau.feito });
  if (conf) linhas.push({ id: "conferencia", rotulo: conf.rotulo, valor: null, detalhe: conf.detalhe, feito: conf.feito });
  // E1467 (cura): as instruções de chegada são o que o proprietário prepara antes da entrada (o checklist só as tem do lado dele).
  const instr = item("instrucoes");
  if (instr) linhas.push({ id: "instrucoes", rotulo: instr.rotulo, valor: null, detalhe: instr.detalhe, feito: instr.feito });
  return {
    titulo: tituloDaContagem(e.dias, e.papel),
    quando: `Entrada em ${diaPorExtenso(e.inicio)}`,
    contrato: `Contrato ${e.numeroContrato}${e.assinadoPelasDuas ? `, ${TEXTOS_ESTADIA_A_CHEGAR.assinadoPelasDuas[modoDoPapel(e.papel)]}` : ""}`,
    linhas,
  };
}
