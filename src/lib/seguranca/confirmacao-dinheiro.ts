/*
  Segurança F2a — a confirmação extra nas ações de dinheiro (pura; node --test). Antes de mudar os dados de recebimento
  (e, nas fatias seguintes, de pagar e de mudar os dados fiscais), um código novo vai ao e-mail da sessão. O código só
  vale se o Auth o confirmar para a MESMA pessoa; a sessão nova que a conferência abre sai já (como no apagar, E1349).
  Cerca da sequência: entrar continua sem código extra; o limitador do envio é o que já existe. PROPOSTA DE TEXTO.
*/
import { codigoCompleto, normalizarCodigo, TEXTO_VALIDADE_CODIGO } from "./codigo-acesso.ts";

export const TEXTOS_CONFIRMAR_DINHEIRO = {
  titulo: "Confirme que é você",
  explicacao: `Mudanças que mexem com dinheiro pedem uma confirmação a mais. Enviamos um código para o seu e-mail; ele vale por ${TEXTO_VALIDADE_CODIGO}.`,
  rotuloCodigo: "O código que chegou no seu e-mail",
  confirmar: "Confirmar",
  outroCodigo: "Enviar outro código",
  cancelar: "Cancelar",
} as const;

export const MSG_CODIGO_DINHEIRO = "Este código não vale: está errado, venceu ou foi trocado por um mais novo. Nada foi mudado. Peça outro código.";

/** O pedaço do cliente do Supabase (sem cookies, sem sessão guardada) que confere o código. */
export interface ClienteDoCodigoDinheiro {
  auth: {
    verifyOtp(a: { email: string; token: string; type: "email" }): Promise<{
      data: { user: { id: string } | null; session: unknown | null };
      error: { message: string } | null;
    }>;
    signOut(o: { scope: "local" }): Promise<unknown>;
  };
}

/** true só quando o código está completo e o Auth o confirma para esta pessoa. */
export async function confirmarCodigoDaPessoa(
  criar: () => ClienteDoCodigoDinheiro | null,
  eu: { id: string; email: string },
  codigoBruto: string,
): Promise<boolean> {
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigoCompleto(codigo)) return false;
  const anon = criar();
  if (!anon) return false;
  const { data, error } = await anon.auth.verifyOtp({ email: eu.email, token: codigo, type: "email" });
  if (data?.session) await anon.auth.signOut({ scope: "local" }).catch(() => undefined);
  return !error && data?.user?.id === eu.id;
}

/** Quem confere o código no Auth (no servidor: codigoConfere). */
export type ConferirCodigoDinheiro = (eu: { id: string; email: string }, codigo: string) => Promise<boolean>;

/**
 * Cura da Pista 3 (#4719) — a guarda ÚNICA do código nas ações de dinheiro (chave Pix, documento, nota fiscal).
 * false sem chamar o conferir quando falta a pessoa, o id, o e-mail ou um código completo; false quando o conferir diz
 * não, lança ou responde algo que não seja o booleano true. Só o true do conferir deixa a ação gravar.
 */
export async function exigirCodigoDinheiro(
  eu: { id: string; email: string | null | undefined } | null | undefined,
  codigoBruto: unknown,
  conferir: ConferirCodigoDinheiro,
): Promise<boolean> {
  if (!eu || !eu.id || !eu.email) return false;
  if (typeof codigoBruto !== "string") return false;
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigoCompleto(codigo)) return false;
  try {
    return (await conferir({ id: eu.id, email: eu.email.toLowerCase() }, codigo)) === true;
  } catch {
    return false;
  }
}
