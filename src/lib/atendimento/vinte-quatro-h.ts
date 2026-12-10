/**
 * E1385 (ORDEM-DUET-2258) — o "24 h" de ATENDIMENTO lia-se como promessa e saiu da ajuda e do botão. Detector PURO:
 * devolve cada "24 h" (ou "24h", "24 horas") que fique a menos de JANELA_24H caracteres de uma palavra do atendimento,
 * antes ou depois, sem distinguir maiúsculas. "sessão de 24 h" e "aviso das 24 h" não são atendimento e não se apanham.
 */
export const JANELA_24H = 60;
export const PALAVRAS_DE_ATENDIMENTO = ["assistente", "atendimento", "suporte", "chat", "responde", "falar com"] as const;

export function vinteQuatroHDeAtendimento(texto: string): string[] {
  const minusculo = texto.toLowerCase();
  const achados: string[] = [];
  for (const m of minusculo.matchAll(/(?<!\d)24\s?h(?:oras)?\b/g)) {
    const inicio = m.index;
    const fim = inicio + m[0].length;
    const perto = PALAVRAS_DE_ATENDIMENTO.some((palavra) => {
      for (let k = minusculo.indexOf(palavra); k !== -1; k = minusculo.indexOf(palavra, k + 1)) {
        const intervalo = k + palavra.length <= inicio ? inicio - (k + palavra.length) : k >= fim ? k - fim : 0;
        if (intervalo < JANELA_24H) return true;
      }
      return false;
    });
    if (perto) achados.push(texto.slice(Math.max(0, inicio - JANELA_24H), fim + JANELA_24H));
  }
  return achados;
}
