/*
  E1436, divergência 5 do #4699 (Gerente, 14/12, aprovado): o chip de estado do celular, por baixo de
  "Etapa N de 10 · Nome" (mockup e1436-cadastro-completo-celular, a linha `.prog .st`: "✓ Tipo · faltam 9 etapas").
  As regras aprovadas:
   • relógio, sem visto, enquanto a análise das fotos corre ("Fotos a analisar · faltam 7 etapas");
   • um só visto, e só quando a etapa está completa de verdade; nunca com a análise das fotos pendente ou falhada;
   • a contagem é a real: as OUTRAS etapas que ainda não estão completas (a revisão só se completa ao publicar);
   • a revisão não tem chip (já diz "Falta 1 item para publicar").
  "Completa" sai do índice dos passos (indice-passos.ts, a mesma conferência da Revisão): a etapa atual sem nada por
  fazer; as outras no estado "feito" (visitadas e sem pendência). Na etapa das fotos, também a análise terminada.
  O visto e o relógio são ícones (Prompt 47: nenhum emoji na interface). PURO.
  Roda: node --test src/lib/anuncio/e1436-chip-etapa.test.ts
*/
import type { EstadoAnalise } from "../ai/analise-fotos-controle.ts";
import { precisaReanalisar } from "../ai/fotos-prompt.ts";

export type AnaliseFotosChip = "analisando" | "feita" | "falhou" | "pendente" | "sem_analise";

export interface ChipEtapa {
  icone: "visto" | "relogio" | null;
  texto: string;
}

/** O nome do chip, por posição (o do mockup: "Disponibilidade", e não "Datas" da pílula). A revisão não tem chip. */
const NOME_CHIP = ["Tipo", "Endereço", "Fotos", "Detalhes", "Regras", "Preço", "Disponibilidade", "Título", "Documentos"] as const;
const POS_FOTOS = 2;
const POS_REVISAO = 9;

/**
 * O estado da análise das fotos para o chip. "feita" sai das fotos já analisadas (o rascunho guarda-as: ao recarregar,
 * o ecrã volta "parada" mas a análise está feita). Na edição de um anúncio publicado a análise não corre: "sem_analise".
 */
export function analiseFotosDoChip(p: { iaEstado: EstadoAnalise; analisadas: readonly string[]; fotos: readonly string[]; editando: boolean }): AnaliseFotosChip {
  if (p.editando) return "sem_analise";
  if (p.iaEstado === "analisando") return "analisando";
  if (p.iaEstado === "erro") return "falhou";
  return p.analisadas.length > 0 && !precisaReanalisar(p.analisadas, p.fotos) ? "feita" : "pendente";
}

export function chipDaEtapa(p: {
  atual: number;
  passos: readonly { estado: string; faltam: readonly string[] }[];
  analiseFotos: AnaliseFotosChip;
}): ChipEtapa | null {
  if (p.atual < 0 || p.atual >= NOME_CHIP.length) return null;
  const analiseOk = p.analiseFotos === "feita" || p.analiseFotos === "sem_analise";
  const completa = (j: number) => {
    if (j === POS_REVISAO) return false;
    const s = p.passos[j];
    if (!s) return false;
    const semPendencia = j === p.atual ? s.faltam.length === 0 : s.estado === "feito";
    return semPendencia && (j !== POS_FOTOS || analiseOk);
  };
  let n = 0;
  for (let j = 0; j < p.passos.length; j++) if (j !== p.atual && !completa(j)) n++;
  const resto = n === 0 ? "não falta mais nenhuma etapa" : n === 1 ? "falta 1 etapa" : `faltam ${n} etapas`;
  if (p.atual === POS_FOTOS && p.analiseFotos === "analisando") return { icone: "relogio", texto: `Fotos a analisar · ${resto}` };
  return { icone: completa(p.atual) ? "visto" : null, texto: `${NOME_CHIP[p.atual]} · ${resto}` };
}
