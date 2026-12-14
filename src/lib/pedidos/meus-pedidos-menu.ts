/*
  Menu tela 4 (Meus pedidos), módulo PURO: a linha do andamento em cada cartão e o sino do "Como funciona".
  As casas que combinam vêm de `compativeis_ao_publicar` (o cálculo do banco, refeito ao publicar, ao editar e no
  recálculo dos antigos); os convites são as respostas dos proprietários àquele pedido, um por proprietário.
*/

export const TEXTO_COMO_FUNCIONA_SINO = "Quando uma casa nova combina com o seu pedido, o sino avisa.";

export function linhaDoAndamento(
  p: { status: string; compativeis_ao_publicar?: number | null },
  respostas: readonly { proprietario_id: string }[],
): string | null {
  if (p.status !== "ativo") return null;
  const partes: string[] = [];
  const n = p.compativeis_ao_publicar;
  if (typeof n === "number") {
    partes.push(n === 0 ? "Ainda nenhuma casa combina." : n === 1 ? "1 casa combina." : `${n} casas combinam.`);
  }
  const donos = new Set(respostas.map((r) => r.proprietario_id)).size;
  if (donos > 0) {
    partes.push(donos === 1 ? "1 proprietário convidou você para conversar." : `${donos} proprietários convidaram você para conversar.`);
  }
  return partes.length ? partes.join(" ") : null;
}
