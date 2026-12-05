/*
  E1324 (PR 2, W-4): enquanto a Certta está desligada, a identidade NÃO é condição para publicar. O cadastro diz isto
  com UMA frase (Passo 1 e revisão) e mostra a situação em quatro estados, decididos no SERVIDOR (estado-servidor.ts →
  situacaoIdentidadeDoServidor; a rota /api/caf/status devolve-a) — o navegador só mostra o rótulo. PURO.
    • verificada      — laudo válido, ou a conferência manual da equipa no registo (E1106);
    • recusada        — laudo válido no prazo, mas reprovado (sinal vermelho ou checagem falhou);
    • em_conferencia  — o envio está registado e o resultado ainda não chegou (linha sem laudo);
    • nao_enviada     — o resto (nunca enviou, ou o laudo venceu: enviar de novo).
*/
import { resumoDoLaudo, type LaudoCafGravado } from "../documento/conferencia-matricula.ts";

/** A frase única (dada no Canal, W-4). */
export const IDENTIDADE_OPCIONAL = "Verificar a sua identidade é opcional e não impede a publicação.";

export type SituacaoIdentidade = "nao_enviada" | "em_conferencia" | "verificada" | "recusada";

export const ROTULO_SITUACAO_IDENTIDADE: Record<SituacaoIdentidade, string> = {
  nao_enviada: "Não enviada",
  em_conferencia: "Em conferência",
  verificada: "Verificada",
  recusada: "Recusada",
};

export function situacaoIdentidade(e: { laudo: LaudoCafGravado | null; conferidaEquipe: boolean; simulavel: boolean }, agora: Date): SituacaoIdentidade {
  // Laudo simulado numa conta que não pode simular não conta (o mesmo critério de estadoIdentidadeDe).
  const laudo = e.laudo && e.laudo.caf_result?.simulado === true && !e.simulavel ? null : e.laudo;
  const r = resumoDoLaudo(laudo, agora, e.simulavel);
  if (r.feita && r.ok) return "verificada";
  if (e.conferidaEquipe) return "verificada";
  if (r.feita && !r.ok) return "recusada";
  if (laudo && !laudo.caf_result) return "em_conferencia";
  return "nao_enviada";
}
