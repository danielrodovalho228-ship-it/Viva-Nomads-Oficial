import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { linkDoComprovante, linkProtegidoDe } from "@/lib/protecao/servidor";
import { diaDoCorte, valorDaCaucaoRecebida } from "@/lib/caucao/devolucao-nos-prazos";
import { fimDoPrazoDeResposta, prazoDeRespostaTerminou } from "@/lib/caucao/devolucao-maquina";
import { TIPOS_DO_DESCONTO } from "@/lib/caucao/parecer";
import type { DescontosView } from "@/lib/caucao/resposta";

/*
  E1261 PR 2 — o que as telas da resposta (morador) e da retirada (dono) precisam (ESPEC-E1261 v18, 4.2, 4.3 e 10.8;
  PRONTIDAO-E1261-PR2-v6, 3.7). Só leitura, no servidor; a chave vive dentro (sem ela, nada). Só quem é a parte pedida do
  contrato lê; os itens são os do parecer (o regime dos itens), com as fotos da conferência e o comprovante pelos links
  protegidos (as regras de leitura de cada um). O retirado vem com a data e a resposta que tinha.
*/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const rotulo = (categoria: string) => TIPOS_DO_DESCONTO.find((t) => t.valor === categoria)?.rotulo ?? categoria;

export async function descontosDosContratos(contratoIds: string[], papel: "dono" | "morador"): Promise<Record<string, DescontosView>> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return {};
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return {};
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return {};
  const agora = new Date();
  const out: Record<string, DescontosView> = {};
  for (const id of contratoIds.filter((x) => UUID_RE.test(x))) {
    try {
      const { data: c } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", id).maybeSingle();
      if (!c) continue;
      const dono = (c.properties as unknown as { owner_id?: string } | null)?.owner_id ?? null;
      if ((papel === "dono" ? dono : (c.tenant_id as string | null)) !== user.id) continue;
      const [{ data: linha }, { data: itens }, caucao] = await Promise.all([
        admin.from("caucao_prazos").select("parecer_em, aviso_parecer_em, respostas_em, devolvida_em, disputa_fim_em").eq("contrato_id", id).maybeSingle(),
        admin.from("caucao_desconto_itens").select("id, valor, categoria, comodo, descricao, status, status_antes_retirada, retirado_em, contestacao_texto, foto_entrada_path, foto_saida_path, comprovante_path, criado_em").eq("contrato_id", id),
        valorDaCaucaoRecebida(admin, id),
      ]);
      const l = linha as { parecer_em: string | null; aviso_parecer_em: string | null; respostas_em: string | null; devolvida_em: string | null; disputa_fim_em?: string | null } | null;
      const lista = (itens ?? []) as { id: string; valor: number; categoria: string; comodo: string; descricao: string | null; status: string; status_antes_retirada: string | null; retirado_em: string | null; contestacao_texto: string | null; foto_entrada_path: string | null; foto_saida_path: string | null; comprovante_path: string | null; criado_em: string }[];
      if (!l?.parecer_em || !lista.length || caucao == null) continue;
      out[id] = {
        contratoId: id,
        papel,
        caucao,
        janelaAberta: !l.aviso_parecer_em || !prazoDeRespostaTerminou(l.aviso_parecer_em, agora),
        contestarAte: l.aviso_parecer_em ? fimDoPrazoDeResposta(l.aviso_parecer_em).toISOString() : null,
        respondido: !!l.respostas_em,
        devolvida: !!l.devolvida_em,
        // E1261 PR 3 (F27): depois do acordo ou do resultado, o botão de retirar não aparece.
        disputaEncerrada: !!l.disputa_fim_em,
        itens: lista
          .slice()
          .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))
          .map((i) => ({
            id: i.id,
            valor: Number(i.valor),
            tipo: rotulo(i.categoria),
            comodo: i.comodo,
            descricao: i.descricao,
            status: i.status,
            statusAntes: i.status_antes_retirada,
            retiradoEm: i.retirado_em,
            contestacao: i.contestacao_texto,
            fotoEntradaUrl: linkProtegidoDe(i.foto_entrada_path, user.id),
            fotoSaidaUrl: linkProtegidoDe(i.foto_saida_path, user.id),
            comprovanteUrl: linkDoComprovante(i.comprovante_path, user.id),
          })),
      };
    } catch (e) {
      console.error("[caucao-descontos] a leitura dos descontos falhou:", id, e instanceof Error ? e.message : e);
    }
  }
  return out;
}
