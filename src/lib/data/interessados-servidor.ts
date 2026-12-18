/*
  E1418 F3 — o aviso da lista de interessados (só o servidor, chamado pelo cron diário de resumo-pedidos).
  Para cada inscrição cuja cidade (com o MESMO estado) já tem anúncio ativo: um e-mail, com a saída de um clique, e a
  linha é apagada logo depois — o e-mail não serve para mais nada. Falhou o envio, a linha fica para o dia seguinte.
  Retenção (§38, 18/12): a inscrição que passa de 12 meses sem aviso sai aqui, antes de tudo.
*/
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/notifications/email";
import { SITE_URL } from "@/lib/site";
import { slugDaCidade } from "@/lib/indice-cidades";
import {
  corteDoPrazoDeInteressado,
  emailDoAvisoDaCidade,
  interessadosParaAvisar,
} from "@/lib/pedidos/interessados";
import { assinarSaidaInteressado } from "@/lib/pedidos/interessados-saida";
import { todasAsPaginas } from "@/lib/admin/paginas";

interface Inscricao {
  id: string;
  email: string;
  cidade: string;
  uf: string;
}

/** Teto de e-mails por rodada (a leitura é da lista inteira). */
const POR_RODADA = 200;

export async function avisarInteressadosDasCidades(): Promise<{
  avisados: number;
  falhas: number;
}> {
  const admin = createAdminClient();
  const segredo = process.env.CRON_SECRET ?? "";
  if (!admin || !segredo) return { avisados: 0, falhas: 0 };
  // §38 (retenção, 18/12): o e-mail espera no máximo 12 meses. Passado o prazo sem aviso, a linha sai aqui, antes de
  // ler a lista (quem venceu já não é avisado). Falhou, tenta outra vez amanhã; o aviso segue na mesma.
  await admin
    .from("interessados_cidade")
    .delete()
    .lt("criado_em", corteDoPrazoDeInteressado(new Date()))
    .then(undefined, () => null);
  // Pista 3 (#4670): a lista INTEIRA, página a página, e só depois o filtro das cidades abertas. Antes, as 200
  // inscrições mais antigas (em cidades ainda fechadas) tapavam as mais novas, de cidades que já abriram. O teto da
  // rodada é de envios, não de leitura.
  const lista = await todasAsPaginas<Inscricao>(
    (de, ate) =>
      admin
        .from("interessados_cidade")
        .select("id, email, cidade, uf")
        .order("criado_em")
        .order("id")
        .range(de, ate),
    undefined,
    { exigir: true },
  ).catch(() => null);
  if (!lista?.length) return { avisados: 0, falhas: 0 };
  const ufs = [...new Set(lista.map((x) => x.uf))];
  const ativos = await todasAsPaginas<{ city: string | null; state: string | null }>(
    (de, ate) =>
      admin
        .from("properties")
        .select("city, state")
        .eq("status", "active")
        .in("state", [...ufs, ...ufs.map((u) => u.toLowerCase())])
        .order("id")
        .range(de, ate),
    undefined,
    { exigir: true },
  ).catch(() => null);
  if (!ativos) return { avisados: 0, falhas: 0 };
  const alvo = interessadosParaAvisar(lista, ativos).slice(0, POR_RODADA);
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
