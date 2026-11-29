import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { linkDoComprovante } from "@/lib/protecao/servidor";
import { devolverAteDaDisputa, diaDoCorte, valorDaCaucaoRecebida } from "@/lib/caucao/devolucao-nos-prazos";
import { parteIndiscutivel } from "@/lib/caucao/prazos";
import { totalConfirmado } from "@/lib/caucao/devolucao-nos-itens";
import type { DisputaView } from "@/lib/caucao/disputa";

/*
  E1261 PR 3 — o que a tela da disputa precisa (ESPEC-E1261 v21, 6; lote 28, textos 2, 6 e 7; o estado arquivado). Só
  leitura, no servidor; a chave vive dentro (sem ela, nada). Só quem é a parte pedida do contrato lê. A disputa existe com
  um item contestado (aberta ou arquivada) ou depois do fim registado (acordo ou resultado), até a caução ficar devolvida;
  o documento do resultado vai pelo link protegido do comprovante (as duas partes; F28).
*/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function disputasDosContratos(contratoIds: string[], papel: "dono" | "morador"): Promise<Record<string, DisputaView>> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return {};
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return {};
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return {};
  const agora = new Date();
  const out: Record<string, DisputaView> = {};
  for (const id of contratoIds.filter((x) => UUID_RE.test(x))) {
    try {
      const { data: c } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", id).maybeSingle();
      if (!c) continue;
      const dono = (c.properties as unknown as { owner_id?: string } | null)?.owner_id ?? null;
      if ((papel === "dono" ? dono : (c.tenant_id as string | null)) !== user.id) continue;
      const { data: linha } = await admin.from("caucao_prazos").select("respostas_em, devolvida_em, disputa_fim_em, disputa_saida, disputa_valor, disputa_registrado_papel, disputa_documento_path").eq("contrato_id", id).maybeSingle();
      const l = linha as { respostas_em: string | null; devolvida_em: string | null; disputa_fim_em: string | null; disputa_saida: string | null; disputa_valor: number | null; disputa_registrado_papel: string | null; disputa_documento_path: string | null } | null;
      if (!l?.respostas_em || l.devolvida_em) continue;
      const [{ data: itens }, { data: acertos }, { data: abertas }, { data: arquivos }, { data: dossies }, caucao] = await Promise.all([
        admin.from("caucao_desconto_itens").select("valor, status").eq("contrato_id", id),
        admin.from("caucao_acertos").select("id, status, valor_devolvido").eq("contrato_id", id),
        admin.from("caucao_propostas_acordo").select("id, papel, valor, criada_em").eq("contrato_id", id).eq("status", "aberta"),
        admin.from("caucao_disputa_arquivamentos").select("arquivada_em").eq("contrato_id", id).is("retomada_em", null),
        admin.from("caucao_dossies").select("versao, gerado_em").eq("contrato_id", id).order("versao", { ascending: false }).limit(1),
        valorDaCaucaoRecebida(admin, id),
      ]);
      if (caucao == null) continue;
      const lista = ((itens ?? []) as { valor: number; status: string }[]).map((i) => ({ valor: Number(i.valor), status: i.status }));
      const contestado = lista.some((i) => i.status === "contestado");
      const fim = l.disputa_fim_em && l.disputa_saida ? { em: l.disputa_fim_em, valor: Number(l.disputa_valor), papel: l.disputa_registrado_papel as "dono" | "morador", saida: l.disputa_saida as "acordo" | "vistoriador" | "juizado" } : null;
      if (!fim && !contestado) continue;
      const arquivo = ((arquivos ?? []) as { arquivada_em: string }[])[0] ?? null;
      const devolvido = totalConfirmado((acertos ?? []) as { id: string; status: string; valor_devolvido: number | null }[]);
      const proposta = ((abertas ?? []) as { id: string; papel: "dono" | "morador"; valor: number; criada_em: string }[])[0] ?? null;
      const dossie = ((dossies ?? []) as { versao: number; gerado_em: string }[])[0] ?? null;
      out[id] = {
        contratoId: id,
        papel,
        estado: fim ? (fim.saida === "acordo" ? "acordo" : "resultado") : arquivo ? "arquivada" : "aberta",
        caucao,
        piso: parteIndiscutivel(caucao, lista.filter((i) => i.status !== "retirado")),
        devolvido,
        falta: fim ? Math.max(0, Math.round((fim.valor - devolvido) * 100) / 100) : null,
        devolverAte: fim ? await devolverAteDaDisputa(admin, id, agora) : null,
        fim,
        arquivadaEm: arquivo?.arquivada_em ?? null,
        proposta: proposta ? { id: proposta.id, papel: proposta.papel, valor: Number(proposta.valor), criadaEm: proposta.criada_em } : null,
        documentoUrl: l.disputa_documento_path ? linkDoComprovante(l.disputa_documento_path, user.id) : null,
        dossie: dossie ? { versao: Number(dossie.versao), geradoEm: dossie.gerado_em } : null,
      };
    } catch (e) {
      console.error("[caucao-disputa] a leitura da disputa falhou:", id, e instanceof Error ? e.message : e);
    }
  }
  return out;
}
