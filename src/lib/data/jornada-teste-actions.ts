"use server";

import { plural } from "../plural.ts";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { exigirAdminAal2 } from "@/lib/data/admin-guard";
import { recusaQaNoEncerramento } from "@/lib/qa/conta-qa";
import { cancelarContratoPelaEquipe, encerrarContrato } from "@/lib/estadia/encerramento-servidor";
import { ehAnuncioDeTeste } from "@/lib/data/anuncio-teste";
import { planoDoProprietario } from "@/lib/data/plano-efetivo";
import { COMISSAO_POR_PLANO } from "@/config/planos";
import { logModeracao } from "@/lib/data/moderacao-log";
import { ACOES_DADOS_TESTE, ACOES_JORNADA, ALVOS_JORNADA } from "@/lib/jornada-teste";

/*
  Prompt 28 — /admin › Dados de teste › "Nova jornada de teste". SÓ contas is_teste e anúncio [TESTE QA]:
  cria uma candidatura NOVA do inquilino de teste para o anúncio de teste, já aceita e com documentos fictícios, pronta
  para o Fechamento. Não apaga a candidatura nem o contrato antigos (ficam como histórico). Idempotente: se já houver
  uma jornada aberta (aceita, sem contrato ou com contrato ainda não assinado pelas duas partes), devolve o link dela.
  Sem sobreposição (0176): antes de criar a nova, os contratos ATIVOS de teste do mesmo anúncio (jornadas anteriores,
  já assinadas) ficam encerrados — a nova jornada pode usar qualquer data de entrada. Nunca toca conta real.
*/

/** Os dados que a tela mostra depois do clique (adendo ao prompt 28): nunca termina sem texto. */
export interface DetalheJornada {
  leadId: string;
  /** Número curto da candidatura (os 8 primeiros caracteres do id), para conferir nas telas. */
  numero: string;
  anuncio: string;
  inquilino: string;
  /** Quando a candidatura foi aceita (ISO). */
  aceitaEm: string | null;
  /** Contratos de teste anteriores do anúncio encerrados para a nova jornada (sem sobreposição — 0176). */
  contratosEncerrados?: number;
  /** E1289: os contratos de teste anteriores ainda não assinados pelas duas partes, cancelados (sem aviso). */
  contratosCancelados?: number;
  /** E1289: os não assinados com dinheiro registado, que ficam ativos (retidos). */
  contratosRetidos?: number;
  links: { fechamento: string; candidaturas: string; leads: string };
}

export type ResultadoJornada =
  | ({ ok: true; reaproveitada: false; link: string } & DetalheJornada)
  | ({ ok: true; reaproveitada: true; link: string; motivo: string } & DetalheJornada)
  | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


function detalhe(leadId: string, anuncio: string, inquilino: string, aceitaEm: string | null): DetalheJornada {
  return {
    leadId,
    numero: leadId.slice(0, 8),
    anuncio,
    inquilino,
    aceitaEm,
    links: { fechamento: `/dashboard/fechamento?c=${leadId}`, candidaturas: "/dashboard/candidaturas", leads: "/dashboard/leads" },
  };
}

export async function novaJornadaDeTeste(input: { tenantId: string; propertyId: string }): Promise<ResultadoJornada> {
  if (!UUID.test(String(input.tenantId)) || !UUID.test(String(input.propertyId))) return { ok: false, error: "Escolha a conta e o anúncio de teste." };
  const sessao = await createClient();
  const admin = createAdminClient();
  if (!sessao || !admin) return { ok: false, error: "Serviço indisponível." };
  const {
    data: { user },
  } = await sessao.auth.getUser();
  if (!user || !(await exigirAdminAal2(sessao, user.id))) return { ok: false, error: "Só admin." };
  // E1275: a conta QA nunca encerra nada, em porta nenhuma — e esta ação encerra a jornada anterior. Recusa sempre,
  // pelas três marcas de QA (qa_admin, qa_leitor, porta de QA — ORDEM-DUET 1634).
  const recusaQa = await recusaQaNoEncerramento(user.id);
  if (recusaQa) return { ok: false, error: recusaQa };
  const r = await jornada(admin, input, user.id);
  // Log na página (moderacao_log): criada / reaproveitada / erro, com a mensagem.
  if (r.ok) {
    await logModeracao(
      admin,
      user.id,
      r.reaproveitada ? ACOES_JORNADA.reaproveitada : ACOES_JORNADA.criada,
      ALVOS_JORNADA.candidatura,
      r.leadId,
      `${r.anuncio} · ${r.inquilino}${r.reaproveitada ? ` · ${r.motivo}` : ""}${linhaDosAnteriores(r)}`.slice(0, 500),
    );
  } else {
    await logModeracao(admin, user.id, ACOES_JORNADA.erro, ALVOS_JORNADA.anuncio, input.propertyId, r.error.slice(0, 500));
  }
  revalidatePath("/admin/dados-de-teste");
  return r;
}

/**
 * "Encerrar jornadas de teste" (Prompt 29, item 2): encerra os contratos ATIVOS de teste — anúncio [TESTE…] de dono
 * is_teste com inquilino is_teste — de todos os anúncios de teste. Nunca toca conta real. Grava no log de admin.
 */
export async function encerrarJornadasDeTeste(): Promise<{ ok: true; encerrados: number; cancelados: number; retidos: number; anuncios: number } | { ok: false; error: string }> {
  const sessao = await createClient();
  const admin = createAdminClient();
  if (!sessao || !admin) return { ok: false, error: "Serviço indisponível." };
  const {
    data: { user },
  } = await sessao.auth.getUser();
  if (!user || !(await exigirAdminAal2(sessao, user.id))) return { ok: false, error: "Só admin." };
  // E1275: a conta QA nunca encerra nada, em porta nenhuma — e esta ação encerra a jornada anterior. Recusa sempre,
  // pelas três marcas de QA (qa_admin, qa_leitor, porta de QA — ORDEM-DUET 1634).
  const recusaQa = await recusaQaNoEncerramento(user.id);
  if (recusaQa) return { ok: false, error: recusaQa };
  const { data: donos } = await admin.from("profiles").select("id").eq("is_teste", true);
  const idsDonos = ((donos ?? []) as { id: string }[]).map((d) => d.id);
  const { data: props } = idsDonos.length ? await admin.from("properties").select("id, title").in("owner_id", idsDonos) : { data: [] };
  const anuncios = ((props ?? []) as { id: string; title: string | null }[]).filter((p) => ehAnuncioDeTeste(p.title));
  let encerrados = 0;
  let cancelados = 0;
  let retidos = 0;
  for (const a of anuncios) {
    const n = await encerrarJornadasAnteriores(admin, a.id, user.id);
    if (n === null) return { ok: false, error: `Não foi possível encerrar as jornadas de "${a.title ?? "anúncio"}".` };
    encerrados += n.encerrados;
    cancelados += n.cancelados;
    retidos += n.retidos;
  }
  await logModeracao(
    admin,
    user.id,
    ACOES_DADOS_TESTE.jornadasEncerradas,
    "profile",
    user.id,
    `${encerrados} ${plural(encerrados, "contrato de teste encerrado", "contratos de teste encerrados")}, ${cancelados} ${plural(cancelados, "cancelado", "cancelados")} e ${retidos} ${plural(retidos, "retido", "retidos")} em ${anuncios.length} ${plural(anuncios.length, "anúncio", "anúncios")} [TESTE]`,
  );
  revalidatePath("/admin/dados-de-teste");
  return { ok: true, encerrados, cancelados, retidos, anuncios: anuncios.length };
}

async function jornada(admin: NonNullable<ReturnType<typeof createAdminClient>>, input: { tenantId: string; propertyId: string }, adminId: string): Promise<ResultadoJornada> {
  const { data: imovel } = await admin.from("properties").select("id, title, owner_id").eq("id", input.propertyId).maybeSingle();
  if (!imovel || !ehAnuncioDeTeste(imovel.title as string)) return { ok: false, error: "Use um anúncio [TESTE QA]." };
  const { data: perfis } = await admin.from("profiles").select("id, is_teste, email, full_name").in("id", [input.tenantId, imovel.owner_id as string]);
  const lista = (perfis ?? []) as { id: string; is_teste: boolean | null; email: string | null; full_name: string | null }[];
  const teste = new Map(lista.map((p) => [p.id, p.is_teste === true]));
  if (!teste.get(input.tenantId) || !teste.get(imovel.owner_id as string)) return { ok: false, error: "Só contas de teste (is_teste) — inquilino e proprietário." };
  if (input.tenantId === imovel.owner_id) return { ok: false, error: "O inquilino não pode ser o dono do anúncio." };
  const inq = lista.find((p) => p.id === input.tenantId);
  const inquilino = inq?.email ?? inq?.full_name ?? input.tenantId;
  const anuncio = (imovel.title as string) ?? "Anúncio";

  // Idempotente: jornada aberta (aceita e sem contrato assinado pelas duas partes) → devolve a mesma.
  const { data: aceitas } = await admin
    .from("leads")
    .select("id, accepted_at")
    .eq("tenant_id", input.tenantId)
    .eq("property_id", input.propertyId)
    .eq("status", "accepted")
    .order("accepted_at", { ascending: false });
  for (const l of (aceitas ?? []) as { id: string; accepted_at: string | null }[]) {
    // E1086: a candidatura pode ter mais de um contrato (um por proposta); vale o mais recente.
    const { data: c } = await admin.from("contratos").select("assinado_proprietario_em, assinado_inquilino_em").eq("lead_id", l.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!c || !c.assinado_proprietario_em || !c.assinado_inquilino_em) {
      const motivo = !c
        ? "ela está aceita e ainda não tem contrato"
        : "o contrato dela ainda não foi assinado pelas duas partes";
      return { ok: true, reaproveitada: true, motivo, link: `/dashboard/fechamento?c=${l.id}`, ...detalhe(l.id, anuncio, inquilino, l.accepted_at) };
    }
  }

  // Encerra a jornada de teste anterior (contratos ativos do anúncio de teste com inquilino is_teste).
  const anteriores = await encerrarJornadasAnteriores(admin, input.propertyId, adminId);
  if (anteriores === null) return { ok: false, error: "Não foi possível encerrar a jornada de teste anterior." };

  const plano = await planoDoProprietario(admin, imovel.owner_id as string);
  const agora = new Date().toISOString();
  const { data: lead, error } = await admin
    .from("leads")
    .insert({
      owner_id: imovel.owner_id,
      tenant_id: input.tenantId,
      property_id: input.propertyId,
      status: "accepted",
      accepted_at: agora,
      decided_by: imovel.owner_id,
      accepted_plan: plano,
      accepted_commission_rate: COMISSAO_POR_PLANO[plano] ?? COMISSAO_POR_PLANO.free,
    })
    .select("id")
    .single();
  if (error || !lead) return { ok: false, error: `Não foi possível criar a candidatura: ${error?.message ?? "erro"}` };
  // Documentos FICTÍCIOS do inquilino (a trava do fechamento só confere que foram enviados; nenhum arquivo real).
  // Caminho no formato que o banco exige: <inquilino>/<candidatura>/<uuid>.pdf.
  for (const tipo of ["identidade", "vinculo"]) {
    const { error: eDoc } = await admin.from("documentos_inquilino").insert({
      lead_id: lead.id,
      tenant_id: input.tenantId,
      tipo,
      caminho: `${input.tenantId}/${lead.id}/${randomUUID()}.pdf`,
      hash_sha256: "0".repeat(64),
    });
    if (eDoc) return { ok: false, error: `Candidatura criada, mas os documentos fictícios falharam: ${eDoc.message}` };
  }
  return { ok: true, reaproveitada: false, link: `/dashboard/fechamento?c=${lead.id}`, ...detalhe(lead.id as string, anuncio, inquilino, agora), contratosEncerrados: anteriores.encerrados, contratosCancelados: anteriores.cancelados, contratosRetidos: anteriores.retidos };
}

/** A linha do registo da nova jornada sobre os contratos de teste anteriores (E1289: encerrados, cancelados e retidos). */
function linhaDosAnteriores(r: { contratosEncerrados?: number; contratosCancelados?: number; contratosRetidos?: number }): string {
  const e = r.contratosEncerrados ?? 0;
  const c = r.contratosCancelados ?? 0;
  const t = r.contratosRetidos ?? 0;
  if (!e && !c && !t) return "";
  return ` · ${e} ${plural(e, "contrato de teste anterior encerrado", "contratos de teste anteriores encerrados")}, ${c} ${plural(c, "cancelado", "cancelados")} e ${t} ${plural(t, "retido", "retidos")}`;
}

/**
 * Contratos ativos do anúncio de teste cujo inquilino é conta de teste → encerrados pela função ÚNICA de encerramento
 * (E1275: o mesmo estado, hora, evento, ENC e cancelamentos da porta normal). E1289: o que ainda não foi assinado pelas
 * duas partes é cancelado pela equipe, sem aviso; com dinheiro registado fica ativo (retido). Devolve as três contagens
 * (null = erro de leitura).
 */
async function encerrarJornadasAnteriores(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  propertyId: string,
  adminId: string,
): Promise<{ encerrados: number; cancelados: number; retidos: number } | null> {
  const { data: ativos, error } = await admin.from("contratos").select("id, tenant_id").eq("property_id", propertyId).eq("status", "ativo");
  if (error) return null;
  const lista = (ativos ?? []) as { id: string; tenant_id: string }[];
  const n = { encerrados: 0, cancelados: 0, retidos: 0 };
  if (!lista.length) return n;
  const { data: perfis, error: erroPerfis } = await admin.from("profiles").select("id, is_teste").in("id", [...new Set(lista.map((c) => c.tenant_id))]);
  if (erroPerfis) return null;
  const teste = new Set(((perfis ?? []) as { id: string; is_teste: boolean | null }[]).filter((p) => p.is_teste === true).map((p) => p.id));
  for (const c of lista.filter((x) => teste.has(x.tenant_id))) {
    const r = await encerrarContrato(admin, { contratoId: c.id, adminId });
    if (r === "encerrado") n.encerrados++;
    else if (r === "nao_assinado") {
      const k = await cancelarContratoPelaEquipe(admin, { contratoId: c.id, adminId, avisar: false });
      if (k === "cancelado") n.cancelados++;
      else if (k === "com_dinheiro") n.retidos++;
    }
  }
  return n;
}
