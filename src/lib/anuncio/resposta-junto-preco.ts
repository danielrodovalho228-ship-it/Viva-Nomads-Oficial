/*
  E1454 fatia 1 — o tempo de resposta JUNTO AO PREÇO (mockup aprovado: relógio + "Lúcia costuma responder em até 12
  horas"). Só com dado real: o tempo medido das conversas do dono (metricaResposta, 3+ conversas) ou o do anúncio de
  exemplo. Dono novo, sem respostas ou sem nome: nenhuma linha (nada inventado).
*/

/** O primeiro nome do dono ("Lúcia B." → "Lúcia"); sem letra nenhuma → null. */
export function primeiroNome(nome: string | null | undefined): string | null {
  const p = String(nome ?? "").trim().split(/\s+/)[0] ?? "";
  // "Proprietário" é o rótulo de quem ainda não tem nome na página: não vira "Proprietário costuma responder".
  return /\p{L}/u.test(p) && !/^propriet[aá]ri[oa]$/i.test(p) ? p : null;
}

/**
 * `tempo` vem de tempoRespostaLabel ("em cerca de 3 horas", "em menos de 1 hora") ou de respostaExemploLabel
 * ("Costuma responder em até 12 horas").
 */
export function linhaRespostaJuntoAoPreco(nome: string | null | undefined, tempo: string | null | undefined): string | null {
  const quem = primeiroNome(nome);
  const t = String(tempo ?? "").trim().replace(/^Costuma responder\s+/i, "");
  if (!quem || !/^em\s/.test(t)) return null;
  return `${quem} costuma responder ${t}`;
}
