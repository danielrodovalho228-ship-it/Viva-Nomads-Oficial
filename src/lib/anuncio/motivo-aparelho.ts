import { CHAVE_MOTIVOS_APARELHO, motivosGuardados } from "./perto-motivo.ts";

/*
  O motivo da estadia de quem não entrou, guardado NESTE APARELHO (o navegador). Defeito do Gerente (prova do Zeus,
  14/12): com o armazenamento do site bloqueado, o setItem falhava em silêncio e a tela prometia "fica neste aparelho".
  Aqui o aparelho só conta como "guarda" se aceitar escrever e devolver o que se escreveu; quem chama decide a frase.
*/

const SONDA = "vn:sonda-aparelho";

/** O armazenamento do aparelho, ou null quando o navegador não deixa guardar (bloqueado, cota zero, modo privado). */
export function armazenamentoDoAparelho(obter: () => Storage): Storage | null {
  try {
    const s = obter();
    s.setItem(SONDA, "1");
    const ok = s.getItem(SONDA) === "1";
    s.removeItem(SONDA);
    return ok ? s : null;
  } catch {
    return null;
  }
}

/** Grava e confere a releitura: true só se a escolha ficou mesmo no aparelho. */
export function gravarMotivosNoAparelho(s: Storage | null, valor: { motivos: readonly string[]; saude: boolean }): boolean {
  if (!s) return false;
  const texto = JSON.stringify({ motivos: valor.motivos, saude: valor.saude });
  try {
    s.setItem(CHAVE_MOTIVOS_APARELHO, texto);
    return s.getItem(CHAVE_MOTIVOS_APARELHO) === texto;
  } catch {
    return false;
  }
}

/** O que o aparelho guardou, com a regra de sempre (saúde só com a autorização guardada). */
export function lerMotivosDoAparelho(s: Storage | null): { motivos: string[] | null; saudeConsentida: boolean } {
  if (!s) return { motivos: null, saudeConsentida: false };
  try {
    const j = JSON.parse(s.getItem(CHAVE_MOTIVOS_APARELHO) ?? "null") as { motivos?: unknown; saude?: unknown } | null;
    if (!j) return { motivos: null, saudeConsentida: false };
    const saude = j.saude === true;
    return {
      motivos: motivosGuardados({ motivos_estadia: j.motivos, motivo_saude_consentido_em: saude ? "aparelho" : null, motivo_estadia: null }),
      saudeConsentida: saude,
    };
  } catch {
    return { motivos: null, saudeConsentida: false };
  }
}

/** Folga entre o botão e a barra fixa, em px. */
const FOLGA_BARRA = 12;

/**
 * Z-070 (prova do Zeus, 13/12): quanto rolar para o "Salvar o motivo" ficar acima da barra fixa do celular (ou do fim da
 * janela, sem barra). 0 quando já está à vista ou quando está fora da janela (não puxa a página de quem lê outra parte).
 */
export function deslocamentoAcimaDaBarra(botao: { topo: number; fundo: number }, alturaJanela: number, topoBarra: number | null): number {
  if (botao.topo >= alturaJanela || botao.fundo <= 0) return 0;
  const limite = Math.min(alturaJanela, topoBarra !== null && topoBarra > 0 ? topoBarra : alturaJanela) - FOLGA_BARRA;
  return botao.fundo > limite ? botao.fundo - limite : 0;
}

/** Z-070: a escolha mostrada (por ordem) é diferente da salva? Então a tela diz "Escolha ainda não salva.". */
export function escolhaNaoSalva(escolhas: readonly string[], salvos: readonly string[] | null): boolean {
  return escolhas.filter(Boolean).join("|") !== (salvos ?? []).filter(Boolean).join("|");
}
