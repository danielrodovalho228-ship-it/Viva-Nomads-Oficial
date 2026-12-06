import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { URL_DO_MORADOR, urlDoDono } from "./devolucao-maquina";
import { addDias } from "./prazos";
import { DIAS_DO_ARQUIVAMENTO, DIAS_DO_AVISO_DE_ARQUIVAMENTO, TEXTO_DISPUTA_ARQUIVADA, textoAvisoArquivamento } from "./disputa";

/*
  E1261 PR 3 — o arquivamento da disputa, na rotina diária (ESPEC-E1261 v21, secção 6, saída (c); PRONTIDAO-E1261-PR3-v7, 3.5
  e 3.8; secção 10.4, avisos 13 e 14). Corre dentro de rodarCaucaoPrazos, depois da chave e do dia do corte.
   - Aos 83 dias de calendário de Brasília sem movimento (a base é o último movimento; sem nenhum, o envio com contestação):
     o aviso 13 aos dois, com o dia do arquivamento. A hora grava-se só com a prova de cada pessoa; o reenvio vai só a quem
     falta. Um movimento limpa a hora (as funções da 0374): o ciclo seguinte volta a avisar.
   - Aos 90: a disputa arquivada (a função arquivar_disputa_caucao, que confere tudo de novo, com a linha presa), e o aviso
     14 aos dois, com a hora do aviso no ciclo, também só com prova.
  O sino conta como aviso (lotes 27 e 29): por isso, antes de avisar num ciclo novo, os avisos do ciclo anterior (criados
  antes da base do ciclo) saem do sino; os deste ciclo ficam, e quem os tem não recebe de novo.
*/
type Admin = SupabaseClient;
const AVISO_13 = "caucao_arquivamento_aviso" as const;
const AVISO_14 = "caucao_disputa_arquivada" as const;
const CTA = "Ver a caução";
const diaDeBrasilia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate + "T00:00:00Z") - Date.parse(de + "T00:00:00Z")) / 86_400_000);

/** Os avisos de um ciclo anterior saem do sino: o deste ciclo não pode contar como já dado. */
async function limparCicloAnterior(admin: Admin, evento: string, contratoId: string, base: string, agora: Date) {
  await admin.from("avisos").update({ resolvido_em: agora.toISOString() }).eq("evento", evento).eq("ref_id", contratoId).is("resolvido_em", null).lt("criado_em", base);
}

async function aosDois(admin: Admin, contratoId: string, evento: typeof AVISO_13 | typeof AVISO_14, texto: string): Promise<boolean> {
  // Carregado só quando há disputa a tratar: a rotina dos prazos não puxa a máquina da devolução (e o atendimento) à toa.
  const { avisarComProva, partesDoContrato } = await import("./devolucao-servidor");
  const partes = await partesDoContrato(admin, contratoId);
  if (!partes) return false;
  return avisarComProva(admin, {
    evento,
    contratoId,
    texto,
    cta: CTA,
    para: [
      { uid: partes.dono, papel: "dono", url: urlDoDono(contratoId) },
      { uid: partes.morador, papel: "morador", url: URL_DO_MORADOR },
    ],
  });
}

export async function passoDaDisputa(admin: Admin, agora: Date): Promise<{ avisos: number; arquivadas: number }> {
  const out = { avisos: 0, arquivadas: 0 };
  const { data: linhas } = await admin
    .from("caucao_prazos")
    .select("contrato_id, respostas_em, disputa_movimento_em, aviso_arquivamento_em")
    .not("respostas_em", "is", null)
    .is("disputa_fim_em", null)
    .is("devolvida_em", null);
  const hoje = diaDeBrasilia(agora);
  for (const l of (linhas ?? []) as { contrato_id: string; respostas_em: string; disputa_movimento_em: string | null; aviso_arquivamento_em: string | null }[]) {
    const { data: contestados } = await admin.from("caucao_desconto_itens").select("id").eq("contrato_id", l.contrato_id).eq("status", "contestado");
    if (!contestados?.length) continue;
    const { data: abertos } = await admin.from("caucao_disputa_arquivamentos").select("id, arquivada_em, avisado_em").eq("contrato_id", l.contrato_id).is("retomada_em", null);
    const aberto = ((abertos ?? []) as { id: string; arquivada_em: string; avisado_em: string | null }[])[0];
    if (aberto) {
      // Arquivada: falta só o aviso 14 deste ciclo, se ainda não houve prova dos dois.
      if (!aberto.avisado_em) {
        // Lote 36, 4 (a folga de um dia): a hora do sino é a do banco e a do arquivamento é a do servidor; com o relógio do
        // servidor adiantado, o aviso 14 deste ciclo nasce "antes" do arquivamento. O do ciclo anterior tem 90 dias ou mais.
        const comFolga = new Date(Date.parse(aberto.arquivada_em) - 86_400_000).toISOString();
        await limparCicloAnterior(admin, AVISO_14, l.contrato_id, comFolga, agora);
        if (await aosDois(admin, l.contrato_id, AVISO_14, TEXTO_DISPUTA_ARQUIVADA)) {
          await admin.from("caucao_disputa_arquivamentos").update({ avisado_em: agora.toISOString() }).eq("id", aberto.id).is("avisado_em", null);
          out.avisos++;
        }
      }
      continue;
    }
    const base = l.disputa_movimento_em ?? l.respostas_em;
    const dias = diasEntre(diaDeBrasilia(new Date(base)), hoje);
    if (dias >= DIAS_DO_ARQUIVAMENTO) {
      const { data: r } = await admin.rpc("arquivar_disputa_caucao", { p_contrato: l.contrato_id, p_agora: agora.toISOString() });
      if (!(r as { ok?: boolean } | null)?.ok) continue;
      out.arquivadas++;
      // O aviso 13 do ciclo sai do sino: a disputa já foi arquivada.
      await limparCicloAnterior(admin, AVISO_13, l.contrato_id, agora.toISOString(), agora);
      const { data: novo } = await admin.from("caucao_disputa_arquivamentos").select("id, arquivada_em").eq("contrato_id", l.contrato_id).is("retomada_em", null);
      const n = ((novo ?? []) as { id: string; arquivada_em: string }[])[0];
      if (n && (await aosDois(admin, l.contrato_id, AVISO_14, TEXTO_DISPUTA_ARQUIVADA))) {
        await admin.from("caucao_disputa_arquivamentos").update({ avisado_em: agora.toISOString() }).eq("id", n.id).is("avisado_em", null);
        out.avisos++;
      }
      continue;
    }
    if (dias >= DIAS_DO_AVISO_DE_ARQUIVAMENTO && !l.aviso_arquivamento_em) {
      await limparCicloAnterior(admin, AVISO_13, l.contrato_id, base, agora);
      const arquivaEm = addDias(diaDeBrasilia(new Date(base)), DIAS_DO_ARQUIVAMENTO);
      if (await aosDois(admin, l.contrato_id, AVISO_13, textoAvisoArquivamento({ arquivaEm }))) {
        // Condicional: um movimento entre a leitura e a escrita já limpou o ciclo, e a marca não se grava por cima.
        await admin
          .from("caucao_prazos")
          .update({ aviso_arquivamento_em: agora.toISOString() })
          .eq("contrato_id", l.contrato_id)
          .is("aviso_arquivamento_em", null)
          .is("disputa_fim_em", null);
        out.avisos++;
      }
    }
  }
  return out;
}
