/*
  E1418 F3 — o aviso da lista de interessados (só o servidor, chamado pelo cron diário de resumo-pedidos).
  Para cada inscrição cuja cidade (com o MESMO estado) já tem anúncio ativo: um e-mail, com a saída de um clique, e a
  linha é apagada logo depois — o e-mail não serve para mais nada. Falhou o envio, a linha fica para o dia seguinte.
*/
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/notifications/email";
import { SITE_URL } from "@/lib/site";
import { slugDaCidade } from "@/lib/indice-cidades";
import {
  emailDoAvisoDaCidade,
  interessadosParaAvisar,
} from "@/lib/pedidos/interessados";
import { assinarSaidaInteressado } from "@/lib/pedidos/interessados-saida";

const POR_RODADA = 200;

export async function avisarInteressadosDasCidades(): Promise<{
  avisados: number;
  falhas: number;
}> {
  const admin = createAdminClient();
  const segredo = process.env.CRON_SECRET ?? "";
  if (!admin || !segredo) return { avisados: 0, falhas: 0 };
  const { data: lista, error } = await admin
    .from("interessados_cidade")
    .select("id, email, cidade, uf")
    .order("criado_em")
    .limit(POR_RODADA);
  if (error || !lista?.length) return { avisados: 0, falhas: 0 };
  const ufs = [...new Set((lista as { uf: string }[]).map((x) => x.uf))];
  const { data: ativos } = await admin
    .from("properties")
    .select("city, state")
    .eq("status", "active")
    .in("state", [...ufs, ...ufs.map((u) => u.toLowerCase())]);
  const alvo = interessadosParaAvisar(
    lista as { id: string; email: string; cidade: string; uf: string }[],
    (ativos ?? []) as { city: string | null; state: string | null }[],
  );
  let avisados = 0;
  let falhas = 0;
  for (const x of alvo) {
    const sair = `${SITE_URL}/interessados/sair?i=${encodeURIComponent(x.id)}&t=${encodeURIComponent(assinarSaidaInteressado(x.id, segredo))}`;
    const umClique = `${SITE_URL}/api/interessados/sair?i=${encodeURIComponent(x.id)}&t=${encodeURIComponent(assinarSaidaInteressado(x.id, segredo))}`;
    const e = emailDoAvisoDaCidade({
      cidade: x.cidade,
      uf: x.uf,
      linkCidade: `${SITE_URL}/cidades/${slugDaCidade(x.cidade)}`,
      linkSair: sair,
    });
    const r = await sendEmail({
      to: x.email,
      subject: e.subject,
      html: e.html,
      text: e.text,
      descadastroUmCliqueUrl: umClique,
      evento: "interessados_cidade",
    }).catch(() => ({ error: "falhou" }) as { error: string });
    if ("error" in r && r.error) {
      falhas++;
      continue;
    }
    // Avisado: o e-mail sai da lista (só servia para isto).
    await admin.from("interessados_cidade").delete().eq("id", x.id);
    avisados++;
  }
  return { avisados, falhas };
}
