"use server";

import { createClient } from "@/lib/supabase/server";
import { erroBancoPT } from "@/lib/erros-banco";
import { createAdminClient } from "@/lib/supabase/admin";
import { lerOcupacao } from "@/lib/data/ocupacao";
import { segredoCalendario, urlExportacaoCalendario } from "@/lib/calendario/ical";
import { SITE_URL } from "@/lib/site";
import { versaoDoLinkCalendario } from "@/lib/calendario/exportacao-servidor";
import { consumirLimite, HORA } from "@/lib/limites";

export interface BlocoDatas {
  id: string;
  inicio: string; // ISO
  fim: string; // ISO
  /** Prompt 53: "importado" veio do calendário de outro site (só a sincronia mexe); "manual" o dono bloqueou. */
  origem?: "manual" | "importado";
}

type ActionResult = { ok: boolean; demo?: boolean; error?: string; id?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Datas bloqueadas de um imóvel (leitura pública). [] em demo/sem backend.
 * Achado 47: a falha de leitura LANÇA — antes virava "nenhum bloqueio" e o calendário do dono aparecia todo livre.
 */
export async function getBlocks(propertyId: string): Promise<BlocoDatas[]> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(propertyId)) return [];
  const { data, error } = await supabase
    .from("property_blocks")
    .select("id, inicio, fim, origem")
    .eq("property_id", propertyId)
    .order("inicio", { ascending: true });
  if (error) throw new Error("Não foi possível ler as datas bloqueadas.");
  return ((data ?? []) as { id: string; inicio: string; fim: string; origem?: string | null }[]).map((b) => ({
    id: String(b.id),
    inicio: String(b.inicio),
    fim: String(b.fim),
    origem: b.origem === "importado" ? "importado" : "manual",
  }));
}

/**
 * Datas indisponíveis no calendário público: os bloqueios do dono + os períodos com contrato ativo (0176). Só datas —
 * nunca quem mora. [] em demo/sem backend. E1298: a MESMA leitura da busca (lerOcupacao).
 */
export async function getDatasIndisponiveis(
  propertyId: string,
): Promise<{ inicio: string; fim: string; tipo: "ocupado" | "bloqueado" }[]> {
  if (!UUID_RE.test(propertyId)) return [];
  // E666: "ocupado" = contrato ou reserva de outra agenda (importada); "bloqueado" = fechado pelo próprio proprietário.
  // Achados 47/48: falhou uma das leituras → LANÇA (o calendário público avisa), nunca "tudo livre".
  const ocupacao = await lerOcupacao([propertyId], { blocos: await createClient(), contratos: createAdminClient() });
  return ocupacao.get(propertyId) ?? [];
}

/** Proprietário BLOQUEIA um intervalo. RLS garante que só o dono insere. */
export async function addBlock(
  propertyId: string,
  inicio: string,
  fim: string
): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para bloquear datas." };
  if (!UUID_RE.test(propertyId)) return { ok: true, demo: true };
  if (!inicio || !fim || fim < inicio)
    return { ok: false, error: "Intervalo de datas inválido." };

  // E137: idempotente — o mesmo período já bloqueado (toque duplo, dois envios) devolve o bloqueio que existe.
  const { data: igual, error: erroIgual } = await supabase
    .from("property_blocks")
    .select("id")
    .eq("property_id", propertyId)
    .eq("inicio", inicio)
    .eq("fim", fim)
    .limit(1)
    .maybeSingle();
  // Leitura falha não vira "período novo": sem índice único, o mesmo bloqueio entraria duas vezes.
  if (erroIgual) return { ok: false, error: "Não foi possível bloquear as datas agora. Tente de novo." };
  if (igual?.id) return { ok: true, id: String(igual.id) };

  const { data, error } = await supabase
    .from("property_blocks")
    .insert({ property_id: propertyId, inicio, fim })
    .select("id")
    .single();
  if (error) return { ok: false, error: erroBancoPT(error) };
  return { ok: true, id: data?.id };
}

/** Remove um bloqueio (RLS: só o dono). */
export async function removeBlock(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  if (!UUID_RE.test(id)) return { ok: true, demo: true };
  const { error } = await supabase.from("property_blocks").delete().eq("id", id);
  if (error) return { ok: false, error: erroBancoPT(error) };
  return { ok: true };
}

/**
 * E44: link de EXPORTAÇÃO do calendário (.ics) para o dono colar no Airbnb/Booking. Só o dono do imóvel recebe o link
 * (ele é secreto: quem tem o link vê as datas ocupadas). Demo/anúncio de exemplo: sem link.
 */
export async function linkExportacaoCalendario(propertyId: string): Promise<{ ok: boolean; demo?: boolean; url?: string; error?: string }> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(propertyId)) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para ver o link do calendário." };
  const { data: imovel } = await supabase.from("properties").select("id").eq("id", propertyId).eq("owner_id", user.id).maybeSingle();
  if (!imovel) return { ok: false, error: "Só o dono do imóvel vê o link do calendário." };
  // E2411: o link leva a versão atual (o dono pode ter gerado outro). A versão só se lê com o serviço.
  const admin = createAdminClient();
  const versao = admin ? await versaoDoLinkCalendario(admin, propertyId) : null;
  if (versao === null) return { ok: false, error: "O link do calendário não está disponível agora." };
  const url = urlExportacaoCalendario(SITE_URL, propertyId, segredoCalendario(), versao);
  return url ? { ok: true, url } : { ok: false, error: "O link do calendário não está disponível agora." };
}

/**
 * E2411 — "Gerar outro link": o link de exportação é um segredo; se vazou (ou o dono quer cortar um site), gera-se outro
 * e o antigo deixa de responder. Só o dono, com a sessão conferida ANTES do serviço; até 10 por hora por conta.
 */
export async function gerarOutroLinkCalendario(propertyId: string): Promise<{ ok: boolean; url?: string; error?: string }> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(propertyId)) return { ok: false, error: "Imóvel inválido." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para gerar outro link do calendário." };
  const { data: imovel } = await supabase.from("properties").select("id").eq("id", propertyId).eq("owner_id", user.id).maybeSingle();
  if (!imovel) return { ok: false, error: "Só o dono do imóvel gera outro link do calendário." };
  if (!(await consumirLimite(`ical-novo:${user.id}`, 10, HORA))) return { ok: false, error: "Muitos links gerados agora. Tente de novo mais tarde." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Não foi possível gerar outro link agora." };
  const { data, error } = await admin.rpc("calendario_novo_link", { p_property_id: propertyId });
  const versao = Number(data);
  if (error || !Number.isInteger(versao) || versao < 1) return { ok: false, error: "Não foi possível gerar outro link agora." };
  const url = urlExportacaoCalendario(SITE_URL, propertyId, segredoCalendario(), versao);
  return url ? { ok: true, url } : { ok: false, error: "Não foi possível gerar outro link agora." };
}
