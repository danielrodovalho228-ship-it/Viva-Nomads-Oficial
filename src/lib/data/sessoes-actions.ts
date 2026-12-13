"use server";

import { createClient } from "@/lib/supabase/server";
import { MSG_FECHAR_FALHOU, MSG_NAO_FUI_EU, type SessaoDaConta } from "@/lib/seguranca/sessoes";
import { TEXTOS_ALERTA } from "@/lib/seguranca/aparelho-novo";
import { travarDinheiroDaSessao } from "@/lib/seguranca/trava-dinheiro-servidor";

/*
  Segurança F1b — Sessões e aparelhos. Tudo pela sessão da própria pessoa: as funções da migração 0417 leem e fecham só
  as sessões de auth.uid() e nunca a deste aparelho. Sem cliente admin.
*/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Linha = { id: string; criada_em: string; ultima_atividade: string | null; user_agent: string | null; atual: boolean };

export async function minhasSessoes(): Promise<{ ok: true; sessoes: SessaoDaConta[] } | { ok: false }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false };
  const { data, error } = await supabase.rpc("minhas_sessoes");
  if (error || !Array.isArray(data)) return { ok: false };
  return {
    ok: true,
    sessoes: (data as Linha[]).map((l) => ({
      id: String(l.id),
      criadaEm: String(l.criada_em),
      ultimaAtividade: l.ultima_atividade ? String(l.ultima_atividade) : null,
      userAgent: l.user_agent ?? null,
      atual: l.atual === true,
    })),
  };
}

export async function fecharSessao({ id, naoFuiEu }: { id: string; naoFuiEu: boolean }): Promise<{ ok: true; aviso: string | null } | { ok: false; erro: string }> {
  if (!UUID.test(id)) return { ok: false, erro: MSG_FECHAR_FALHOU };
  const supabase = await createClient();
  if (!supabase) return { ok: false, erro: MSG_FECHAR_FALHOU };
  const { data, error } = await supabase.rpc("fechar_minha_sessao", { p_id: id });
  if (error || data !== true) return { ok: false, erro: MSG_FECHAR_FALHOU };
  // Segurança F2c: o "Não fui eu" da lista segue o mesmo caminho do alerta — trava o dinheiro.
  if (naoFuiEu) await travarDinheiroDaSessao((await supabase.auth.getUser()).data.user?.id ?? "");
  return { ok: true, aviso: naoFuiEu ? `${MSG_NAO_FUI_EU} ${TEXTOS_ALERTA.depoisNaoFuiEu}` : null };
}
