"use server";

import { createClient } from "@/lib/supabase/server";
import { MSG_FECHAR_FALHOU, fechoConfirmado, sessoesDaResposta, type SessaoDaConta } from "@/lib/seguranca/sessoes";
import type { ResultadoTrava } from "@/lib/seguranca/aparelho-novo";
import { travarDinheiroDaSessao } from "@/lib/seguranca/trava-dinheiro-servidor";

/*
  Segurança F1b — Sessões e aparelhos. Tudo pela sessão da própria pessoa: as funções da migração 0417 leem e fecham só
  as sessões de auth.uid() e nunca a deste aparelho. Sem cliente admin.
*/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function minhasSessoes(): Promise<{ ok: true; sessoes: SessaoDaConta[] } | { ok: false }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false };
  const { data, error } = await supabase.rpc("minhas_sessoes");
  const sessoes = sessoesDaResposta(data);
  if (error || !sessoes) return { ok: false };
  return { ok: true, sessoes };
}

export async function fecharSessao({ id, naoFuiEu }: { id: string; naoFuiEu: boolean }): Promise<{ ok: true; trava: ResultadoTrava | null } | { ok: false; erro: string }> {
  if (!UUID.test(id)) return { ok: false, erro: MSG_FECHAR_FALHOU };
  const supabase = await createClient();
  if (!supabase) return { ok: false, erro: MSG_FECHAR_FALHOU };
  // Só um fecho confirmado pelo banco (true) vira "Sessão fechada" (Pista 3, #4716).
  if (!fechoConfirmado(await supabase.rpc("fechar_minha_sessao", { p_id: id }))) return { ok: false, erro: MSG_FECHAR_FALHOU };
  // Segurança F2c: o "Não fui eu" da lista segue o mesmo caminho do alerta. A trava está desligada enquanto a verificação
  // de identidade não está ativa ("desligada"); o resultado vai para a tela, que só promete o que a rotina confirmou.
  const uid = naoFuiEu ? ((await supabase.auth.getUser()).data.user?.id ?? null) : null;
  const trava = naoFuiEu ? await travarDinheiroDaSessao(uid) : null;
  return { ok: true, trava };
}
