/*
  E1458 · A. O Pix do morador — a leitura do SERVIDOR (o que este Pix paga). Só o inquilino do contrato a recebe; o
  proprietário e quem não é parte recebem null (a página responde 404). Os valores são os do 1º bloco do contrato
  (aluguel × meses do bloco) e a limpeza de preparo do anúncio; a caução do bloco aparece só no texto do recibo.
*/
import { blocosOrdenados, contextoDaEstadia } from "@/lib/data/estadia";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { HREF_CONTRATO_DA_ESTADIA, HREF_ESTADIA } from "@/lib/estadia/estadia";
import { itensDoPagamento, type ItemPago } from "./pix";

export interface ResumoPix {
  contratoId: string;
  contrato: string;
  itens: ItemPago[];
  total: number;
  caucao: number;
  estadiaHref: string;
  contratoHref: string;
}

export async function resumoPixDoMorador(contratoId: string): Promise<ResumoPix | null> {
  const ctx = await contextoDaEstadia(contratoId);
  if ("erro" in ctx || ctx.papel !== "inquilino") return null;
  const { admin, c } = ctx;
  const bloco = blocosOrdenados(c).find((b) => b.status !== "nao_aceito");
  if (!bloco) return null;
  const { data: imovel } = await admin.from("properties").select("prep_fee").eq("id", c.properties?.id ?? c.property_id).maybeSingle();
  const preparo = Number((imovel as { prep_fee?: number | string | null } | null)?.prep_fee ?? 0) || 0;
  const { itens, total } = itensDoPagamento({ valorMensal: Number(c.aluguel_mensal) || 0, meses: Number(bloco.meses) || 1, preparo });
  return {
    contratoId: c.id,
    contrato: numeroPublicoContrato(c.id),
    itens,
    total,
    caucao: Number(bloco.caucao) || 0,
    estadiaHref: HREF_ESTADIA(c.id),
    contratoHref: HREF_CONTRATO_DA_ESTADIA(c.id),
  };
}
