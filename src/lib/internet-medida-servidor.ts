import "server-only";
import { ehPontoMedicao } from "@/config/niveis";
import { recalcularNivel } from "@/lib/niveis/servidor";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { integracoesSimuladas } from "@/lib/integracoes";
import { geocodeForSave } from "@/lib/integrations/geocoding";
import { notify, type NotificationEvent } from "@/lib/notifications";
import { algumCanalEntregou } from "@/lib/caucao/prova-de-envio";
import { corpoInternetAbaixo, corpoInternetRemedir, paraNotify, type CorpoResidual } from "@/lib/notifications/corpo-e267-residual";
import { INTERNET } from "@/config/internet";
import {
  dentroDoLimite,
  horaDeAvisarRemedicao,
  juntarRodadas,
  rodadaValida,
  sinalMorador,
  validarLocal,
  validoAte,
  type Medicao,
  type MotivoInvalida,
  type Rodada,
} from "@/lib/internet-medida";

type Admin = SupabaseClient;
export type Origem = "cadastro" | "edicao" | "conferencia_entrada";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIA = 86_400_000;

type Linha = { download_mbps: number | string; upload_mbps: number | string; latencia_ms: number; medido_em: string; valido_ate: string };
const medicaoDaLinha = (l: Linha): Medicao => ({
  downloadMbps: Number(l.download_mbps),
  uploadMbps: Number(l.upload_mbps),
  latenciaMs: Number(l.latencia_ms),
  medidoEm: l.medido_em,
  validoAte: l.valido_ate,
});

/** Papel de quem mede: o dono (cadastro/edição) ou o morador do contrato ativo (conferência de entrada). */
async function papelNoImovel(admin: Admin, userId: string, imovelId: string, origem: Origem): Promise<"dono" | "morador" | null> {
  const { data: p } = await admin.from("properties").select("owner_id").eq("id", imovelId).maybeSingle();
  if (!p) return null;
  if (origem !== "conferencia_entrada") return (p as { owner_id: string }).owner_id === userId ? "dono" : null;
  // Morador: inquilino de contrato ATIVO do imóvel (é quando a conferência de entrada aparece).
  const { data: c } = await admin.from("contratos").select("id").eq("property_id", imovelId).eq("tenant_id", userId).eq("status", "ativo").limit(1);
  return (c ?? []).length ? "morador" : null;
}

export async function coordenadasDoImovel(admin: Admin, imovelId: string): Promise<{ lat: number; lng: number } | null> {
  const { data } = await admin.from("properties").select("lat, lng, lat_exata, lng_exata").eq("id", imovelId).maybeSingle();
  const r = data as { lat: number | null; lng: number | null; lat_exata: number | null; lng_exata: number | null } | null;
  if (!r) return null;
  // A coordenada exata (privada) é a que vale; a pública é aproximada.
  const lat = r.lat_exata ?? r.lat;
  const lng = r.lng_exata ?? r.lng;
  return lat != null && lng != null && !(lat === 0 && lng === 0) ? { lat, lng } : null;
}

/**
 * NIVEIS-MEDIR-B (E25b): a medição vale no RASCUNHO. O cadastro só geocodifica ao publicar, então o rascunho pode
 * ainda não ter o ponto no mapa — e sem ele nenhuma medição valida. Para anúncio que ainda não está no ar, o servidor
 * geocodifica o endereço do rascunho e grava o ponto (o mesmo que o Publicar gravaria). Só vale resultado PRECISO: o
 * centro da cidade (fallback do geocodeForSave) nunca serve, para o raio de validação não afrouxar.
 */
export async function coordenadasParaMedir(admin: Admin, sessao: SupabaseClient, imovelId: string): Promise<{ lat: number; lng: number } | null> {
  const atual = await coordenadasDoImovel(admin, imovelId);
  if (atual) return atual;
  const { data } = await admin.from("properties").select("status, neighborhood, city").eq("id", imovelId).maybeSingle();
  const r = data as { status: string | null; neighborhood: string | null; city: string | null } | null;
  if (!r || r.status === "active") return null;
  // O endereço do rascunho é privado: só o dono lê, pela RPC (que confere a posse com a sessão dele).
  const { data: priv } = await sessao.rpc("property_private_details", { prop_id: imovelId });
  const linha = (Array.isArray(priv) ? priv[0] : priv) as { draft_data?: Record<string, unknown> | null; exact_address?: string | null } | null;
  const d = linha?.draft_data && typeof linha.draft_data === "object" ? linha.draft_data : {};
  const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const rua = [txt(d.street), txt(d.numero)].filter(Boolean).join(", ") || txt(linha?.exact_address);
  const bairro = txt(d.neighborhood) || txt(r.neighborhood);
  const cidade = txt(d.city) || txt(r.city);
  if (!rua || !cidade) return null;
  const g = await geocodeForSave({ street: rua, neighborhood: bairro, city: cidade });
  if (g.approximate) return null;
  const { error } = await admin.from("properties").update({ lat: g.lat, lng: g.lng }).eq("id", imovelId).neq("status", "active");
  if (error) return null;
  return coordenadasDoImovel(admin, imovelId);
}

/** null = contagem ilegível (nunca 0: o limite diário valeria por uma leitura que falhou). */
async function medicoesHoje(admin: Admin, imovelId: string, agora: Date): Promise<number | null> {
  const { count, error } = await admin
    .from("internet_medicoes")
    .select("id", { count: "exact", head: true })
    .eq("property_id", imovelId)
    .gte("medido_em", new Date(agora.getTime() - DIA).toISOString());
  if (error) return null;
  return count ?? 0;
}

/** A última medição VALIDADA e vigente do dono (servidor; inclui rascunho, para o próprio dono ver). */
export async function ultimaMedidaDoDono(admin: Admin, imovelId: string, agora: Date): Promise<Medicao | null> {
  const { data } = await admin
    .from("internet_medicoes")
    .select("download_mbps, upload_mbps, latencia_ms, medido_em, valido_ate")
    .eq("property_id", imovelId)
    .eq("papel", "dono")
    .eq("validada", true)
    .gt("valido_ate", agora.toISOString())
    .order("medido_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? medicaoDaLinha(data as Linha) : null;
}

// Código morto removido (varredura, rodada 22): medidaPublica e medidasPublicas não tinham chamador. A página do imóvel
// e a busca leem a view internet_medida_publica direto em src/lib/data/properties.ts.

/** Avisa e diz se algum canal entregou (V5: o caminho que marca antes de avisar desfaz a marca quando não entregou). */
async function avisarUsuario(admin: Admin, destino: string, ev: NotificationEvent, url: string, corpo?: CorpoResidual, imovelId?: string): Promise<boolean> {
  try {
    const { data } = await admin.from("profiles").select("email, full_name").eq("id", destino).maybeSingle();
    const d = data as { email: string | null; full_name: string | null } | null;
    const r = await notify({ event: ev, email: d?.email ?? undefined, name: d?.full_name ?? undefined, userId: destino, pushUrl: url, imovelId, ...(corpo ? paraNotify(corpo) : {}) });
    return algumCanalEntregou(r);
  } catch {
    /* aviso é complemento */
    return false;
  }
}

export type EstadoMedir =
  | { ok: false; erro: string }
  | { ok: true; papel: "dono" | "morador"; simulado: boolean; restantesHoje: number; ultima: Medicao | null; temCoordenadas: boolean };

/** O que o botão precisa saber antes de medir. */
export async function estadoParaMedir(imovelId: string, origem: Origem): Promise<EstadoMedir> {
  if (!UUID.test(imovelId)) return { ok: false, erro: "Imóvel inválido." };
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, erro: "Indisponível agora." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, erro: "Entre na sua conta para medir." };
  const papel = await papelNoImovel(admin, user.id, imovelId, origem);
  if (!papel) return { ok: false, erro: "Só o proprietário do imóvel (ou o morador, na conferência de entrada) mede a internet." };
  const agora = new Date();
  return {
    ok: true,
    papel,
    simulado: integracoesSimuladas(),
    // Contagem ilegível: 0 restantes na tela (o registro confere de novo e pede para tentar depois).
    restantesHoje: Math.max(0, INTERNET.limitePorDia - ((await medicoesHoje(admin, imovelId, agora)) ?? INTERNET.limitePorDia)),
    ultima: papel === "dono" ? await ultimaMedidaDoDono(admin, imovelId, agora) : null,
    temCoordenadas: !!(await coordenadasParaMedir(admin, supabase, imovelId)),
  };
}

export type ResultadoMedicao =
  | { ok: false; erro: string }
  | { ok: true; validada: boolean; motivo: MotivoInvalida | null; medicao: Rodada & { medidoEm: string; validoAte: string } };

/**
 * Registra uma medição. O navegador manda as rodadas e (se permitido) a posição do aparelho; o servidor confere a
 * sessão, o papel, o limite do dia e a distância ao imóvel, junta pela mediana e grava. A posição do aparelho não é
 * gravada: só a distância em metros.
 */
export async function registrarMedicao(entrada: {
  imovelId: unknown;
  origem: unknown;
  rodadas: unknown;
  local: unknown;
  confirmouWifi: unknown;
  /** Adendo 59.1: onde foi medido (quarto principal, ponto de trabalho, sala, outro). Declarado; o morador confere. */
  ponto?: unknown;
}): Promise<ResultadoMedicao> {
  const imovelId = String(entrada.imovelId ?? "");
  const origem = entrada.origem as Origem;
  if (!UUID.test(imovelId) || !["cadastro", "edicao", "conferencia_entrada"].includes(origem)) return { ok: false, erro: "Pedido inválido." };
  const rodadas = Array.isArray(entrada.rodadas) ? entrada.rodadas.slice(0, INTERNET.rodadas).filter(rodadaValida) : [];
  const junta = juntarRodadas(rodadas);
  if (!junta) return { ok: false, erro: "A medição não terminou. Tente de novo." };

  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, erro: "Indisponível agora." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, erro: "Entre na sua conta para medir." };
  const papel = await papelNoImovel(admin, user.id, imovelId, origem);
  if (!papel) return { ok: false, erro: "Só o proprietário do imóvel (ou o morador, na conferência de entrada) mede a internet." };
  const agora = new Date();
  const feitasHoje = await medicoesHoje(admin, imovelId, agora);
  if (feitasHoje === null) return { ok: false, erro: "Não foi possível conferir o limite de medições agora. Tente de novo." };
  if (!dentroDoLimite(feitasHoje)) return { ok: false, erro: `Limite de ${INTERNET.limitePorDia} medições por dia neste imóvel. Tente amanhã.` };

  const l = entrada.local as { lat?: unknown; lng?: unknown } | null;
  const aparelho = l && typeof l.lat === "number" && typeof l.lng === "number" ? { lat: l.lat, lng: l.lng } : null;
  // O mesmo raio e a mesma confirmação do Wi-Fi antes e depois de publicar; o rascunho só ganha o ponto no mapa.
  const local = validarLocal(aparelho, await coordenadasParaMedir(admin, supabase, imovelId), entrada.confirmouWifi === true);
  const ate = validoAte(agora);
  const { error } = await admin.from("internet_medicoes").insert({
    property_id: imovelId,
    user_id: user.id,
    papel,
    download_mbps: junta.downloadMbps,
    upload_mbps: junta.uploadMbps,
    latencia_ms: junta.latenciaMs,
    distancia_m: local.distanciaM,
    validada: local.validada,
    motivo_invalida: local.motivo,
    origem,
    medido_em: agora.toISOString(),
    valido_ate: ate.toISOString(),
    ...(ehPontoMedicao(entrada.ponto) ? { ponto: entrada.ponto } : {}),
  });
  if (error) return { ok: false, erro: "Não deu para salvar a medição agora." };
  // A página do imóvel é ISR (revalidate 60 s): a medição validada do dono aparece já, sem esperar o ciclo.
  if (papel === "dono" && local.validada) revalidatePath(`/imoveis/${imovelId}`);
  // A medida por ponto do dono entra no nível (internet de Conforto/Premium).
  if (papel === "dono" && ehPontoMedicao(entrada.ponto)) await recalcularNivel(admin, imovelId, agora);

  // Morador abaixo de 50% da medição do dono: sinal no painel de qualidade e aviso ao dono (sem acusar ninguém).
  if (papel === "morador" && local.validada) {
    const dono = await ultimaMedidaDoDono(admin, imovelId, agora);
    if (sinalMorador(dono, junta)) {
      const { data: p } = await admin.from("properties").select("owner_id, title, address, city").eq("id", imovelId).maybeSingle();
      const pp = p as { owner_id: string; title: string | null; address: string | null; city: string | null } | null;
      // E267: o imóvel e os números das duas medições (o que o morador mediu e a última do dono).
      if (pp?.owner_id)
        await avisarUsuario(
          admin,
          pp.owner_id,
          "internet_abaixo_medida",
          `/dashboard/imoveis/${imovelId}/editar#internet`,
          corpoInternetAbaixo({
            imovel: { id: imovelId, titulo: pp.title, bairro: pp.address, cidade: pp.city },
            morador: { download: junta.downloadMbps, upload: junta.uploadMbps },
            dono: dono ? { download: dono.downloadMbps, upload: dono.uploadMbps } : null,
          }),
          imovelId
        );
    }
  }
  return { ok: true, validada: local.validada, motivo: local.motivo, medicao: { ...junta, medidoEm: agora.toISOString(), validoAte: ate.toISOString() } };
}

/** Sinal do painel de qualidade: a última medição validada do morador ficou abaixo de 50% da do dono vigente. */
export async function sinalInternetMorador(admin: Admin, imovelId: string, agora: Date): Promise<boolean> {
  const dono = await ultimaMedidaDoDono(admin, imovelId, agora);
  if (!dono) return false;
  const { data } = await admin
    .from("internet_medicoes")
    .select("download_mbps, upload_mbps, latencia_ms, medido_em, valido_ate")
    .eq("property_id", imovelId)
    .eq("papel", "morador")
    .eq("validada", true)
    .gt("medido_em", dono.medidoEm)
    .order("medido_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? sinalMorador(dono, medicaoDaLinha(data as Linha)) : false;
}

/** Cron diário: "Meça de novo a internet de [imóvel]" aos ~5,5 meses, uma vez por medição. */
export async function avisosDeRemedicao(admin: Admin, agora: Date, simular = false): Promise<{ avisosInternet: number }> {
  const desde = new Date(agora.getTime() - INTERNET.avisoAposDias * DIA).toISOString();
  const { data } = await admin
    .from("internet_medicoes")
    .select("id, property_id, medido_em, valido_ate, properties!inner(owner_id, title, address, city)")
    .eq("papel", "dono")
    .eq("validada", true)
    .is("avisado_remedir_em", null)
    .lte("medido_em", desde)
    .gt("valido_ate", agora.toISOString())
    .limit(500);
  let avisos = 0;
  const vistos = new Set<string>();
  // V5: as medições do imóvel cuja marca esta corrida desfez (aviso não entregue). Se outra medição do mesmo imóvel
  // entregar, voltam a ficar marcadas: um aviso por imóvel, também no cron do dia seguinte.
  const desfeitas = new Map<string, string[]>();
  for (const l of (data ?? []) as unknown as { id: string; property_id: string; medido_em: string; valido_ate: string; properties: { owner_id: string; title?: string | null; address?: string | null; city?: string | null } }[]) {
    if (!horaDeAvisarRemedicao({ medidoEm: l.medido_em, validoAte: l.valido_ate }, agora)) continue;
    if (simular) {
      if (!vistos.has(l.property_id)) avisos += 1;
      vistos.add(l.property_id);
      continue;
    }
    // Marca primeiro (uma vez por medição), depois avisa uma vez por imóvel.
    const marca = agora.toISOString();
    const { data: marcada } = await admin.from("internet_medicoes").update({ avisado_remedir_em: marca }).eq("id", l.id).is("avisado_remedir_em", null).select("id");
    if (!(marcada ?? []).length || vistos.has(l.property_id)) continue;
    // E267: o imóvel e o dia em que a medição vence.
    const entregue = await avisarUsuario(
      admin,
      l.properties.owner_id,
      "internet_remedir",
      `/dashboard/imoveis/${l.property_id}/editar#internet`,
      corpoInternetRemedir({ imovel: { id: l.property_id, titulo: l.properties.title, bairro: l.properties.address, cidade: l.properties.city }, validoAte: l.valido_ate }),
      l.property_id
    );
    if (!entregue) {
      // V5: o aviso não saiu — desfaz só a marca que esta corrida pôs, para o cron de amanhã tentar de novo.
      await admin.from("internet_medicoes").update({ avisado_remedir_em: null }).eq("id", l.id).eq("avisado_remedir_em", marca);
      desfeitas.set(l.property_id, [...(desfeitas.get(l.property_id) ?? []), l.id]);
      continue;
    }
    const antes = desfeitas.get(l.property_id) ?? [];
    if (antes.length) await admin.from("internet_medicoes").update({ avisado_remedir_em: marca }).in("id", antes).is("avisado_remedir_em", null);
    vistos.add(l.property_id);
    avisos += 1;
  }
  return { avisosInternet: avisos };
}
