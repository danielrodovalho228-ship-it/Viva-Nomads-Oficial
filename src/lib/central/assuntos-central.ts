/*
  Central da equipe, fatia 4f — "Suporte por assunto" (mockup central-equipe-sequencia-completa, tela 12, aprovado pelo
  Daniel em 12/12/2026). PURO (node --test). O Fale com a Viva, organizado: cada assunto é uma das filas que o atendimento
  já tem (filas.ts, derivadas da categoria), com quantos estão abertos e o prazo da primeira resposta mais perto de vencer.
  A linha leva à fila dela (/admin/atendimento?fila=…). As contas de teste e as da equipe ficam fora do número e aparecem
  à parte (cerca 3). A equipe lê o atendimento, nunca as conversas privadas entre morador e proprietário (cerca 2).
*/
import { FILAS, filaDaCategoria, type Fila } from "../atendimento/filas.ts";

export const TEXTO_ASSUNTOS_CONTEXTO = "O Fale com a Viva, organizado. Cada assunto tem a sua fila e o seu prazo.";
export const TEXTO_ASSUNTOS_NOTA = "O assunto sai do que a pessoa escolheu ao abrir a conversa, acertado pelo texto. Os números não contam as contas de teste nem as da equipe.";

/** Os assuntos, na ordem da tela: o que passa à frente primeiro. Cada um é uma fila do atendimento. */
export const ASSUNTOS: readonly { fila: Fila; rotulo: string; sub: string }[] = [
  { fila: "antifraude", rotulo: "Segurança e golpe", sub: "Passa à frente de tudo" },
  { fila: "manutencao_caucao", rotulo: "Estadia a decorrer", sub: "Manutenção, acesso ao imóvel e caução" },
  { fila: "financeiro", rotulo: "Pagamentos", sub: "Cobrança e assinatura" },
  { fila: "anuncios", rotulo: "Ajuda a cadastrar o imóvel", sub: "Anúncio que não publica e documentos" },
  { fila: "suporte", rotulo: "Conta, dúvidas e o resto", sub: "Conta e acesso, contrato, conflitos e sugestões" },
];

export type ChamadoAberto = {
  categoria: string | null;
  usuario_id: string | null;
  prazo_primeira_resposta: string | null;
  primeira_resposta_em: string | null;
};

export type ResumoDoAssunto = {
  fila: Fila;
  rotulo: string;
  sub: string;
  href: string;
  abertos: number;
  fora: number;
  /** O prazo da primeira resposta mais perto (ou já vencido), dos que ainda não tiveram resposta. */
  prazo: string | null;
  vencidos: number;
};

/** Um resumo por assunto, na ordem de ASSUNTOS. O visitante sem conta conta como real. */
export function resumoPorAssunto(chamados: readonly ChamadoAberto[], fora: ReadonlySet<string>, agora: Date): ResumoDoAssunto[] {
  const t = agora.getTime();
  return ASSUNTOS.map((a) => {
    const daFila = chamados.filter((c) => filaDaCategoria(c.categoria) === a.fila);
    const reais = daFila.filter((c) => !(c.usuario_id && fora.has(c.usuario_id)));
    const aCorrer = reais.filter((c) => !c.primeira_resposta_em && c.prazo_primeira_resposta).map((c) => c.prazo_primeira_resposta!).sort();
    return {
      ...a,
      href: `/admin/atendimento?fila=${a.fila}`,
      abertos: reais.length,
      fora: daFila.length - reais.length,
      prazo: aCorrer[0] ?? null,
      vencidos: aCorrer.filter((p) => new Date(p).getTime() < t).length,
    };
  });
}

function duracao(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} dias`;
}

/** "vence em 50 min" / "venceu há 2 h" / "sem prazo a correr". */
export function textoDoPrazo(r: Pick<ResumoDoAssunto, "prazo" | "vencidos">, agora: Date): string {
  if (!r.prazo) return "sem prazo a correr";
  const falta = new Date(r.prazo).getTime() - agora.getTime();
  if (falta >= 0) return `a próxima resposta vence em ${duracao(falta)}`;
  return r.vencidos > 1 ? `${r.vencidos} com o prazo vencido, a mais antiga há ${duracao(-falta)}` : `uma com o prazo vencido, há ${duracao(-falta)}`;
}

export function textoDeForaDoAssunto(n: number): string | null {
  return n > 0 ? `mais ${n} de teste ou da equipe` : null;
}

/** As categorias de cada fila, para quem quiser conferir que todo assunto é uma fila e toda fila é um assunto. */
export const FILAS_DOS_ASSUNTOS = ASSUNTOS.map((a) => a.fila);
export const TODAS_AS_FILAS = Object.keys(FILAS) as Fila[];
