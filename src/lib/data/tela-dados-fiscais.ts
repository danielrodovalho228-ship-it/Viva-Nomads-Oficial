import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PerfilDocumento } from "@/lib/documento-pessoa";

/*
  Menu, tela 13: o que a Conta › Dados fiscais lê. Só a PRÓPRIA pessoa (a sessão) e só leitura: o tipo, o CPF ou o
  CNPJ e a razão social, com o cliente de serviço, como lerDocumento (o número inteiro nunca vai para o navegador; a
  tela recebe só a máscara, de lib/conta/tela-dados-fiscais.ts). Uma leitura que falha não vira "Por informar": a
  tela avisa e manda recarregar.
*/
export type DadosFiscaisDaConta = { falhou: false; perfil: PerfilDocumento | null } | { falhou: true };

export async function dadosFiscaisDaConta(): Promise<DadosFiscaisDaConta | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const admin = createAdminClient();
  if (!admin) return { falhou: true };
  const r = await admin.from("profiles").select("person_type, cpf, cnpj, company_name").eq("id", user.id).maybeSingle();
  if (r.error) return { falhou: true };
  return { falhou: false, perfil: (r.data as PerfilDocumento | null) ?? null };
}
