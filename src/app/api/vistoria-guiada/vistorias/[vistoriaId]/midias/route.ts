import { createAdminClient } from "@/lib/supabase/admin";
import { permite, type Acao, type Finalidade, type RespostaDeEnvioDeMidia } from "@/lib/vistoria-guiada/contrato-f2";
import { lerEnvioDeMidia } from "@/lib/vistoria-guiada/pedidos";
import { BUCKET, falhar, falharPelaBase, gravacao, lerJson, responder, type Admin, type Sessao } from "@/lib/vistoria-guiada/servidor";

const ACAO: Record<Finalidade, Acao> = {
  captura: "midiaDaCaptura",
  contestacao: "midiaDaContestacao",
  "pedido-da-equipe": "midiaPedidaPelaEquipe",
};

/** O link de envio para o caminho escolhido pela base. O link vai só na resposta: nunca para registos nem erros. */
async function link(admin: Admin, caminho: string, mime: string, midiaId: string, confirmarAte: string): Promise<RespostaDeEnvioDeMidia | null> {
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(caminho, { upsert: false });
  if (error || !data?.signedUrl) return null;
  return { midiaId, envio: { url: data.signedUrl, metodo: "PUT", cabecalhos: { "content-type": mime, "x-upsert": "false" }, confirmarAte } };
}

/**
 * E1387 F2, §4 e regra 1: pede o envio de uma mídia. A finalidade escolhe a linha da matriz; a base escolhe o caminho
 * ({contrato}/{momento}/{fase}/{id}.{ext}) e grava a mídia como pendente, com 15 min para confirmar; o servidor emite
 * um link assinado só para esse objeto, sem substituição. O que fica na chave de idempotência nunca leva o link.
 */
export async function POST(request: Request, { params }: { params: Promise<{ vistoriaId: string }> }) {
  const { vistoriaId } = await params;
  const admin = createAdminClient();
  return gravacao(
    request,
    vistoriaId,
    "confirmarMidia",
    (t) => lerJson(t, lerEnvioDeMidia),
    async (s, v, p) => {
      if (!permite(ACAO[v.finalidade], p.fase, p.papel)) return falhar("fase_nao_permite");
      if (!admin) return falhar("indisponivel");
      const { data, error } = await s.supabase.rpc("vistoria_guiada_midia_pedir", { p_vistoria: vistoriaId, p_midia: v });
      if (error) return falharPelaBase(error, "pedir mídia");
      const pedido = data as { midiaId: string; caminho: string; confirmarAte: string };
      const corpo = await link(admin, pedido.caminho, v.mime, pedido.midiaId, pedido.confirmarAte);
      if (!corpo) {
        await s.supabase.rpc("vistoria_guiada_midia_recusar", { p_vistoria: vistoriaId, p_midia: pedido.midiaId });
        console.error("[vistoria-guiada] pedir mídia: o armazenamento não emitiu o link");
        return falhar("indisponivel");
      }
      return { estado: 201, corpo, guardar: { midiaId: pedido.midiaId, mime: v.mime } };
    },
    async (s: Sessao, guardado) => {
      // O mesmo pedido de novo: o mesmo midiaId, com um link novo para o mesmo caminho (o primeiro nunca se guardou).
      const g = guardado as { midiaId: string; mime: string };
      if (!admin) return falhar("indisponivel");
      const { data, error } = await s.supabase.rpc("vistoria_guiada_midia_pendente", { p_vistoria: vistoriaId, p_midia: g.midiaId });
      if (error) return falharPelaBase(error, "pedir mídia de novo");
      const m = data as { caminho: string; expirada: boolean; confirmarAte: string };
      if (m.expirada) return falhar("envio_expirado");
      const corpo = await link(admin, m.caminho, g.mime, g.midiaId, m.confirmarAte);
      return corpo ? responder(corpo, 201) : falhar("indisponivel");
    },
  );
}
