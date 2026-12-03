import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkMagicoParaContaExistente } from "@/lib/auth/cadastro-fechado";
import { sendEmail } from "@/lib/notifications/email";
import { emailComCodigo } from "@/lib/notifications/templates-supabase";
import { codigoCompleto } from "@/lib/seguranca/codigo-acesso";
import { alertarCodigoComComprimentoErrado } from "@/lib/notifications/alertas-operacionais";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * 49-C1 — manda o código de acesso por um e-mail nosso (o mesmo modelo do Supabase, sem link). Usado pelo atendimento
 * da Viva (não passa pelo CAPTCHA do Supabase) e pelo laboratório. O código vem do Supabase (generateLink → email_otp)
 * e entra pela mesma tela "Digite o código". O limite de envios fica com quem chama.
 */
export async function enviarCodigoPorEmail(admin: Admin, email: string, novo: boolean, usuarioId?: string): Promise<boolean> {
  // E1271: o ponto único — com o cadastro fechado, nenhuma ligação para um e-mail sem conta.
  const { data, error } = await linkMagicoParaContaExistente(admin, email);
  const codigo = data?.properties?.email_otp;
  if (error || !codigo) {
    if (error) console.error("[enviarCodigoPorEmail]", error.status ?? "", error.message);
    return false;
  }
  // E1280: um código com outro comprimento (um Auth configurado com mais dígitos do que a tela e as templates usam) é uma
  // falha prevista do envio — sai como "não enviado" (quem chama responde 503), nunca como excepção nas templates.
  if (!codigoCompleto(codigo)) {
    console.error("[enviarCodigoPorEmail] o código do Auth não tem o comprimento esperado:", codigo.length);
    // E1287: o único ponto em que a casa vê o código — avisa a equipe já (best-effort; nunca lança).
    await alertarCodigoComComprimentoErrado(codigo.length);
    return false;
  }
  const { assunto, html } = emailComCodigo(novo, codigo);
  const r = await sendEmail({ to: email, subject: assunto, html, evento: "codigo_acesso", usuarioId }).catch(() => null);
  return !!r && !r.error;
}
