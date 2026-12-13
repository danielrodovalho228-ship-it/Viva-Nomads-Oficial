/*
  E1418 F1 — os motivos do pedido de moradia (regra PURA, sem efeito colateral).
  - Até 3 por pedido, pela ordem de importância (decisão do Daniel de 12/12/2026). A lista é a constante MOTIVOS que já
    existe em pedidos.ts — nenhuma lista nova.
  - "Prefiro não dizer" conta como a resposta e não se mistura com os outros (não é um motivo: grava lista vazia).
  - A partilha com os proprietários vem DESLIGADA: desligada, eles não veem motivo nenhum.
  - Saúde só chega aos proprietários com autorização expressa; sem ela, o motivo de saúde fica de fora.
  A coluna antiga `motivo` (a que as funções do mural já leem) passa a guardar SÓ o que a pessoa partilhou: o primeiro
  motivo partilhável, ou nada. A escolha inteira fica em `motivos`, que só a própria pessoa lê (0400).
*/
import { isMotivo, motivoParaDono, type MotivoPedido } from "./pedidos.ts";

/** Decisão do Daniel de 12/12/2026: até 3 motivos por pedido. */
export const MOTIVOS_POR_PEDIDO = 3;
export const PREFIRO_NAO_DIZER = "prefiro_nao_dizer";
export const MOTIVO_SAUDE: MotivoPedido = "tratamento_medico";

export type EscolhaMotivos = { motivos: MotivoPedido[]; prefiroNaoDizer: boolean };
export const ESCOLHA_VAZIA: EscolhaMotivos = Object.freeze({ motivos: [], prefiroNaoDizer: false }) as EscolhaMotivos;

export function escolhaCheia(e: EscolhaMotivos): boolean {
  return e.motivos.length >= MOTIVOS_POR_PEDIDO;
}

/** Um toque num chip: liga ou desliga, guardando a ordem. Com 3 escolhidos, o quarto não entra. */
export function alternarMotivo(e: EscolhaMotivos, chave: string): EscolhaMotivos {
  if (chave === PREFIRO_NAO_DIZER) return e.prefiroNaoDizer ? ESCOLHA_VAZIA : { motivos: [], prefiroNaoDizer: true };
  if (!isMotivo(chave)) return e;
  if (e.motivos.includes(chave)) return { motivos: e.motivos.filter((m) => m !== chave), prefiroNaoDizer: false };
  if (escolhaCheia(e)) return e;
  return { motivos: [...e.motivos, chave], prefiroNaoDizer: false };
}

export type MotivosValidos = { motivos: MotivoPedido[]; partilhar: boolean; saudeAutorizada: boolean };

/** Validação do SERVIDOR. Motivos são opcionais; a partilha e a autorização só valem com `true` explícito. */
export function validarMotivos(input: { motivos?: unknown; partilhar?: unknown; autorizoSaude?: unknown }):
  | { ok: true; v: MotivosValidos }
  | { ok: false; erro: string } {
  const bruto = input.motivos ?? [];
  if (!Array.isArray(bruto)) return { ok: false, erro: "Selecione motivos válidos." };
  if (bruto.length > MOTIVOS_POR_PEDIDO) return { ok: false, erro: `Escolha até ${MOTIVOS_POR_PEDIDO} motivos.` };
  if (!bruto.every((m) => typeof m === "string" && isMotivo(m))) return { ok: false, erro: "Selecione motivos válidos." };
  if (new Set(bruto).size !== bruto.length) return { ok: false, erro: "Cada motivo entra uma vez só." };
  const motivos = bruto as MotivoPedido[];
  const partilhar = input.partilhar === true;
  const saudeAutorizada = partilhar && motivos.includes(MOTIVO_SAUDE) && input.autorizoSaude === true;
  return { ok: true, v: { motivos, partilhar, saudeAutorizada } };
}

/** O que os proprietários podem ver (a coluna `motivo`): o primeiro motivo partilhável, ou null. */
export function motivoParaOsDonos(v: MotivosValidos): MotivoPedido | null {
  if (!v.partilhar) return null;
  return v.motivos.find((m) => m !== MOTIVO_SAUDE || v.saudeAutorizada) ?? null;
}

/** A confirmação extra de saúde aparece só quando há saúde na escolha e a partilha está ligada. */
export function pedeAutorizacaoDeSaude(motivos: readonly string[], partilhar: boolean): boolean {
  return partilhar && motivos.includes(MOTIVO_SAUDE);
}

/** A linha "Motivos" da revisão. */
export function textoMotivosNaRevisao(e: { motivos: readonly string[]; partilhar: boolean; prefiroNaoDizer: boolean }): string {
  if (e.prefiroNaoDizer) return "Prefiro não dizer";
  const n = e.motivos.length;
  if (!n) return "Nenhum escolhido";
  return `${n} ${n === 1 ? "escolhido" : "escolhidos"} · ${e.partilhar ? "" : "não "}${n === 1 ? "partilhado" : "partilhados"}`;
}

/**
 * E1418 F3: TODOS os motivos que os proprietários podem ver, pela ordem da pessoa. Sem partilha, nenhum; saúde só com a
 * autorização expressa; o que não é motivo da lista nunca sai.
 */
export function motivosParaOsDonos(v: MotivosValidos): MotivoPedido[] {
  if (!v.partilhar) return [];
  return v.motivos.filter((m) => isMotivo(m) && (m !== MOTIVO_SAUDE || v.saudeAutorizada));
}

/** E1418 F3: a linha "Motivos" do cartão do dono (tela 9). Saúde aparece só como "Saúde", nunca como diagnóstico. */
export function textoMotivosParaDono(motivos: readonly string[]): string {
  const rotulos = motivos.map((m) => motivoParaDono(m)).filter(Boolean);
  return rotulos.length ? rotulos.join(" · ") : "Não partilhados";
}
