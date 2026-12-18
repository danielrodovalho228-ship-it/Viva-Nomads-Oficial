import { createAdminClient } from "@/lib/supabase/admin";
import { ORIGEM_DA_MIDIA, type CodigoDeErro, type MidiaNaResposta } from "@/lib/vistoria-guiada/contrato-f2";
import { conferirArquivo } from "@/lib/vistoria-guiada/arquivo";
import { codigoDaBase } from "@/lib/vistoria-guiada/erros";
import { lerCorpoVazio } from "@/lib/vistoria-guiada/pedidos";
import { assinarLeitura, BUCKET, ehUuid, falhar, falharPelaBase, gravacao, responder, type Admin } from "@/lib/vistoria-guiada/servidor";

type Confirmada = Omit<MidiaNaResposta, "origem" | "som" | "url" | "urlExpiraEm">;

async function comUrl(admin: Admin, midia: Confirmada, caminho: string): Promise<{ midia: MidiaNaResposta } | null> {
  const a = (await assinarLeitura(admin, [caminho]))?.get(caminho);
  if (!a) return null;
  return { midia: { ...midia, origem: ORIGEM_DA_MIDIA, ...(midia.tipo === "video" ? { som: false as const } : {}), url: a.url, urlExpiraEm: a.expiraEm } };
}

/**
 * E1387 F2, §4 passo 3 e regra 1: a confirmação do envio, até 15 min depois do link. O servidor confere o objeto
 * (existe, tamanho, primeiros bytes, sha-256; no vídeo, até 60 s e sem faixa de áudio) e que é da fase aberta. Qualquer
 * falha: apaga o arquivo e a mídia pendente, e recusa. Só depois a mídia conta (vaga, resumo) e ganha URL de leitura.
 */
export async function POST(request: Request, { params }: { params: Promise<{ vistoriaId: string; midiaId: string }> }) {
  const { vistoriaId, midiaId } = await params;
  const admin = createAdminClient();
  return gravacao(
    request,
    vistoriaId,
    "confirmarMidia",
    lerCorpoVazio,
    async (s) => {
      if (!ehUuid(midiaId)) return falhar("nao_encontrada");
      if (!admin) return falhar("indisponivel");
      const { data, error } = await s.supabase.rpc("vistoria_guiada_midia_pendente", { p_vistoria: vistoriaId, p_midia: midiaId });
      if (error) return falharPelaBase(error, "confirmar mídia");
      const m = data as { caminho: string; mime: string; bytes: number; sha256: string; expirada: boolean; faseAberta: boolean };
      const recusar = async (codigo: CodigoDeErro) => {
        await admin.storage.from(BUCKET).remove([m.caminho]);
        await s.supabase.rpc("vistoria_guiada_midia_recusar", { p_vistoria: vistoriaId, p_midia: midiaId });
        return falhar(codigo);
      };
      if (m.expirada) return recusar("envio_expirado");
      if (!m.faseAberta) return recusar("fase_nao_permite");
      const { data: blob, error: eBaixar } = await admin.storage.from(BUCKET).download(m.caminho);
      if (eBaixar || !blob) return recusar("arquivo_invalido");
      const conferido = conferirArquivo(m, new Uint8Array(await blob.arrayBuffer()));
      if (!conferido.ok) return recusar(conferido.codigo);
      const c = await s.supabase.rpc("vistoria_guiada_midia_confirmar", { p_vistoria: vistoriaId, p_midia: midiaId, p_duracao: conferido.duracaoS });
      if (c.error) {
        const { codigo } = codigoDaBase(c.error);
        return codigo === "indisponivel" ? falharPelaBase(c.error, "confirmar mídia") : recusar(codigo);
      }
      const corpo = await comUrl(admin, c.data as Confirmada, m.caminho);
      if (!corpo) return falhar("indisponivel");
      return { estado: 200, corpo, guardar: { midia: c.data, caminho: m.caminho } };
    },
    async (_s, guardado) => {
      const g = guardado as { midia: Confirmada; caminho: string };
      const corpo = admin ? await comUrl(admin, g.midia, g.caminho) : null;
      return corpo ? responder(corpo) : falhar("indisponivel");
    },
  );
}
