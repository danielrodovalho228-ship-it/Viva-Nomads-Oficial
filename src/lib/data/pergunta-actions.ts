"use server";
/*
  E1455 — o que a tela do "Fazer uma pergunta" lê (a tela e o botão são da Code 1):
  • estadoDaPergunta(imovel): pode perguntar? Se não, o motivo, a mensagem e o caminho (entrar, ou confirmar a
    identidade), e se a tela mostra o botão (cerca 1: nunca com o proprietário sem a CAF, nem a quem não entrou).
    A MESMA regra que o servidor impõe no envio (requestLead, tipo "duvida").
  • confiancaDeQuemPerguntou(imovel, interessado): para o PROPRIETÁRIO do anúncio, o estado de confiança de quem lhe
    perguntou (identidade CAF, e-mail e telefone verificados, checagens em dia). Só sinais: nenhum contacto.
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isExemplo, EXEMPLO_SEM_CONTATO } from "@/lib/demo-listing";
import { urlEntrada } from "@/lib/auth/entrada";
import { decidirPergunta, type ConfiancaDeQuemPergunta, type DecisaoPergunta } from "@/lib/pergunta/regra";
import { confiancaDoInteressado, identidadeDoProprietario, identidadesDaPergunta } from "@/lib/pergunta/servidor";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MSG_ANUNCIO_INDISPONIVEL = "Imóvel não encontrado ou indisponível.";

/** O caminho de entrar e voltar a este anúncio. */
function urlEntrarNoAnuncio(propertyId: string): string {
  return urlEntrada("mensagem", `/imoveis/${propertyId}`);
}

export async function estadoDaPergunta(propertyId: string): Promise<DecisaoPergunta & { exemplo?: boolean }> {
  if (isExemplo(propertyId)) return { pode: false, motivo: null, mensagem: EXEMPLO_SEM_CONTATO, caminho: null, mostrarBotao: false, exemplo: true };
  const supabase = await createClient();
  if (!supabase) return { pode: true, motivo: null, mensagem: null, caminho: null, mostrarBotao: true }; // demonstração: nada é enviado
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const urlEntrar = urlEntrarNoAnuncio(propertyId);
  const { data: prop } = await supabase.from("properties").select("owner_id").eq("id", propertyId).maybeSingle();
  const ownerId = (prop?.owner_id as string | undefined) ?? null;
  if (!ownerId) return { pode: false, motivo: null, mensagem: MSG_ANUNCIO_INDISPONIVEL, caminho: null, mostrarBotao: false };
  const admin = createAdminClient();
  // Cerca 1: a identidade do proprietário é lida SEMPRE, também sem sessão (decide se o botão aparece).
  if (!user) {
    const proprietario = admin ? await identidadeDoProprietario(admin, ownerId) : null;
    return decidirPergunta({ logado: false, urlEntrar, proprioAnuncio: false, proprietario });
  }
  const identidades = admin ? await identidadesDaPergunta(admin, ownerId, user.id) : null;
  return decidirPergunta({
    logado: true,
    urlEntrar,
    proprioAnuncio: ownerId === user.id,
    proprietario: identidades?.proprietario ?? null,
    quemPergunta: identidades?.quemPergunta ?? null,
  });
}

export async function confiancaDeQuemPerguntou(
  propertyId: string,
  interessadoId: string,
): Promise<{ ok: true; confianca: ConfiancaDeQuemPergunta } | { ok: false; error: string }> {
  const negado = { ok: false as const, error: "Não encontrado." };
  if (!UUID_RE.test(String(propertyId)) || !UUID_RE.test(String(interessadoId))) return negado;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return negado;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return negado;
  // Só o PROPRIETÁRIO deste anúncio, e só de quem lhe perguntou neste anúncio (nunca de qualquer conta).
  const { data: prop } = await admin.from("properties").select("owner_id").eq("id", propertyId).maybeSingle();
  if (!prop || prop.owner_id !== user.id) return negado;
  const { data: lead, error: erroLead } = await admin.from("leads").select("id").eq("property_id", propertyId).eq("tenant_id", interessadoId).maybeSingle();
  if (erroLead || !lead) return negado;
  try {
    const { data: conta } = await admin.auth.admin.getUserById(interessadoId);
    if (!conta?.user) return negado;
    // Só as datas de confirmação seguem: o e-mail e o telefone da conta nunca saem daqui.
    const sinais = { id: interessadoId, email_confirmed_at: conta.user.email_confirmed_at ?? null, phone_confirmed_at: conta.user.phone_confirmed_at ?? null };
    return { ok: true, confianca: await confiancaDoInteressado(admin, sinais) };
  } catch {
    return { ok: false, error: "Não foi possível conferir agora. Tente de novo em instantes." };
  }
}
