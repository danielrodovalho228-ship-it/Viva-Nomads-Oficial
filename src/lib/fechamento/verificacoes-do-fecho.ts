/*
  E1475 (decisão do Gerente, 13/12) — as 4 verificações por cartão da tela 15 "Fechamento". PURO
  (node --test src/lib/fechamento/e1475-verificacoes-por-cartao.test.ts).
  Cada valor vem de um dado lido no servidor: a identidade dos dois lados (a fonte única da identidade), a garantia e as
  assinaturas gravadas no contrato, a data de entrada do contrato com a hora das instruções de entrada, e a vistoria de
  entrada. "Não li" não é "não tem": a leitura que falhou mostra "—".
*/
import { identidadeParaOutraParte, type EstadoIdentidade } from "../identidade/estado.ts";
import { nomeDaGarantiaDoContrato } from "../fechamento-resumo.ts";
import type { GarantiaContrato } from "../guarantees.ts";

export const ROTULOS_VERIFICACOES = ["Identidade dos dois lados", "Garantia definida", "Contrato", "Entrega e vistoria de entrada"] as const;
export const REGRA_VERIFICACOES = "Cada passo fica guardado no contrato. Nada anda sem o passo anterior estar fechado.";
export const SEM_LEITURA = "—";

type Identidade = Pick<EstadoIdentidade, "estado"> | null;

export interface EntradaVerificacoes {
  identidades: { dono: Identidade; morador: Identidade } | "falhou";
  /** O contrato da linha; null = ainda não gerado. */
  contrato: { garantia: GarantiaContrato | string | null; assinadoDono: boolean; assinadoMorador: boolean; inicio: string | null } | null;
  /** As instruções de entrada e a vistoria de entrada do contrato; null = nada gravado; "falhou" = não se leu. */
  entrega: { horario: string | null; vistoriaEntrada: string | null } | null | "falhou";
}

export interface Verificacao {
  rotulo: (typeof ROTULOS_VERIFICACOES)[number];
  valor: string;
  feita: boolean;
}

function horaCurta(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

function identidade(e: EntradaVerificacoes["identidades"]): Omit<Verificacao, "rotulo"> {
  if (e === "falhou") return { valor: SEM_LEITURA, feita: false };
  const dono = identidadeParaOutraParte(e.dono as EstadoIdentidade | null).verificada;
  const morador = identidadeParaOutraParte(e.morador as EstadoIdentidade | null).verificada;
  if (dono && morador) return { valor: "Confirmada", feita: true };
  return { valor: !dono && !morador ? "Falta nos dois lados" : !dono ? "Falta a sua" : "Falta a do morador", feita: false };
}

function garantia(c: EntradaVerificacoes["contrato"]): Omit<Verificacao, "rotulo"> {
  const nome = nomeDaGarantiaDoContrato((c?.garantia ?? null) as GarantiaContrato | null);
  return nome ? { valor: nome, feita: true } : { valor: "Por definir", feita: false };
}

function contrato(c: EntradaVerificacoes["contrato"]): Omit<Verificacao, "rotulo"> {
  if (!c) return { valor: "Por gerar", feita: false };
  const n = Number(c.assinadoDono) + Number(c.assinadoMorador);
  return n === 2 ? { valor: "Assinado", feita: true } : { valor: n === 1 ? "Falta 1 assinatura" : "Por assinar", feita: false };
}

function entrega(c: EntradaVerificacoes["contrato"], e: EntradaVerificacoes["entrega"]): Omit<Verificacao, "rotulo"> {
  if (e === "falhou") return { valor: SEM_LEITURA, feita: false };
  if (e?.vistoriaEntrada === "assinada") return { valor: "Feita", feita: true };
  if (!c?.inicio) return { valor: "Por marcar", feita: false };
  const [, mes, dia] = c.inicio.split("-");
  return { valor: `${dia}/${mes}${e?.horario ? `, ${horaCurta(e.horario)}` : ""}`, feita: false };
}

export function verificacoesDoFecho(e: EntradaVerificacoes): Verificacao[] {
  const [r1, r2, r3, r4] = ROTULOS_VERIFICACOES;
  return [
    { rotulo: r1, ...identidade(e.identidades) },
    { rotulo: r2, ...garantia(e.contrato) },
    { rotulo: r3, ...contrato(e.contrato) },
    { rotulo: r4, ...entrega(e.contrato, e.entrega) },
  ];
}

/** E1471 F6+, tela 15 do mockup: o subtítulo da lista dos fechamentos. */
export const SUBTITULO_FECHOS = "Verificação, garantia, entrega e contrato, num fluxo só, por contrato.";
