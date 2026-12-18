/*
  E1458 · A. O pagamento com Pix (mockup 56539943-pix-e-identidade-celular, aprovado pelo Daniel) — regras PURAS.
  Cinco telas: escolher a forma, o código com o tempo a contar, a espera da confirmação, o confirmado com o recibo,
  e o código expirado (nada cobrado, a casa continua à espera). A tela segue o estado que o SERVIDOR devolver; o
  relógio do aparelho só antecipa o "expirou" quando o prazo de 30 minutos passa.
*/
import { CAUCAO_FRASE } from "../faixas.ts";

export const VALIDADE_PIX_MIN = 30;

export type StatusCobrancaPix = "pendente" | "aguardando_banco" | "paga" | "expirada";

/** A cobrança Pix como o servidor a devolve (nunca dados do banco do morador). */
export interface CobrancaPix {
  id: string;
  /** O "copia e cola" do Pix. */
  payload: string;
  /** A imagem do QR (data URL), quando o servidor a manda. */
  qr: string | null;
  expiraEm: string;
  status: StatusCobrancaPix;
  /** O morador copiou o código: volta a abrir já na espera. */
  copiadoEm: string | null;
  pagoEm: string | null;
}

export type TelaPix = "escolher" | "codigo" | "espera" | "confirmado" | "expirado";

export function telaDoPix(c: CobrancaPix | null, agoraMs: number): TelaPix {
  if (!c) return "escolher";
  if (c.status === "paga") return "confirmado";
  if (c.status === "expirada" || Date.parse(c.expiraEm) <= agoraMs) return "expirado";
  if (c.status === "aguardando_banco" || c.copiadoEm) return "espera";
  return "codigo";
}

const dois = (n: number) => String(n).padStart(2, "0");

/** O tempo que falta, mm:ss, arredondado para cima (o último segundo ainda vale); nunca negativo. */
export function relogioPix(expiraEm: string, agoraMs: number): string {
  const s = Math.max(0, Math.ceil((Date.parse(expiraEm) - agoraMs) / 1000));
  return `${dois(Math.floor(s / 60))}:${dois(s % 60)}`;
}

/** "R$ 8.450" quando é redondo e "R$ 8.450,50" quando tem centavos, como no mockup. */
export function brlPix(v: number): string {
  const redondo = Math.abs(v - Math.round(v)) < 0.005;
  const n = v.toLocaleString("pt-BR", { minimumFractionDigits: redondo ? 0 : 2, maximumFractionDigits: redondo ? 0 : 2 });
  return `R$ ${n}`;
}

export function rotuloDosMeses(meses: number): string {
  return meses === 1 ? "Primeiro mês" : `Primeiros ${meses} meses`;
}

export interface ItemPago {
  chave: "meses" | "preparo";
  rotulo: string;
  valor: number;
}

const centavos = (n: number) => Math.round(n * 100);

/** O que este Pix paga: os meses do primeiro bloco e a limpeza de preparo (sem a caução, que tem caminho próprio). */
export function itensDoPagamento(v: { valorMensal: number; meses: number; preparo: number }): { itens: ItemPago[]; total: number } {
  const itens: ItemPago[] = [{ chave: "meses", rotulo: rotuloDosMeses(v.meses), valor: centavos(v.valorMensal * v.meses) / 100 }];
  if (v.preparo > 0) itens.push({ chave: "preparo", rotulo: "Limpeza de preparo", valor: centavos(v.preparo) / 100 });
  return { itens, total: itens.reduce((s, i) => s + centavos(i.valor), 0) / 100 };
}

/** "10/12, às 14:32", na hora de Brasília. */
export function quandoFoiPago(iso: string): string {
  const p = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("day")}/${g("month")}, às ${g("hour")}:${g("minute")}`;
}

/** Com caução, a frase regulada (CAUCAO_FRASE), tal e qual: o "guardada na Viva" do mockup não está no ar. */
export function textoDoDocumento(caucao: number): string {
  const base = "O documento está nos documentos do contrato: recibo, se quem recebe é CPF; nota fiscal, se é CNPJ.";
  return caucao > 0 ? `${base} ${CAUCAO_FRASE}` : base;
}

export const TEXTOS_PIX = {
  escolher: {
    titulo: "Como quer pagar?",
    sub: (contrato: string, valor: number) => `Contrato ${contrato} · vence agora ${brlPix(valor)}`,
    rotulo: "Escolher a forma",
    pixNome: "Pix",
    pix: "Confirma na hora, a qualquer hora do dia.",
    cartaoNome: "Cartão",
    cartao: "À vista ou em parcelas, conforme o cartão.",
    cartaoIndisponivel: "O cartão ainda não está disponível. Use o Pix.",
    aviso: "O pagamento é feito dentro da Viva. Nunca pague por fora.",
    continuar: "Continuar com o Pix",
    continuarCartao: "Continuar com o cartão",
  },
  codigo: {
    titulo: "Pague com o Pix",
    sub: (valor: number, relogio: string) => `${brlPix(valor)} · o código expira em ${relogio}`,
    camera: "Aponte a câmera do banco",
    copieECole: "Ou copie o código e cole no aplicativo do banco:",
    copiar: "Copiar o código Pix",
    copiado: "Código copiado",
    mudaSozinha: "Assim que o banco confirmar, esta tela muda sozinha.",
  },
  espera: {
    titulo: "Aguardando o pagamento",
    sub: (valor: number, contrato: string) => `Pix de ${brlPix(valor)} · contrato ${contrato}`,
    destaque: "Estamos aguardando a confirmação do banco.",
    texto:
      "Pode sair desta tela. Avisamos por WhatsApp e e-mail assim que cair. Se já pagou, não pague outra vez: a confirmação pode levar alguns minutos.",
    voltar: "Voltar ao contrato",
  },
  confirmado: {
    titulo: "Pagamento confirmado",
    sub: (quando: string) => `Pix recebido · ${quando}`,
    oQue: "O que foi pago",
    total: "Total",
    instrucoes: "Ver as instruções de chegada",
  },
  expirado: {
    titulo: "O código expirou",
    nada: "Nada foi cobrado",
    texto: `O código Pix passou dos ${VALIDADE_PIX_MIN} minutos e já não vale. O contrato continua à sua espera, sem multa e sem perder a casa.`,
    quando: "Gere um código novo e pague quando quiser, dentro do prazo do contrato.",
    gerar: "Gerar um código novo",
    devolve: "Se pagou mesmo assim e o valor saiu da conta, ele volta sozinho pelo banco.",
  },
  indisponivel: "O pagamento pela Viva ainda não está disponível para este contrato.",
  erro: "Não conseguimos gerar o código agora. Tente de novo em instantes.",
} as const;
