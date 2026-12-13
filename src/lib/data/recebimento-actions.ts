"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { codigoConfere, quemSouEuParaDinheiro } from "@/lib/seguranca/confirmacao-dinheiro-servidor";
import { exigirCodigoDinheiro, MSG_CODIGO_DINHEIRO } from "@/lib/seguranca/confirmacao-dinheiro";
import { MSG_DINHEIRO_PARADO } from "@/lib/seguranca/aparelho-novo";
import { dinheiroTravado } from "@/lib/seguranca/trava-dinheiro-servidor";
import { erroBancoPT } from "@/lib/erros-banco";
import { ehTipoChavePix, mascararChavePix, normalizarChavePix, rotuloTipoChavePix, type ChavePix } from "@/lib/conta/chave-pix";

type Resultado = { ok: boolean; error?: string };

const MSG_PIX_SEM_LEITURA = "Não foi possível ler a chave Pix agora.";

/** O que a tela mostra: o tipo e a chave MASCARADA. A chave inteira só volta para o próprio dono ao copiar. */
export interface MinhaChavePix {
  tipo: ChavePix["tipo"];
  rotuloTipo: string;
  mascarada: string;
  chave: string;
  atualizadoEm: string;
}

/**
 * PERFIL-B (mockup perfil-07-pagamentos, "Como você recebe"): a chave Pix em que o proprietário recebe o valor mensal
 * direto do morador. Tudo pelo cliente da SESSÃO: a RLS da 0236 só deixa a própria pessoa ler e gravar a sua linha.
 * Leitura que falha LANÇA (nunca vira "sem chave"): a tela mostra a falha em vez do formulário vazio.
 */
export async function minhaChavePix(): Promise<MinhaChavePix | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("recebimento_pix").select("tipo, chave, atualizado_em").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(MSG_PIX_SEM_LEITURA);
  if (!data) return null;
  const linha = data as { tipo: string; chave: string; atualizado_em: string };
  if (!ehTipoChavePix(linha.tipo)) return null;
  const c: ChavePix = { tipo: linha.tipo, chave: linha.chave };
  return { tipo: c.tipo, rotuloTipo: rotuloTipoChavePix(c.tipo), mascarada: mascararChavePix(c), chave: c.chave, atualizadoEm: linha.atualizado_em };
}

/*
  Segurança F2a: mudar os dados de recebimento pede o código da confirmação extra (enviarCodigoDeDinheiro). Desde a 0418
  a sessão só LÊ recebimento_pix; a escrita é desta ação, pelo admin, só na linha da própria pessoa e só depois do código.
*/
export async function salvarChavePix(tipo: string, chave: string, codigo: string): Promise<Resultado> {
  const r = normalizarChavePix(tipo, chave);
  if (!r.ok) return { ok: false, error: r.erro };
  const user = await quemSouEuParaDinheiro(await createClient());
  if (!user) return { ok: false, error: "Entre para salvar a chave." };
  if (await dinheiroTravado(user.id)) return { ok: false, error: MSG_DINHEIRO_PARADO };
  if (!(await exigirCodigoDinheiro(user, codigo, codigoConfere))) return { ok: false, error: MSG_CODIGO_DINHEIRO };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Sem conexão com o banco." };
  const { error } = await admin
    .from("recebimento_pix")
    .upsert({ user_id: user.id, tipo: r.chave.tipo, chave: r.chave.chave, atualizado_em: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { ok: false, error: erroBancoPT(error, "Não foi possível salvar a chave Pix.") };
  return { ok: true };
}

export async function removerChavePix(codigo: string): Promise<Resultado> {
  const user = await quemSouEuParaDinheiro(await createClient());
  if (!user) return { ok: false, error: "Entre para remover a chave." };
  if (await dinheiroTravado(user.id)) return { ok: false, error: MSG_DINHEIRO_PARADO };
  if (!(await exigirCodigoDinheiro(user, codigo, codigoConfere))) return { ok: false, error: MSG_CODIGO_DINHEIRO };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Sem conexão com o banco." };
  const { error } = await admin.from("recebimento_pix").delete().eq("user_id", user.id);
  if (error) return { ok: false, error: erroBancoPT(error, "Não foi possível remover a chave Pix.") };
  return { ok: true };
}
