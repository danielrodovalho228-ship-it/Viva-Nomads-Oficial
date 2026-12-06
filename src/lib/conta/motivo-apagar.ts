/*
  E1352 (E1349-b, ORDEM-DUET-2011) — o motivo opcional de quem apaga a conta. Os 8 motivos (textos da ordem) e os seus
  códigos, a MESMA lista do check da tabela motivos_apagar_conta (0386). O banco guarda só o mês, o motivo e quantos:
  nenhuma pessoa, nenhuma hora. Sem imports: o node --test carrega este módulo sem o Next.
*/

export const TITULO_MOTIVO = "Se quiser, conte por que está saindo (opcional).";

export const MOTIVOS_APAGAR = [
  { codigo: "sem_imovel_na_cidade", rotulo: "Não encontrei imóvel na minha cidade" },
  { codigo: "sem_imovel_para_anunciar", rotulo: "Não tenho mais imóvel para anunciar" },
  { codigo: "taxa_ou_preco", rotulo: "A taxa ou o preço" },
  { codigo: "outra_plataforma", rotulo: "Vou usar outra plataforma" },
  { codigo: "problema_tecnico", rotulo: "Tive um problema técnico" },
  { codigo: "so_testar", rotulo: "Só criei para testar" },
  { codigo: "outro", rotulo: "Outro" },
  { codigo: "prefiro_nao_dizer", rotulo: "Prefiro não dizer" },
] as const;

export type CodigoMotivo = (typeof MOTIVOS_APAGAR)[number]["codigo"];

/** O código, se for um dos 8; qualquer outra coisa é null (ignorada: nunca trava o apagar). */
export function motivoValido(x: unknown): CodigoMotivo | null {
  return typeof x === "string" && MOTIVOS_APAGAR.some((m) => m.codigo === x) ? (x as CodigoMotivo) : null;
}

/** Um toque seleciona; outro toque no mesmo tira a seleção. */
export function alternarMotivo(atual: string | null, tocado: string): string | null {
  return atual === tocado ? null : tocado;
}
