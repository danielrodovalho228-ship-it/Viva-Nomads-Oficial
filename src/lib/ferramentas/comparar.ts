/*
  E1471, fatia 4 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): comparar casas e o Preço
  justo de cada casa. PURO. O selo é o do motor (comparador-airbnb/comparacao.ts: decidirSelo, o dado vale
  DIAS_DADO_VALIDO dias, a reconsulta é semanal): aqui só se diz, por casa, o estado que o motor já decidiu — nenhuma
  regra nova.
*/
import { decidirSelo, DIAS_DADO_VALIDO, type EntradaSelo, type EstadoSelo } from "../comparador-airbnb/comparacao.ts";
import { dataBRT, diaBRT } from "../datas-brasilia.ts";

const DIA_MS = 86_400_000;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

export interface PrecoJustoDaCasa {
  estado: EstadoSelo;
  selo: boolean;
  /** Com o selo: o último dia em que o dado da consulta ainda vale (aaaa-mm-dd). */
  validoAte: string | null;
  /** Dias inteiros desde a última consulta ao Airbnb (null sem consulta). */
  diasDesdeConsulta: number | null;
  /** A frase da casa. */
  texto: string;
}

export function precoJustoDaCasa(e: EntradaSelo | null, agora: Date): PrecoJustoDaCasa {
  const d = decidirSelo(e, agora);
  const consultado = e?.consultadoEm ? Date.parse(e.consultadoEm) : NaN;
  const dias = Number.isFinite(consultado) ? Math.max(0, Math.floor((agora.getTime() - consultado) / DIA_MS)) : null;
  const base = { estado: d.estado, selo: d.selo, validoAte: null as string | null, diasDesdeConsulta: dias };
  switch (d.estado) {
    case "justo": {
      const fim = consultado + DIAS_DADO_VALIDO * DIA_MS;
      return { ...base, validoAte: diaBRT(fim), texto: `Selo válido até ${dataBRT(fim)}. A consulta ao Airbnb repete-se toda semana.` };
    }
    case "acima":
      return { ...base, texto: `Sem o selo: 30 noites no Airbnb saem por ${brl(d.avisoDono!.valorAirbnb)}. Para ganhar o selo, o total por mês precisa ficar até ${brl(d.avisoDono!.ate)}.` };
    case "suspenso":
      return { ...base, texto: `A última consulta ao Airbnb foi há ${dias} ${dias === 1 ? "dia" : "dias"}. O selo fica suspenso até a próxima consulta: o dado vale ${DIAS_DADO_VALIDO} dias.` };
    case "bloqueado":
      return { ...base, texto: "O anúncio do Airbnb não confere com esta casa (cidade ou quartos). Confira o link na edição do anúncio." };
    case "sem_dado":
      return { ...base, texto: "Ainda sem a comparação: a consulta ao Airbnb está pendente ou o calendário de lá não tem 30 noites livres." };
    default:
      return { ...base, texto: "Sem o link do anúncio no Airbnb: cole-o na edição do anúncio para comparar." };
  }
}

/** Só as casas publicadas (ativas ou pausadas) entram; o rascunho ainda não tem preço para comparar. */
export function casasParaComparar<T extends { status: string }>(imoveis: readonly T[]): T[] {
  return imoveis.filter((p) => p.status !== "draft");
}

export const SEM_CASAS = {
  titulo: "Nenhuma casa para comparar ainda",
  texto: "Quando você anunciar, as suas casas aparecem aqui lado a lado: o total por mês, os quartos e o selo Preço justo de cada uma.",
  acao: "Anunciar imóvel",
} as const;

export const UMA_CASA = "Com a segunda casa, a comparação fica lado a lado.";

/** Todas as ferramentas, sem casa: o aviso no grupo do dia a dia (os cartões continuam todos). PROPOSTA DE TEXTO. */
export const FERRAMENTAS_SEM_CASA = "Ganhos, agenda e recibos aparecem aqui com a sua primeira casa. Até lá, as de decidir já funcionam com o que você digitar.";
