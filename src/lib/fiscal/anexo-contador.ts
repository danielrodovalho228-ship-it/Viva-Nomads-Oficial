/*
  E1460 fatia 3 — o documento do contador do proprietário CNPJ (ordem de construção do documento fiscal, classe B). PURO
  (node --test). O proprietário CNPJ PODE anexar ao recibo de aluguel um documento do contador dele; é opcional e não
  cria pendência. Fica no armazenamento privado dos documentos; abre-se só pelas partes do contrato, por ligação
  assinada curta.
*/

/** Onde fica o anexo de um recibo (bucket privado "documentos"); um por recibo, o novo substitui o anterior. */
export const PASTA_ANEXO_CONTADOR = "contador";
export const caminhoDoAnexoContador = (documentoId: string) => `${PASTA_ANEXO_CONTADOR}/${documentoId}`;

export const TIPOS_ANEXO_CONTADOR = ["application/pdf", "image/jpeg", "image/png"] as const;
export const TAMANHO_MAX_ANEXO_CONTADOR = 10 * 1024 * 1024;
/** A ligação assinada do anexo (segundos). */
export const SEGUNDOS_LINK_ANEXO_CONTADOR = 120;

export function validarAnexoContador(a: { tipo: string; tamanho: number }): { ok: true } | { ok: false; erro: string } {
  if (!(TIPOS_ANEXO_CONTADOR as readonly string[]).includes(a.tipo)) return { ok: false, erro: "Envie um PDF, JPG ou PNG." };
  if (!(a.tamanho > 0)) return { ok: false, erro: "O arquivo está vazio." };
  if (a.tamanho > TAMANHO_MAX_ANEXO_CONTADOR) return { ok: false, erro: "O arquivo passa de 10 MB." };
  return { ok: true };
}

export const ROTULO_ANEXO_CONTADOR = "Documento do contador";
export const AJUDA_ANEXO_CONTADOR = "Opcional: o documento que o seu contador emitiu para este aluguel. O recibo vale sem ele.";
