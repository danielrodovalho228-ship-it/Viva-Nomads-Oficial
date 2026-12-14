/*
  E1455 — as leituras do SERVIDOR para a pergunta do anúncio (cliente de serviço). Sem "use server": funções internas,
  nunca chamadas do navegador. A identidade vem da fonte única (estadoIdentidade); a falha de leitura devolve null e a
  regra recusa (decidirPergunta). O estado de confiança nunca carrega o e-mail nem o telefone, só se foram verificados.
*/
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import type { EstadoIdentidade } from "@/lib/identidade/estado";
import { situacaoLimite } from "@/lib/limites";
import {
  confiancaDeQuemPergunta,
  JANELA_LIMITE_PERGUNTAS_S,
  LIMITE_PERGUNTAS_ANUNCIO,
  LIMITE_PERGUNTAS_CONTA,
  recusaPorLimite,
  type ConfiancaDeQuemPergunta,
  type DecisaoPergunta,
} from "@/lib/pergunta/regra";

/** A identidade dos dois lados, ou null se alguma leitura falhar. */
export async function identidadesDaPergunta(
  admin: SupabaseClient,
  proprietarioId: string,
  quemPerguntaId: string,
  agora = new Date(),
): Promise<{ proprietario: EstadoIdentidade; quemPergunta: EstadoIdentidade } | null> {
  try {
    const [proprietario, quemPergunta] = await Promise.all([estadoIdentidade(admin, proprietarioId, agora), estadoIdentidade(admin, quemPerguntaId, agora)]);
    return { proprietario, quemPergunta };
  } catch {
    return null;
  }
}

/** Cerca 1: a identidade só do proprietário (lida também sem sessão: decide se o botão aparece). null = a leitura falhou. */
export async function identidadeDoProprietario(admin: SupabaseClient, proprietarioId: string, agora = new Date()): Promise<EstadoIdentidade | null> {
  try {
    return await estadoIdentidade(admin, proprietarioId, agora);
  } catch {
    return null;
  }
}

/** Cerca 4: os tectos de perguntas (o do anúncio primeiro; o da conta só se o do anúncio passou). Falha FECHADA. */
export async function tectosDaPergunta(quemPerguntaId: string, propertyId: string): Promise<DecisaoPergunta | null> {
  const anuncio = await situacaoLimite(`pergunta:a:${quemPerguntaId}:${propertyId}`, LIMITE_PERGUNTAS_ANUNCIO, JANELA_LIMITE_PERGUNTAS_S);
  const conta = anuncio === "ok" ? await situacaoLimite(`pergunta:c:${quemPerguntaId}`, LIMITE_PERGUNTAS_CONTA, JANELA_LIMITE_PERGUNTAS_S) : null;
  return recusaPorLimite(anuncio, conta);
}

/** Os sinais da conta (auth.users) que entram na confiança: só as datas de confirmação, nunca o contacto. */
export interface SinaisDaConta {
  id: string;
  email_confirmed_at?: string | null;
  phone_confirmed_at?: string | null;
}

/** O estado de confiança de quem pergunta. A identidade já lida pode ser reusada (evita ler de novo). */
export async function confiancaDoInteressado(
  admin: SupabaseClient,
  conta: SinaisDaConta,
  identidade?: EstadoIdentidade,
  agora = new Date(),
): Promise<ConfiancaDeQuemPergunta> {
  const [id, tel] = await Promise.all([
    identidade ? Promise.resolve(identidade) : estadoIdentidade(admin, conta.id, agora),
    admin.from("telefone_verificacao").select("verificado_em").eq("user_id", conta.id).maybeSingle(),
  ]);
  return confiancaDeQuemPergunta({
    identidade: id,
    emailConfirmadoEm: conta.email_confirmed_at ?? null,
    telefoneConfirmadoEm: conta.phone_confirmed_at ?? null,
    // Leitura do telefone que falha = "não verificado" (o aviso nunca afirma o que não conferiu).
    telefoneVerificadoEm: tel.error ? null : ((tel.data as { verificado_em?: string | null } | null)?.verificado_em ?? null),
    agora,
  });
}
