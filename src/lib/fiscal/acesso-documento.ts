/*
  E1460 fatia 5 (cadeado 3) — quem abre um documento do contrato (recibo, comprovante, termo): SÓ as duas partes, o
  proprietário e o morador do documento. O RLS de documentos_fiscais também deixa o admin LER a linha (para o estado
  na fila); o conteúdo, não: a rota de download confere aqui. A ligação ao PDF do bucket privado é assinada e curta.
*/

/** Segundos de vida da ligação assinada ao PDF (a rota redireciona logo; não é para guardar nem partilhar). */
export const SEGUNDOS_LINK_DOCUMENTO = 60;

/** A pessoa é uma das duas partes do documento? Sem sessão, sem linha ou sem partes gravadas: não. */
export function souParteDoDocumento(doc: { owner_id?: string | null; tenant_id?: string | null } | null | undefined, userId: string | null | undefined): boolean {
  if (!doc || !userId) return false;
  return doc.owner_id === userId || doc.tenant_id === userId;
}
