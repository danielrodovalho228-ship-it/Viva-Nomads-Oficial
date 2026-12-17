/*
  E574 — nota fiscal da LOCAÇÃO (espelho do E24 dos parceiros, src/lib/parceiros/fiscal.ts). PURO, node --test.
  Desenho fiscal aprovado (não muda): dono PF não emite nota de locação — a plataforma gera o Recibo de Locação; a Viva
  emite NFS-e só sobre a própria taxa. O proprietário PJ (MEI conta como PJ) PODE declarar se emite nota fiscal da
  locação — E1460 fatia 3 (cadeado 2): opcional, sem pendência; o morador recebe sempre o recibo da plataforma, também
  do proprietário CNPJ (aluguel não é serviço e não tem nota fiscal).
  O filtro "Emite nota fiscal" é selo de confiança sobre a declaração do dono — a Viva não promete documento de
  terceiro. Fonte única para a Conta, a busca e a denúncia.
*/
export const PERGUNTA_NOTA_LOCACAO = "Sua empresa (ou MEI) emite nota fiscal da locação para o morador?";
export const AJUDA_NOTA_LOCACAO =
  "É uma declaração sua: com \"Sim\", seus anúncios aparecem no filtro \"Emite nota fiscal\" da busca. A Viva não emite a nota da locação — emite só o documento da própria taxa.";
export const ROTULO_FILTRO_NOTA_LOCACAO = "Emite nota fiscal";
export const MOTIVO_NOTA_NAO_EMITIDA = "Não emitiu a nota fiscal declarada";

export interface DonoFiscal {
  tipoPessoa?: string | null;
  emiteNota?: boolean | null;
}

/**
 * E1460 fatia 3 (cadeado 2): o que o morador recebe da locação é SEMPRE o recibo da plataforma, para PF e para PJ.
 * Aluguel não é serviço e não tem nota fiscal; a declaração do PJ é só o selo do filtro, nunca troca o recibo.
 */
export function documentoDaLocacao(d: DonoFiscal): "recibo" {
  void d;
  return "recibo";
}

/** O selo/filtro "Emite nota fiscal" do anúncio: só dono PJ que declarou emitir. */
export function donoEmiteNota(d: DonoFiscal): boolean {
  return d.tipoPessoa === "pj" && d.emiteNota === true;
}

/**
 * Valor a gravar (servidor; nada do navegador é confiado): PF grava sempre null. E1460 fatia 3: para o PJ a pergunta é
 * OPCIONAL — sem resposta grava null e o documento conclui; nunca vira pendência sobre o aluguel.
 */
export function emiteNotaLocacaoParaGravar(tipoPessoa: string | null | undefined, resposta: unknown): { ok: true; valor: boolean | null } | { ok: false; erro: string } {
  if (tipoPessoa === "pf") return { ok: true, valor: null };
  if (tipoPessoa !== "pj") return { ok: false, erro: "Escolha pessoa física ou jurídica." };
  if (resposta == null) return { ok: true, valor: null };
  if (typeof resposta !== "boolean") return { ok: false, erro: `${PERGUNTA_NOTA_LOCACAO} Responda Sim ou Não.` };
  return { ok: true, valor: resposta };
}
