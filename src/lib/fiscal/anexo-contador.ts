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

/** As assinaturas dos três formatos (#4622): os primeiros bytes do arquivo, não o nome nem o tipo que o navegador diz. */
const ASSINATURAS: ReadonlyArray<readonly [(typeof TIPOS_ANEXO_CONTADOR)[number], readonly number[]]> = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46]], // %PDF
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
];

/** O tipo que os primeiros bytes mostram; null se não for PDF, JPG nem PNG. */
export function tipoPelosBytes(bytes: Uint8Array | null | undefined): (typeof TIPOS_ANEXO_CONTADOR)[number] | null {
  if (!(bytes instanceof Uint8Array)) return null;
  for (const [tipo, sig] of ASSINATURAS) if (bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b)) return tipo;
  return null;
}

export const ERRO_FORMATO_ANEXO_CONTADOR = "Envie um PDF, JPG ou PNG.";

export function validarAnexoContador(a: { tipo: string; tamanho: number; bytes: Uint8Array }): { ok: true } | { ok: false; erro: string } {
  if (!(TIPOS_ANEXO_CONTADOR as readonly string[]).includes(a.tipo)) return { ok: false, erro: ERRO_FORMATO_ANEXO_CONTADOR };
  if (!(a.tamanho > 0)) return { ok: false, erro: "O arquivo está vazio." };
  if (a.tamanho > TAMANHO_MAX_ANEXO_CONTADOR) return { ok: false, erro: "O arquivo passa de 10 MB." };
  // Segurança (#4622): o conteúdo tem de ser do tipo declarado; a extensão sozinha não chega.
  if (tipoPelosBytes(a.bytes) !== a.tipo) return { ok: false, erro: ERRO_FORMATO_ANEXO_CONTADOR };
  return { ok: true };
}

/*
  A recusa volta à tela pela URL como um CÓDIGO desta tabela, nunca como texto: a tela só mostra o texto fixo do código.
*/
const ERROS_ANEXO_CONTADOR = {
  formato: ERRO_FORMATO_ANEXO_CONTADOR,
  vazio: "O arquivo está vazio.",
  tamanho: "O arquivo passa de 10 MB.",
  geral: "Não foi possível anexar o documento agora. Tente de novo.",
} as const;
export type CodigoErroAnexo = keyof typeof ERROS_ANEXO_CONTADOR;

export function codigoDoErroAnexo(erro: string): CodigoErroAnexo {
  const achado = (Object.keys(ERROS_ANEXO_CONTADOR) as CodigoErroAnexo[]).find((c) => ERROS_ANEXO_CONTADOR[c] === erro);
  return achado ?? "geral";
}

export function textoDoErroAnexo(codigo: unknown): string | null {
  return typeof codigo === "string" && Object.hasOwn(ERROS_ANEXO_CONTADOR, codigo) ? ERROS_ANEXO_CONTADOR[codigo as CodigoErroAnexo] : null;
}

export const ROTULO_ANEXO_CONTADOR = "Documento do contador";
export const AJUDA_ANEXO_CONTADOR = "Opcional: o documento que seu contador emitiu para este aluguel. O recibo vale sem ele.";
