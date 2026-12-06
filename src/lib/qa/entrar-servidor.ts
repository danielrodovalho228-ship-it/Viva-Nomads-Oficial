import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkMagicoParaContaExistente, qaPodeCriarConta } from "@/lib/auth/cadastro-fechado";
import { createClient } from "@/lib/supabase/server";
import { HORA, situacaoLimite } from "@/lib/limites";
import { safeInternalPath } from "@/lib/safe-redirect";
import {
  LIMITE_QA_POR_HORA,
  chaveConfere,
  chaveLimiteConta,
  chaveLimiteIp,
  destinoParaRegistro,
  emailNormalizado,
  hashValido,
  linhaLogRecusaQa,
  motivoRecusaConta,
  papelDaContaNova,
  portaAdminQaAberta,
  tipoDeEntrada,
  type MotivoRecusaQa,
  type PerfilQa,
  type TipoEntradaQa,
} from "./entrar";

/*
  QA-LOGIN-B — porta de QA. Ordem das travas:
    1. sem QA_LOGIN_KEY_HASH (sha256 em hex) → 404 (a rota "não existe");
    2. o IP gasta uma tentativa (30/h) antes da chave ser conferida; chave errada → 404;
    3. conta existente: conta de teste (morador/proprietário, sem 2FA) ou o admin observador (qa_admin) com a porta do
       admin aberta (PRE_LANCAMENTO ligado e até QA_ADMIN_VALIDO_ATE) → senão 404 (cliente real, admin comum, Daniel);
       conta inexistente: só cria se o e-mail casar com QA_EMAIL_PADRAO (is_teste = true na mesma operação) → senão 404.
       Nunca cria admin;
    4. 30 entradas/h por conta;
    5. sessão: generateLink(magiclink) + verifyOtp no servidor com o token_hash → cookies. Nenhum e-mail sai. O admin
       observador sai daqui em aal1: o /admin pede o código do app autenticador dele, como de qualquer admin;
    6. registro em qa_entradas: horário, conta, tipo, hash do IP e o caminho de destino — nunca a chave nem o e-mail.
*/

export type ResultadoQa = { status: 200; userId: string; tipo: TipoEntradaQa } | { status: 404; motivo: MotivoRecusaQa } | { status: 429 | 503 };

/** E256-B: todo 404 da porta deixa UM código de motivo no log do servidor (sem e-mail, chave nem IP). */
export function registrarRecusaQa(motivo: MotivoRecusaQa): void {
  console.warn(linhaLogRecusaQa(motivo));
}

function recusa(motivo: MotivoRecusaQa): { status: 404; motivo: MotivoRecusaQa } {
  registrarRecusaQa(motivo);
  return { status: 404, motivo };
}

/** PRE_LANCAMENTO lido na hora (não no build): o desligamento vale assim que a variável muda na Vercel. */
const NOME_PRE_LANCAMENTO = ["NEXT_PUBLIC", "PRE_LANCAMENTO"].join("_");
export const preLancamentoAgora = () => process.env[NOME_PRE_LANCAMENTO];

export function qaLoginLigado(): boolean {
  return hashValido(process.env.QA_LOGIN_KEY_HASH);
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function temFator2fa(admin: Admin, userId: string): Promise<boolean> {
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  // Na dúvida, trata como conta com 2FA (fecha a entrada de conta de teste).
  if (error) return true;
  return (data?.factors ?? []).length > 0;
}

async function criarContaDeTeste(admin: Admin, email: string, papel: "owner" | "tenant"): Promise<string | null> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { role: papel, full_name: "Conta de teste QA" },
  });
  const id = data?.user?.id;
  if (error || !id) return null;
  // O perfil nasce pelo gatilho do cadastro; aqui ele vira conta de teste. Sem isso, a conta não fica.
  const { data: marcada } = await admin.from("profiles").update({ is_teste: true, role: papel }).eq("id", id).select("id");
  if (!marcada?.length) {
    await admin.auth.admin.deleteUser(id).catch(() => null);
    return null;
  }
  return id;
}

export async function entrarComoQa(
  entrada: { email: unknown; chave: unknown; papel?: unknown; destino?: unknown },
  ipHash: string,
  agora: Date = new Date(),
): Promise<ResultadoQa> {
  const hash = process.env.QA_LOGIN_KEY_HASH;
  if (!hashValido(hash)) return recusa("desligada");
  const chaveOk = chaveConfere(entrada.chave, hash);
  const limiteIp = await situacaoLimite(chaveLimiteIp(ipHash), LIMITE_QA_POR_HORA, HORA);
  if (!chaveOk) return recusa("chave");
  if (limiteIp === "estourou") return { status: 429 };
  if (limiteIp === "erro") return { status: 503 };

  const email = emailNormalizado(entrada.email);
  if (!email) return recusa("email");
  const admin = createAdminClient();
  if (!admin) return { status: 503 };

  const { data: p } = await admin.from("profiles").select("id, role, is_teste, qa_admin").eq("email", email).maybeSingle();
  const perfil = p as (PerfilQa & { id: string }) | null;
  let userId: string;
  let tipo: TipoEntradaQa;
  let criada = false;
  if (perfil) {
    const fator = perfil.qa_admin === true ? false : await temFator2fa(admin, perfil.id);
    const adminAberta = portaAdminQaAberta(agora, preLancamentoAgora());
    const t = tipoDeEntrada(perfil, fator, adminAberta);
    if (!t) return recusa(motivoRecusaConta(perfil, fator, adminAberta) ?? "perfil");
    userId = perfil.id;
    tipo = t;
  } else {
    // E1271: com o cadastro fechado, só no domínio de testes.
    if (!qaPodeCriarConta(email, process.env.QA_EMAIL_PADRAO)) return recusa("padrao");
    const novo = await criarContaDeTeste(admin, email, papelDaContaNova(entrada.papel));
    if (!novo) return recusa("perfil");
    userId = novo;
    tipo = "teste";
    criada = true;
  }

  const limiteConta = await situacaoLimite(chaveLimiteConta(email), LIMITE_QA_POR_HORA, HORA);
  if (limiteConta === "estourou") return { status: 429 };
  if (limiteConta === "erro") return { status: 503 };

  // Sessão sem e-mail: o link é gerado (não enviado) e o token_hash é verificado aqui, gravando os cookies.
  const { data: link, error: eLink } = await linkMagicoParaContaExistente(admin, email);
  const token_hash = link?.properties?.hashed_token;
  if (eLink || !token_hash) return { status: 503 };
  const supabase = await createClient();
  if (!supabase) return { status: 503 };
  // E674: a conta que estava neste navegador deixa os cookies dela para trás — e a sessão guardada pode ser renovada e
  // regravada depois (a página de /dashboard abria como o Lucas para o Paulo). Encerra a sessão LOCAL antes (só os
  // cookies deste navegador; a conta anterior não é derrubada em outros aparelhos) e então grava a nova.
  await supabase.auth.signOut({ scope: "local" }).catch(() => null);
  const { error: eOtp } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash });
  if (eOtp) return { status: 503 };

  const destino = destinoParaRegistro(safeInternalPath(typeof entrada.destino === "string" ? entrada.destino : null));
  await admin.from("qa_entradas").insert({ usuario_id: userId, tipo, ip_hash: ipHash, destino, conta_criada: criada });
  return { status: 200, userId, tipo };
}
