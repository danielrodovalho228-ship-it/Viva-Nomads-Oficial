"use server";
/*
  Retirar a contraproposta (decisão do Gerente sobre a dúvida do #4602; mockup 12 aprovado pelo Daniel).
  Quem fez a última contraproposta retira-a enquanto a outra parte não respondeu: a versão sai e a proposta volta ao
  estado de antes dela (regra pura em lib/propostas/retirar.ts). O cartão que a contraproposta deixou na conversa sai
  também, e a conversa volta a mostrar a rodada anterior aos dois lados. Nenhum aviso novo: o sino não mexe.
  Ordem segura: (1) a proposta volta, com update condicional (a versão e o status de agora — uma resposta da outra
  parte no meio ganha e nada muda); (2) a versão sai; se falhar, a proposta é reposta exatamente como estava;
  (3) o cartão da conversa sai (complemento: se falhar, a proposta já está certa).
*/
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estadoAntesDaContraproposta, inicioDoCartaoDaContraproposta, MSG_RETIRAR_MUDOU } from "@/lib/propostas/retirar";
import type { Autor, StatusProposta } from "@/lib/propostas/regras";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAO_ENCONTRADA = "Proposta não encontrada.";
const FALHOU = "Não foi possível retirar a contraproposta agora. Tente de novo.";

type Resultado = { ok: true; versaoAtual: number; mensagensApagadas: string[] } | { ok: false; error: string };

interface LinhaRetirar {
  id: string;
  numero: string;
  owner_id: string;
  tenant_id: string;
  status: StatusProposta;
  versao_atual: number;
  validade_dias: number;
  valida_ate: string | null;
  visto_em: string | null;
  atualizada_em: string | null;
}

export async function retirarContraproposta(propostaId: string): Promise<Resultado> {
  if (!UUID_RE.test(String(propostaId))) return { ok: false, error: NAO_ENCONTRADA };
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: FALHOU };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para continuar." };

  // Leitura pela sessão (RLS): quem não é parte não vê; e a parte é conferida aqui também.
  const { data: linha } = await supabase
    .from("propostas")
    .select("id, numero, owner_id, tenant_id, status, versao_atual, validade_dias, valida_ate, visto_em, atualizada_em")
    .eq("id", propostaId)
    .maybeSingle();
  const p = linha as LinhaRetirar | null;
  if (!p || (p.owner_id !== user.id && p.tenant_id !== user.id)) return { ok: false, error: NAO_ENCONTRADA };
  const papel: Autor = p.owner_id === user.id ? "owner" : "tenant";

  const { data: vs } = await admin.from("proposta_versoes").select("versao, autor, criada_em").eq("proposta_id", p.id).in("versao", [p.versao_atual, p.versao_atual - 1]);
  const versoes = (vs ?? []) as { versao: number; autor: Autor; criada_em: string }[];
  const atual = versoes.find((v) => v.versao === p.versao_atual);
  const anterior = versoes.find((v) => v.versao === p.versao_atual - 1);
  // A versão vigente sumiu entre a leitura da proposta e esta: a proposta mudou. (Sem a ANTERIOR, a regra diz o mesmo.)
  if (!atual) return { ok: false, error: MSG_RETIRAR_MUDOU };
  const decisao = estadoAntesDaContraproposta({
    status: p.status,
    versaoAtual: p.versao_atual,
    quem: papel,
    autorUltimaVersao: atual.autor,
    vistoEm: p.visto_em,
    validadeDias: p.validade_dias,
    validaAte: p.valida_ate,
    criadaEmAnterior: anterior?.criada_em ?? null,
    agora: new Date(),
  });
  if (!decisao.ok) return { ok: false, error: decisao.erro };

  const agora = new Date().toISOString();
  const { data: voltou } = await admin
    .from("propostas")
    .update({ status: decisao.status, versao_atual: decisao.versaoAtual, valida_ate: decisao.validaAte, atualizada_em: agora })
    .eq("id", p.id)
    .eq("versao_atual", p.versao_atual)
    .eq("status", "contraproposta")
    .select("id")
    .maybeSingle();
  if (!voltou) return { ok: false, error: MSG_RETIRAR_MUDOU };

  const { error: erroVersao } = await admin.from("proposta_versoes").delete().eq("proposta_id", p.id).eq("versao", p.versao_atual);
  if (erroVersao) {
    // A versão ficou: a proposta volta a ser exatamente o que era (a contraproposta continua de pé).
    await admin
      .from("propostas")
      .update({ status: p.status, versao_atual: p.versao_atual, valida_ate: p.valida_ate, atualizada_em: p.atualizada_em })
      .eq("id", p.id)
      .eq("versao_atual", decisao.versaoAtual);
    return { ok: false, error: FALHOU };
  }

  // O cartão que a contraproposta deixou na conversa (o mesmo texto que o envio gravou), de quem a fez.
  let mensagensApagadas: string[] = [];
  try {
    const { data: apagadas } = await admin
      .from("messages")
      .delete()
      .eq("proposta_id", p.id)
      .eq("sender_id", user.id)
      .like("body", `${inicioDoCartaoDaContraproposta(p.numero, p.versao_atual)}%`)
      .select("id");
    mensagensApagadas = ((apagadas ?? []) as { id: string }[]).map((m) => m.id);
  } catch {
    /* o cartão é complemento; a proposta já voltou */
  }
  revalidatePath("/dashboard/orcamentos");
  revalidatePath(`/dashboard/propostas/${p.id}`);
  revalidatePath("/dashboard/mensagens");
  return { ok: true, versaoAtual: decisao.versaoAtual, mensagensApagadas };
}
