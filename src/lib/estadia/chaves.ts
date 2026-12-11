/*
  E1419 (ORDEM-DUET-2386): a data da entrega das chaves — opcional, preenchida na conferência de saída por uma das
  partes, mostrada no termo da devolução da caução. NÃO é condição de concluir o contrato (até a Dra. Beatriz dizer como
  fica o modelo do termo). A regra pura vive aqui; a escrita, em conferencia-actions.ts.
*/

export const ROTULO_CHAVES = "Data da entrega das chaves";
export const AJUDA_CHAVES = "Opcional. Aparece no termo de devolução da caução.";
export const ERRO_DATA_CHAVES = "Escolha uma data válida, até hoje.";
export const ERRO_SAIDA_NAO_ABERTA = "Registre primeiro um item na conferência de saída; depois, a data das chaves.";

/** Os estados do contrato em que a data se pode registar: a saída (ativo) e o acerto. */
export const STATUS_DAS_CHAVES = ["ativo", "encerrado_em_acerto"] as const;

/**
 * A data vem do campo de data (aaaa-mm-dd). Vazio limpa (null). Só datas reais, de 2020 em diante, até hoje (o dia de
 * Brasília, passado por quem chama).
 */
export function validarDataDasChaves(entrada: unknown, hoje: string): { ok: true; data: string | null } | { ok: false; erro: string } {
  const t = typeof entrada === "string" ? entrada.trim() : entrada == null ? "" : null;
  if (t === null) return { ok: false, erro: ERRO_DATA_CHAVES };
  if (t === "") return { ok: true, data: null };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return { ok: false, erro: ERRO_DATA_CHAVES };
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return { ok: false, erro: ERRO_DATA_CHAVES };
  if (t < "2020-01-01" || t > hoje) return { ok: false, erro: ERRO_DATA_CHAVES };
  return { ok: true, data: t };
}
