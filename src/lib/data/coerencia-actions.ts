"use server";

/*
  E1436 — ações da coerência do conjunto de fotos (etapa Fotos do cadastro e da edição):
  • conferirCoerenciaFotos: o servidor lê as fotos do PRÓPRIO bucket (só a pasta do dono), pede o juízo do conjunto e
    grava o veredito por impressão (fotos_coerencia, 0391). Devolve à tela o aviso a mostrar (ou nada).
  • confirmarFotosDoMesmoImovel: regista quem e quando confirmou, para o conjunto atual.
  A trava de publicar (updateProperty → exigirFotosDoMesmoImovel) lê o mesmo veredito pela mesma impressão.
  Chave DETECCAO_FOTOS_ATIVO desligada, sem chave da API ou no laboratório: { estado: "desligada" } ANTES de qualquer
  leitura, e nada sai para o modelo.
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumirLimite, DIA } from "@/lib/limites";
import { integracoesSimuladas } from "@/lib/integracoes";
import { deteccaoAtiva } from "@/lib/fotos/deteccao-chave";
import { MODELO_DETECCAO, caminhoDaGaleria } from "@/lib/fotos/deteccao";
import { LIMITE_COERENCIA_DIA } from "@/lib/fotos/coerencia";
import { lerCoerenciaGravada } from "@/lib/fotos/coerencia-servidor";
import { confirmarCoerencia, conferirCoerencia, type ResultadoCoerencia } from "@/lib/fotos/coerencia-fluxo";
import { conferirConjuntoNoModelo, miniaturaParaCoerencia } from "@/lib/fotos/coerencia-modelo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "property-photos";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function donoDoAnuncio(propertyId: string): Promise<{ uid: string; admin: Admin } | null> {
  if (!UUID.test(propertyId ?? "")) return null;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("properties").select("owner_id").eq("id", propertyId).maybeSingle();
  return data?.owner_id === user.id ? { uid: user.id, admin } : null;
}

/** As URLs das fotos (as da tela, na ordem da galeria) → os caminhos no bucket, só os da pasta do dono. */
function caminhosDoDono(urls: unknown, uid: string): string[] {
  if (!Array.isArray(urls)) return [];
  return urls.map((u) => (typeof u === "string" ? caminhoDaGaleria(u, uid) : null)).filter((x): x is string => !!x);
}

export async function conferirCoerenciaFotos(propertyId: string, urls: string[]): Promise<ResultadoCoerencia> {
  const ligada = !integracoesSimuladas() && !!process.env.ANTHROPIC_API_KEY && (await deteccaoAtiva());
  if (!ligada) return { estado: "desligada" };
  const c = await donoDoAnuncio(propertyId);
  if (!c) return { estado: "desligada" };
  return conferirCoerencia({
    ligada,
    caminhos: caminhosDoDono(urls, c.uid),
    lerVeredito: (impressao) => lerCoerenciaGravada(c.admin, propertyId, impressao),
    limite: () => consumirLimite(`coerencia:dono:${c.uid}`, LIMITE_COERENCIA_DIA, DIA),
    miniatura: async (caminho) => {
      const { data } = await c.admin.storage.from(BUCKET).download(caminho);
      return data ? miniaturaParaCoerencia(new Uint8Array(await data.arrayBuffer())) : null;
    },
    modelo: conferirConjuntoNoModelo,
    gravar: async (impressao, v) => {
      const { error } = await c.admin
        .from("fotos_coerencia")
        .upsert({ property_id: propertyId, impressao, misturado: v.misturado, suspeitas: v.suspeitas, modelo: MODELO_DETECCAO }, { onConflict: "property_id,impressao", ignoreDuplicates: true });
      if (error) console.error("[coerencia] veredito", error.code, error.message);
    },
  });
}

export async function confirmarFotosDoMesmoImovel(propertyId: string, urls: string[]): Promise<{ ok: true } | { ok: false; erro: string }> {
  const c = await donoDoAnuncio(propertyId);
  if (!c) return { ok: false, erro: "Não foi possível confirmar. Entre de novo e tente outra vez." };
  return confirmarCoerencia({
    caminhos: caminhosDoDono(urls, c.uid),
    lerVeredito: (impressao) => lerCoerenciaGravada(c.admin, propertyId, impressao),
    registrar: async (impressao) => {
      const { error } = await c.admin
        .from("fotos_coerencia")
        .update({ confirmado_em: new Date().toISOString(), confirmado_por: c.uid })
        .eq("property_id", propertyId)
        .eq("impressao", impressao)
        .is("confirmado_em", null);
      return !error;
    },
  });
}
