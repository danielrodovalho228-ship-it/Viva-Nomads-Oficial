/*
  Proposta e contrato, fatia 1 (mockups aprovados de 12/12/2026, celular e computador): as regras puras das telas da
  proposta. Sem banco, sem tela. Os valores vêm sempre da versão da proposta (guardada no aceite: #4563); aqui só se
  decide o que se mostra.
   - o prazo da resposta ("faltam 23 horas"), para quem espera e para quem responde;
   - o resumo do aceite (total por mês, o que se paga na entrada e a caução), com as mesmas contas da proposta;
   - a contraproposta recebida: o que a outra parte ofereceu e o que era a proposta anterior;
   - a proposta expirada: reenviar abre uma proposta nova a partir desta.
*/

/** Nota sob os valores ao montar (tela 1): os valores ficam guardados no aceite. */
export const TEXTO_VALORES_NO_ACEITE = "Estes valores ficam guardados no aceite. Se o anúncio mudar depois, esta proposta não muda.";
/** Nota sob o botão de envio (tela 1 e prévia). */
export const textoChegaNaConversa = (nome: string) => `A proposta chega para ${nome} na conversa e em Pedidos. Nada é cobrado agora.`;
/** Título da prévia (tela 14). */
export const tituloDaPrevia = (nome: string) => `É assim que ${nome} vai ver`;
/** A frase do que acontece ao aceitar (tela 4): o que o código faz hoje — os valores ficam guardados e vão ao contrato. */
export const TEXTO_AO_ACEITAR =
  "Ao aceitar, estes valores ficam guardados e entram no contrato, que os dois lados assinam. Se o anúncio mudar depois, o combinado não muda.";
/** A proposta expirada, para quem a enviou (tela 12). */
export const TEXTO_EXPIRADA_DONO = "Não houve resposta dentro do prazo e a proposta fechou. Nada foi cobrado a ninguém.";
export const TEXTO_REENVIAR = "Reenviar abre uma proposta nova, com prazo novo e os mesmos valores. Pode ajustar antes de enviar.";

const H = 3_600_000;

/**
 * O tempo que falta para responder, em horas inteiras arredondadas para cima (faltam 23h10 → "24 horas"). Até 48 horas,
 * em horas; depois, em dias (também para cima). null = o prazo já passou (ou a data é ilegível).
 */
export function prazoDaResposta(validaAte: string | null | undefined, agoraMs: number): { horas: number; texto: string } | null {
  const fim = validaAte ? Date.parse(validaAte) : NaN;
  if (!Number.isFinite(fim) || fim <= agoraMs) return null;
  const horas = Math.ceil((fim - agoraMs) / H);
  if (horas <= 48) return { horas, texto: horas === 1 ? "1 hora" : `${horas} horas` };
  const dias = Math.ceil(horas / 24);
  return { horas, texto: `${dias} dias` };
}

/** A pílula do prazo (telas 2, 3 e 11): quem espera vê "faltam…", quem responde vê "Responde em até…". */
export function pilulaDoPrazo(o: { validaAte: string | null | undefined; agoraMs: number; minhaVez: boolean }): string | null {
  const p = prazoDaResposta(o.validaAte, o.agoraMs);
  if (!p) return null;
  if (o.minhaVez) return `Responde em até ${p.texto}`;
  return `Aguardando a resposta · ${p.horas === 1 ? "falta" : "faltam"} ${p.texto}`;
}

/** O título do detalhe para quem enviou e espera (tela 2) e para quem recebe uma contraproposta (tela 11). */
export function tituloDaProposta(o: { papel: "owner" | "tenant"; vez: "owner" | "tenant"; aberta: boolean; versao: number; outraParte: string }): string | null {
  if (!o.aberta) return null;
  const minhaVez = o.papel === o.vez;
  if (!minhaVez) return "Proposta enviada";
  if (o.versao > 1) return `${primeiroNome(o.outraParte)} contrapropôs`;
  return o.papel === "tenant" ? "A sua proposta" : null;
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] || nome;

/** "R$ 4.100 por mês por 4 meses" — a linha curta de uma versão (a proposta anterior na contraproposta, tela 11). */
export function linhaDaVersao(o: { totalPorMes: number; periodo: string }, formatar: (v: number) => string): string {
  return `${formatar(o.totalPorMes)} por mês · ${o.periodo}`;
}

/** O resumo do aceite (tela 4): na entrada paga-se o 1º pagamento; a caução vai ao lado. */
export function resumoDoAceite(o: { totalPorMes: number; primeiroPagamento: number; caucao: number | null }): {
  totalPorMes: number;
  naEntrada: number;
  caucao: number | null;
} {
  return { totalPorMes: o.totalPorMes, naEntrada: o.primeiroPagamento, caucao: o.caucao && o.caucao > 0 ? o.caucao : null };
}

/** Reenviar a proposta expirada (tela 12): a montagem a partir do mesmo interessado, preenchida com esta proposta. */
export function hrefReenviar(o: { leadId: string; propostaId: string }): string {
  return `/dashboard/orcamentos/nova?interessado=${encodeURIComponent(o.leadId)}&de=${encodeURIComponent(o.propostaId)}`;
}
