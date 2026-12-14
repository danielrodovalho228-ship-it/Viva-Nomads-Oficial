/*
  E1494 (14/12) — o campo do documento em Conta › Dados. Puro.
  "Não li" não é "não tem": undefined = lendo; null = a leitura não respondeu (sem sessão ou falha); o objeto = lido.
  Só o objeto sem número diz "Ainda não informado" — nunca ao lado do CPF mascarado do bloco Documento.
*/
export type DocumentoLido = { tipo: "pf" | "pj"; cpf: string | null; cnpj: string | null };

export function textoCampoDocumento(doc: DocumentoLido | null | undefined): { valor: string; vazio: string } {
  if (doc === undefined) return { valor: "", vazio: "Carregando…" };
  if (doc === null) return { valor: "", vazio: "Não foi possível ler agora" };
  const valor = (doc.tipo === "pj" ? doc.cnpj : doc.cpf) ?? "";
  return { valor, vazio: valor ? "" : "Ainda não informado" };
}
