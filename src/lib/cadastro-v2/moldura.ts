/*
  E1328 (Cadastro v2, etapa C) — os textos e as contas da MOLDURA das telas novas do cadastro. PURO.
  A moldura é a mesma no protótipo (laboratorio/prototipos/cadastro) e no assistente real (dashboard/imoveis/novo): os dois
  desenham com os componentes de src/components/cadastro-v2 e leem daqui. Assim a tela real sai igual às capturas aprovadas.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-c-moldura.test.ts
*/

/** Os nomes curtos das 10 etapas, os da barra do topo ("3 de 10 · Endereço"; do coordenador). */
export const NOMES_ETAPAS = ["Tipo", "Fotos", "Endereço", "Detalhes", "Comodidades", "Regras", "Título e descrição", "Preço", "Disponibilidade", "Revisão"] as const;

export const TOTAL_ETAPAS_MOLDURA = NOMES_ETAPAS.length;

/** Barra do topo: "3 de 10 · Endereço" (do coordenador). */
export const passoDoTopo = (n: number, total: number, nome: string) => `${n} de ${total} · ${nome}`;

/** Rodapé fixo (do coordenador: "Voltar", "Continuar"). */
export const ROTULOS_RODAPE = { voltar: "Voltar", continuar: "Continuar" } as const;

/** W-2 (do coordenador): a caixa perto do "Continuar". */
export const PARA_PUBLICAR_FALTA = "Para publicar, falta:";

/** Telemóvel: o botão que abre a prévia numa folha (do coordenador). */
export const VER_PREVIA = "Ver prévia";

/**
 * Passo 3 (do coordenador, 05/12): quando o endereço exato aparece. Vale no protótipo e no assistente real.
 */
export const FRASE_ENDERECO_EXATO = "O endereço exato só aparece depois que você aceita a candidatura ou confirma uma visita presencial.";

/**
 * E1432 (mockup aprovado): a ajuda do Passo 3 diz o que fazer; a privacidade passou para o aviso que abre a etapa e para
 * a vista pública (FRASE_ENDERECO_EXATO continua a regra).
 */
export const AJUDA_ENDERECO = "Digite o CEP ou o começo do endereço. A Viva preenche o resto para você.";

/**
 * "Guardado há 2 s" (do coordenador). Até um minuto, em segundos; até uma hora, em minutos (PROPOSTA DE TEXTO); depois,
 * a hora do salvamento (PROPOSTA DE TEXTO), porque "há 3 h" já não ajuda quem voltou ao rascunho.
 */
export function textoGuardado(segundos: number, hora: string | null): string {
  const s = Math.max(0, Math.floor(Number.isFinite(segundos) ? segundos : 0));
  if (s < 60) return `Guardado há ${s} s`;
  if (s < 3600) return `Guardado há ${Math.floor(s / 60)} min`;
  return hora ? `Guardado às ${hora}` : `Guardado há ${Math.floor(s / 3600)} h`;
}

/** A barra de progresso do rodapé, em passos fixos (sem estilo inline): o passo N de 10 enche N décimos. */
export const LARGURA_PROGRESSO: Record<number, string> = {
  1: "w-1/10",
  2: "w-2/10",
  3: "w-3/10",
  4: "w-4/10",
  5: "w-5/10",
  6: "w-6/10",
  7: "w-7/10",
  8: "w-8/10",
  9: "w-9/10",
  10: "w-full",
};

/** Estado de um passo na barra do topo: atual (verde cheio), falta algo para publicar (âmbar, W-2), feito (✓) ou a fazer. */
export type EstadoTopo = "atual" | "falta" | "feito" | "a-fazer";

export interface PassoTopo {
  n: number;
  nome: string;
  estado: EstadoTopo;
  faltam: readonly string[];
}

/** O texto do `title` (e do leitor de ecrã) de um passo da barra do topo. */
export const tituloPassoTopo = (p: PassoTopo) => (p.faltam.length > 0 ? `${p.nome}: ${p.faltam.join("; ")}` : p.nome);
