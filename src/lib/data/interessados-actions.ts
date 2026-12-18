"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { dentroDoLimite, HORA, ipHash } from "@/lib/limites";
import { MUNICIPIOS } from "@/lib/municipios";
import {
  TEXTO_LISTA_DENTRO,
  validarInteresse,
} from "@/lib/pedidos/interessados";
import { conferirSaidaInteressado } from "@/lib/pedidos/interessados-saida";

/**
 * E1418 F3: entrar na lista de interessados da cidade sem anúncios (sem login). O e-mail fica só para o aviso da
 * primeira casa. A resposta é a mesma quando o e-mail já estava na lista — a página não revela quem está.
 */
export async function entrarNaListaDeInteressados(input: {
  email: string;
  cidade: string;
  uf: string;
}): Promise<{ ok: true; mensagem: string } | { ok: false; error: string }> {
  const r = validarInteresse(input, MUNICIPIOS);
  if (!r.ok) return { ok: false, error: r.erro };
  const ip = ipHash(
    new Request("http://viva.local", { headers: await headers() }),
  );
  // O limitador de sempre: 10 entradas por hora por endereço de rede.
  if (!(await dentroDoLimite(`interessados:${ip}`, 10, HORA)))
    return {
      ok: false,
      error: "Muitas tentativas. Tente de novo daqui a pouco.",
    };
  const admin = createAdminClient();
  if (!admin)
    return {
      ok: false,
      error: "Não foi possível guardar agora. Tente de novo.",
    };
  const { error } = await admin
    .from("interessados_cidade")
    .upsert(
      { email: r.v.email, cidade: r.v.cidade, uf: r.v.uf },
      { onConflict: "email,uf,cidade", ignoreDuplicates: true },
    );
  if (error)
    return {
      ok: false,
      error: "Não foi possível guardar agora. Tente de novo.",
    };
  return { ok: true, mensagem: TEXTO_LISTA_DENTRO };
}

/** Sair da lista pelo link assinado do e-mail (a página de confirmação). Confere a assinatura e apaga a linha. */
export async function sairDaListaPorLink(formData: FormData): Promise<void> {
  const i = String(formData.get("i") ?? "");
  const t = String(formData.get("t") ?? "");
  if (!(await sairDaListaDeInteressados(i, t))) redirect("/interessados/sair");
  redirect("/interessados/sair?ok=1");
}

/** O mesmo apagar, para a rota do clique único (List-Unsubscribe-Post). */
export async function sairDaListaDeInteressados(
  i: string,
  t: string,
): Promise<boolean> {
  if (!conferirSaidaInteressado(i, t, process.env.CRON_SECRET ?? ""))
    return false;
  const admin = createAdminClient();
  if (!admin) return false;
  const { error } = await admin
    .from("interessados_cidade")
    .delete()
    .eq("id", i);
  return !error;
}
