/*
  E1458 · B. Confirmar a identidade (mockup 56539943, aprovado pelo Daniel) — a regra PURA das 4 telas e os textos.
  Porquê → a foto do documento → a selfie → o selo. A captura é o passo hospedado da CAF; a Viva guarda só o resultado
  (o laudo em tenant_verifications) e nunca os documentos. O estado vem da fonte única (estadoIdentidade).
*/
import type { ChaveIdentidade } from "./estado.ts";
import { CAF_VALIDADE_MESES } from "../caf/validade.ts";

export type PassoIdentidade = "porque" | "documento" | "selfie";
export type TelaIdentidade = PassoIdentidade | "confirmada";

/** Com o laudo válido, é sempre o selo; sem ele, o passo em que a pessoa está. */
export function telaIdentidade(estado: ChaveIdentidade, passo: PassoIdentidade): TelaIdentidade {
  return estado === "confirmada" ? "confirmada" : passo;
}

/** Quando foi confirmada: a validade menos os 12 meses (o inverso de validadeDoLaudo). */
export function confirmadaEm(validoAte: string | null | undefined): Date | null {
  const fim = new Date(String(validoAte ?? ""));
  if (!Number.isFinite(fim.getTime())) return null;
  fim.setUTCMonth(fim.getUTCMonth() - CAF_VALIDADE_MESES);
  return fim;
}

const diaSP = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/** "confirmada hoje" ou "confirmada em dd/mm/aaaa", no fuso de Brasília. */
export function quandoConfirmada(validoAte: string | null | undefined, agora: Date): string {
  const em = confirmadaEm(validoAte);
  if (!em) return "confirmada";
  const dia = diaSP(em);
  return dia === diaSP(agora) ? "confirmada hoje" : `confirmada em ${dia}`;
}

/** A volta só para um caminho do próprio site ("/…", nunca "//…" nem "/\…"); senão, o painel. */
export function voltarSeguro(v: string | null | undefined): string {
  const s = String(v ?? "");
  return /^\/(?![/\\])/.test(s) ? s : "/dashboard";
}

export const TEXTOS_IDENTIDADE = {
  porque: {
    titulo: "Confirmar a identidade",
    sub: (nome: string) => `${nome} · leva cerca de 2 minutos`,
    secao: "Para que serve",
    parceira: "A confirmação é feita pela CAF, a nossa parceira de identidade. A Viva recebe só o resultado: confirmada ou não. Os seus documentos não ficam na Viva.",
    cta: "Começar a confirmação",
    nota: "Sem a confirmação, continua a ver as casas. Ela só é pedida quando vai falar ou pedir.",
  },
  documento: {
    titulo: "A foto do documento",
    sub: "Passo 1 de 2 · RG ou CNH",
    moldura: ["Enquadre o documento inteiro aqui", "com a foto virada para si"] as const,
    dica: "Num lugar com luz, sem reflexo e sem cortar os cantos. Só a frente, se for a CNH aberta.",
    cta: "Tirar a foto",
    nota: "A foto vai directa para a CAF, a parceira que confere.",
  },
  selfie: {
    titulo: "A sua foto",
    sub: "Passo 2 de 2 · prova de que é você",
    moldura: ["O seu rosto", "dentro do círculo"] as const,
    dica: "Sem óculos de sol e sem boné. A foto é comparada com a do documento.",
    quem: "Quem confere é a CAF. A Viva guarda só o resultado da conferência.",
    cta: "Tirar a foto",
  },
  confirmada: {
    titulo: "Identidade confirmada",
    sub: (nome: string, quando: string) => `${nome} · ${quando}`,
    secao: "O seu selo",
    selo: "Identidade confirmada",
    onde: "Ele aparece no seu perfil, nos seus pedidos e nas suas perguntas, para o proprietário saber com quem está a falar.",
    linhas: [
      ["Vale por", `${CAF_VALIDADE_MESES} meses`],
      ["Checagens regulares", "Em dia"],
    ] as [string, string][],
    aviso: "Perto do fim da validade, avisamos para confirmar outra vez. Leva 2 minutos.",
    cta: "Voltar",
  },
  indisponivel: "A captura da CAF ainda não está ligada. Use a verificação de hoje, em Conta › Confiança e segurança.",
  erro: "Não foi possível confirmar agora. Tente de novo em instantes.",
};
