"use server";

import crypto from "node:crypto";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ipHash, situacaoLimite } from "@/lib/limites";
import { integracoesSimuladas } from "@/lib/integracoes";
import { enviarCodigoPorEmail } from "@/lib/auth/codigo-por-email";
import { avaliarEnvioCodigo, mensagemEnvioCodigo, MSG_MUITOS_ENVIOS } from "@/lib/seguranca/codigo-acesso";
import { clienteDoCodigoDinheiro, quemSouEuParaDinheiro } from "@/lib/seguranca/confirmacao-dinheiro-servidor";
import { MSG_DINHEIRO_PARADO } from "@/lib/seguranca/aparelho-novo";
import { dinheiroTravado } from "@/lib/seguranca/trava-dinheiro-servidor";

/*
  Segurança F2a — envia o código da confirmação extra das ações de dinheiro ao e-mail DA SESSÃO. O mesmo caminho e o
  mesmo limitador do código do apagar (E1349): avaliarEnvioCodigo por e-mail e por IP. Nenhum limitador novo.
*/
const MSG_FALHA_ENVIO = "Não foi possível enviar o código agora.";

export async function enviarCodigoDeDinheiro(): Promise<{ ok: boolean; erro?: string }> {
  const eu = await quemSouEuParaDinheiro(await createClient());
  if (!eu) return { ok: false, erro: "Sua sessão terminou. Entre de novo." };
  // Segurança F2c: com a trava do "Não fui eu" ativa, o código nem sai.
  if (await dinheiroTravado(eu.id)) return { ok: false, erro: MSG_DINHEIRO_PARADO };
  const emailHash = crypto.createHash("sha256").update(`codigo:${eu.email}`).digest("hex").slice(0, 32);
  const ip = ipHash(new Request("http://localhost", { headers: await headers() }));
  if (!(await avaliarEnvioCodigo(emailHash, ip, situacaoLimite))) return { ok: false, erro: MSG_MUITOS_ENVIOS };
  if (integracoesSimuladas()) {
    const admin = createAdminClient();
    if (!admin) return { ok: false, erro: MSG_FALHA_ENVIO };
    return (await enviarCodigoPorEmail(admin, eu.email, false, eu.id)) ? { ok: true } : { ok: false, erro: MSG_FALHA_ENVIO };
  }
  const anon = clienteDoCodigoDinheiro();
  if (!anon) return { ok: false, erro: MSG_FALHA_ENVIO };
  const { error } = await anon.auth.signInWithOtp({ email: eu.email, options: { shouldCreateUser: false } });
  const msg = error ? (mensagemEnvioCodigo(error.message || "") ?? MSG_FALHA_ENVIO) : null;
  return msg ? { ok: false, erro: msg } : { ok: true };
}
