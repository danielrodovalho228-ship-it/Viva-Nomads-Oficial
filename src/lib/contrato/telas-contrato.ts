/*
  Proposta e contrato, fatia 2 (mockups aprovados de 12/12/2026): as regras puras das telas do contrato. Sem banco,
  sem tela. A assinatura continua no serviço de hoje (o código por e-mail); aqui só se decide o que se mostra:
   - o estado das assinaturas, a vez de cada lado (telas 5, 6 e 13);
   - o prazo da assinatura: a data de entrada (a âncora que fecha a assinatura, E1283) e o que acontece se passar;
   - o lembrete à outra parte: uma mensagem pronta na MESMA conversa das Mensagens, no máximo uma por dia;
   - a entrada depois das duas assinaturas (tela 7): o 1.º pagamento e a caução, pagos direto ao proprietário;
   - os documentos do contrato (tela 9): a regra decidida do documento fiscal de quem recebe.
*/

export type Papel = "proprietario" | "inquilino";
export type EstadoAssinatura = "assinou" | "sua_vez" | "a_espera" | "nao_assinou";

const H = 3_600_000;
const FUSO = "America/Sao_Paulo";

/** "12/12/2026 às 09:12" no horário de Brasília (o mesmo das outras datas com hora da plataforma). */
export function dataHoraBR(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

export interface LinhaAssinatura {
  quem: Papel;
  nome: string;
  estado: EstadoAssinatura;
  texto: string;
}

/**
 * O estado das assinaturas, a moradora primeiro (como no mockup). Quem já assinou: a data e a hora. Quem falta: "A sua
 * vez de assinar" para quem vê; "Ainda não assinou" para a outra parte quando quem vê já assinou; senão "À espera".
 * Com a assinatura fechada (a entrada passou sem as duas), quem falta "Não assinou".
 */
export function assinaturasDoContrato(o: {
  papel: Papel;
  nomes: { proprietario: string; inquilino: string };
  assinadoProprietarioEm: string | null;
  assinadoInquilinoEm: string | null;
  fechada: boolean;
}): LinhaAssinatura[] {
  const em: Record<Papel, string | null> = { proprietario: o.assinadoProprietarioEm, inquilino: o.assinadoInquilinoEm };
  const euAssinei = !!em[o.papel];
  return (["inquilino", "proprietario"] as const).map((quem) => {
    const assinou = em[quem];
    if (assinou) return { quem, nome: o.nomes[quem], estado: "assinou", texto: `Assinou em ${dataHoraBR(assinou)}` };
    if (o.fechada) return { quem, nome: o.nomes[quem], estado: "nao_assinou", texto: "Não assinou" };
    if (quem === o.papel) return { quem, nome: o.nomes[quem], estado: "sua_vez", texto: "A sua vez de assinar" };
    return { quem, nome: o.nomes[quem], estado: "a_espera", texto: euAssinei ? "Ainda não assinou" : "À espera" };
  });
}

/** O título do cartão do contrato (telas 5 e 13). */
export function tituloDasAssinaturas(o: { assinadoProprietarioEm: string | null; assinadoInquilinoEm: string | null; fechada: boolean }): string {
  const n = Number(!!o.assinadoProprietarioEm) + Number(!!o.assinadoInquilinoEm);
  if (n === 2) return "Assinado pelos dois lados";
  if (o.fechada) return "A assinatura fechou";
  return n === 1 ? "Falta uma assinatura" : "À espera das assinaturas";
}

/** "Faltam 9 horas para o prazo fechar" (até 48 h em horas, depois em dias; para cima). null = sem prazo ou já passou. */
export function prazoDaAssinatura(ancoraIso: string | null | undefined, agoraMs: number): string | null {
  const fim = ancoraIso ? Date.parse(ancoraIso) : NaN;
  if (!Number.isFinite(fim) || fim <= agoraMs) return null;
  const horas = Math.ceil((fim - agoraMs) / H);
  const texto = horas <= 48 ? (horas === 1 ? "1 hora" : `${horas} horas`) : `${Math.ceil(horas / 24)} dias`;
  return `${horas === 1 ? "Falta" : "Faltam"} ${texto} para o prazo fechar`;
}

/** O que acontece se o prazo passar (tela 13): a regra de hoje (E1283), sem prometer cancelamento nem cobrança. */
export const TEXTO_SE_O_PRAZO_PASSAR =
  "Se o prazo passar: sem as duas assinaturas até a data de entrada, este contrato já não pode ser assinado. Para seguir, combinem uma nova data de entrada e façam um novo fechamento.";

/** O texto do lembrete, na conversa (tela 13). Começa sempre por este prefixo: é por ele que se conta um por dia. */
export const PREFIXO_LEMBRETE = "Lembrete da Viva:";
export const textoDoLembrete = (nome: string) =>
  `${PREFIXO_LEMBRETE} ${nome}, falta a sua assinatura no contrato. Abra o contrato na Viva para assinar antes da data de entrada.`;
export const TEXTO_LEMBRETE_REGRA = "O lembrete vai pela conversa, com notificação. Um lembrete por dia, no máximo.";
export const MSG_LEMBRETE_NAO_CABE = "O lembrete só vale para quem já assinou, com a outra assinatura em falta e o prazo aberto.";
export const MSG_LEMBRETE_JA_ENVIADO = "Já foi enviado um lembrete nas últimas 24 horas. Pode enviar outro amanhã.";

/** Pode lembrar outra vez? Um por dia: o último lembrete tem de ter mais de 24 horas. */
export function podeLembrar(ultimoIso: string | null | undefined, agoraMs: number): boolean {
  const t = ultimoIso ? Date.parse(ultimoIso) : NaN;
  return !Number.isFinite(t) || agoraMs - t >= 24 * H;
}

/** Quem pode pedir o lembrete: uma parte que já assinou, com a outra em falta e a assinatura ainda aberta. */
export function lembreteCabe(o: { papel: Papel; assinadoProprietarioEm: string | null; assinadoInquilinoEm: string | null; fechada: boolean; status: string }): boolean {
  if (o.status !== "ativo" || o.fechada) return false;
  const eu = o.papel === "proprietario" ? o.assinadoProprietarioEm : o.assinadoInquilinoEm;
  const outro = o.papel === "proprietario" ? o.assinadoInquilinoEm : o.assinadoProprietarioEm;
  return !!eu && !outro;
}

/**
 * A entrada depois das duas assinaturas (tela 7): o 1.º pagamento (com a limpeza de preparo) e a caução. A Viva não
 * recebe estes valores: vão direto ao proprietário (a regra de hoje). null = sem as duas assinaturas.
 */
export function entradaDoContrato(o: { assinadoPelasDuas: boolean; primeiroPagamento: number; caucao: number | null }): { primeiroPagamento: number; caucao: number | null; total: number } | null {
  if (!o.assinadoPelasDuas || !(o.primeiroPagamento > 0)) return null;
  const caucao = o.caucao && o.caucao > 0 ? o.caucao : null;
  return { primeiroPagamento: o.primeiroPagamento, caucao, total: Math.round((o.primeiroPagamento + (caucao ?? 0)) * 100) / 100 };
}
export const TEXTO_ENTRADA_DIRETA = "O pagamento da entrada vai direto ao proprietário, como combinado no contrato. A Viva não recebe esse valor.";

/**
 * Os documentos do contrato (tela 9): a regra decidida do documento fiscal de quem recebe. A cada pagamento confirmado,
 * recibo se quem recebe for CPF (a plataforma gera), nota fiscal se for CNPJ (quem recebe emite e anexa).
 */
export const TEXTO_REGRA_DOCUMENTO_FISCAL =
  "A cada pagamento confirmado, o documento fiscal de quem recebe entra aqui: recibo se for CPF, nota fiscal se for CNPJ.";

/** O documento fiscal de cada pagamento, pelo tipo de quem recebe (o proprietário): CPF = recibo; CNPJ = nota fiscal. */
export function documentoFiscalDeQuemRecebe(tipoPessoa: string | null | undefined): "recibo" | "nota" | null {
  if (tipoPessoa === "pf") return "recibo";
  if (tipoPessoa === "pj") return "nota";
  return null;
}
