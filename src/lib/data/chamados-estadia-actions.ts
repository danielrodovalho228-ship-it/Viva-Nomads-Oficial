"use server";
/*
  E1470 F1 — os chamados da estadia: abrir (só quem mora, só com a estadia a decorrer) e ler (as duas partes do
  contrato). O chamado é a ordem de manutenção que já existe (service_orders) e o número é o do chamado da Central
  (chamados.numero_publico) — a abertura passa por abrirChamado, a mesma porta da Central (triagem, aviso de emergência,
  limite de 8 por hora e o aviso ao proprietário de hoje). As regras ficam no módulo puro lib/chamados-estadia/regras.
*/
import { revalidatePath } from "next/cache";
import { contextoDaEstadia, periodoDoContrato } from "@/lib/data/estadia";
import { topoDaEstadia } from "@/lib/estadia/estadia";
import { abrirChamado } from "@/lib/data/atendimento-actions";
import { linhaParaOrdem, type LinhaOrdem } from "@/lib/manutencao-solicitacoes";
import type { ServiceOrder } from "@/lib/service-orders";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { equipeEntraNoChamado } from "@/lib/chamados-estadia/equipe-servidor";
import { podePedirAjuda, prazoPassado, type Lado } from "@/lib/chamados-estadia/prazos";
import { TEXTO_EQUIPE_ESCREVEU, autorDaMensagem, equipeNoChamado } from "@/lib/chamados-estadia/resolucao";
import { ehAdmin } from "@/lib/data/admin-guard";
import { recusaObservador } from "@/lib/qa/observador";
import { guardContactInfo } from "@/lib/messages/contact-guard";
import { validarMensagem } from "@/lib/manutencao-solicitacoes";
import { notify } from "@/lib/notifications";
import {
  HREF_CHAMADOS,
  MSG_CONTATO_NO_CHAMADO,
  ordenarFilaDoProprietario,
  portaDosChamados,
  validarChamado,
  type FaseDaEstadia,
} from "@/lib/chamados-estadia/regras";

const COLUNAS_CHAMADO =
  "id, category, priority, description, status, opened_at, first_response_at, resolved_at, property_id, provisoria_em, solucao_marcada_em, solucao_confirmada_em, reaberta_em, prioridade_original, reclassificacao_pedida_em, properties(title, city)";

export interface ChamadosDaEstadia {
  papel: "inquilino" | "proprietario";
  fase: FaseDaEstadia;
  porta: ReturnType<typeof portaDosChamados>;
  imovel: string;
  ordens: ServiceOrder[];
}

/** Os chamados de UM contrato, para as duas partes; quem não é parte não descobre que o contrato existe. */
export async function chamadosDaEstadia(contratoId: string): Promise<{ ok: true; dados: ChamadosDaEstadia } | { ok: false; error: string }> {
  const ctx = await contextoDaEstadia(contratoId);
  if ("erro" in ctx) return { ok: false, error: ctx.erro };
  const { admin, papel, c } = ctx;
  const fase = topoDaEstadia(periodoDoContrato(c), c).fase;
  const { data, error } = await admin.from("service_orders").select(COLUNAS_CHAMADO).eq("contrato_id", c.id).order("opened_at", { ascending: false }).limit(100);
  if (error) return { ok: false, error: "Não foi possível ler os chamados agora. Tente de novo." };
  const linhas = (data ?? []) as unknown as LinhaOrdem[];
  const ids = linhas.map((l) => l.id);
  const [{ data: nums }, { data: fotos }, { data: ajudas }] = ids.length
    ? await Promise.all([
        admin.from("chamados").select("service_order_id, numero_publico").in("service_order_id", ids),
        admin.from("service_order_fotos").select("id, service_order_id").in("service_order_id", ids).order("criada_em"),
        // E1470 F2: quem já pediu ajuda à Viva em cada chamado (um pedido por lado).
        admin.from("service_order_eventos").select("service_order_id, papel").in("service_order_id", ids).eq("tipo", "ajuda_pedida"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const numero = new Map(((nums ?? []) as { service_order_id: string; numero_publico: string | null }[]).map((n) => [n.service_order_id, n.numero_publico ?? undefined]));
  const fotosDa = new Map<string, string[]>();
  for (const f of (fotos ?? []) as { id: string; service_order_id: string }[]) fotosDa.set(f.service_order_id, [...(fotosDa.get(f.service_order_id) ?? []), f.id]);
  const ajudaDe = new Map<string, Lado[]>();
  for (const a of (ajudas ?? []) as { service_order_id: string; papel: string }[]) {
    if (a.papel === "inquilino" || a.papel === "proprietario") ajudaDe.set(a.service_order_id, [...(ajudaDe.get(a.service_order_id) ?? []), a.papel]);
  }
  const ordens = linhas.map((l) => ({ ...linhaParaOrdem(l), numero: numero.get(l.id), fotoIds: fotosDa.get(l.id) ?? [], ajudaPedidaPor: ajudaDe.get(l.id) ?? [] }));
  return {
    ok: true,
    dados: {
      papel,
      fase,
      porta: portaDosChamados({ fase, papel }),
      imovel: c.properties?.title?.trim() || "Imóvel",
      // A fila do proprietário: urgentes primeiro, depois o prazo mais curto. Quem mora vê do mais novo ao mais velho.
      ordens: papel === "proprietario" ? ordenarFilaDoProprietario(ordens) : ordens,
    },
  };
}

export interface AbrirChamadoDaEstadiaInput {
  contratoId: string;
  categoria: string;
  urgencia: string;
  descricao: string;
  /** Quantas fotos vêm a seguir (sobem depois, pela rota do servidor, já com o id da ordem). */
  fotos: number;
}

export type ResultadoAbertura =
  | { ok: true; ordemId: string | null; numero: string | null; aviso: string; emergencia: boolean }
  | { ok: false; error: string; campo?: "categoria" | "urgencia" | "descricao" | "fotos" };

export async function abrirChamadoDaEstadia(input: AbrirChamadoDaEstadiaInput): Promise<ResultadoAbertura> {
  const v = validarChamado(input);
  if (!v.ok) return { ok: false, error: v.erro, campo: v.campo };
  const ctx = await contextoDaEstadia(input.contratoId);
  if ("erro" in ctx) return { ok: false, error: ctx.erro };
  const { admin, papel, c, userId } = ctx;
  const porta = portaDosChamados({ fase: topoDaEstadia(periodoDoContrato(c), c).fase, papel });
  if (!porta.podeAbrir) {
    return { ok: false, error: porta.texto ?? (papel === "proprietario" ? "Quem abre o chamado é quem mora." : "Esta estadia já não recebe chamados.") };
  }
  const r = await abrirChamado({
    categoria: "manutencao",
    mensagem: v.valor.descricao,
    canal: "site",
    contratoId: c.id,
    urgencia: v.valor.prioridade,
    categoriaManutencao: v.valor.categoria,
  });
  if (!r.ok) return { ok: false, error: r.error };
  // A ordem criada pela abertura (o mesmo pedido, do lado das partes): pelo número público, só do próprio morador.
  const { data: ch } = await admin.from("chamados").select("service_order_id").eq("numero_publico", r.numero).eq("usuario_id", userId).maybeSingle();
  const ordemId = (ch as { service_order_id: string | null } | null)?.service_order_id ?? null;
  revalidatePath(`/dashboard/estadia/${c.id}/chamados`);
  return { ok: true, ordemId, numero: r.numero, aviso: r.aviso, emergencia: r.emergencia };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MSG_JA_PEDIU = "Você já pediu ajuda neste chamado: a equipe da Viva acompanha.";

/**
 * E1470 F2: com o prazo da primeira resposta passado, cada lado pede ajuda à Viva uma vez. Fica no histórico do chamado
 * e o chamado da Central sobe para a equipe (um nível acima, atendimento humano), que é avisada (E1470 F3: a regra
 * partilhada com o cron em equipeEntraNoChamado).
 */
export async function pedirAjudaDaViva(ordemId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_RE.test(String(ordemId))) return { ok: false, error: "Chamado não encontrado." };
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: "Serviço indisponível." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para continuar." };
  const { data } = await admin
    .from("service_orders")
    .select("id, tenant_id, owner_id, priority, opened_at, first_response_at, status, contrato_id")
    .eq("id", ordemId)
    .maybeSingle();
  const o = data as {
    id: string;
    tenant_id: string;
    owner_id: string;
    priority: "baixa" | "media" | "urgente";
    opened_at: string;
    first_response_at: string | null;
    status: string;
    contrato_id: string | null;
  } | null;
  const papel: Lado | null = o?.tenant_id === user.id ? "inquilino" : o?.owner_id === user.id ? "proprietario" : null;
  // Quem não é parte não descobre que o chamado existe.
  if (!o || !papel) return { ok: false, error: "Chamado não encontrado." };
  const { data: evs } = await admin.from("service_order_eventos").select("papel").eq("service_order_id", o.id).eq("tipo", "ajuda_pedida");
  const jaPediram = ((evs ?? []) as { papel: string }[]).map((e) => e.papel as Lado);
  const ordem = { priority: o.priority, openedAt: o.opened_at, status: o.status, firstResponseAt: o.first_response_at };
  if (!podePedirAjuda({ ordem, agora: new Date(), papel, jaPediram })) {
    return { ok: false, error: jaPediram.includes(papel) ? MSG_JA_PEDIU : "O pedido de ajuda abre quando o prazo da primeira resposta passa sem resposta." };
  }
  const { error } = await admin.from("service_order_eventos").insert({ service_order_id: o.id, ator_id: user.id, papel, tipo: "ajuda_pedida" });
  if (error) return { ok: false, error: error.code === "23505" ? MSG_JA_PEDIU : "Não foi possível pedir ajuda agora. Tente de novo." };
  // E1470 F3: a equipa entra no chamado (a regra partilhada com o cron do prazo passado).
  await equipeEntraNoChamado(admin, {
    serviceOrderId: o.id,
    ator: { tipo: "usuario", id: user.id },
    acao: "ajuda_pedida",
    detalhe: `${papel === "inquilino" ? "Morador" : "Proprietário"} pediu ajuda: chamado da estadia sem resposta no prazo`,
    motivoEquipe: "chamado da estadia sem resposta no prazo: pedido de ajuda",
  });
  if (o.contrato_id) revalidatePath(HREF_CHAMADOS(o.contrato_id));
  return { ok: true };
}

// ── E1470 F3: a Central vê o mesmo chamado e a equipa fala com os dois lados ─────────────────────────────────────────
export interface OrdemNaCentral {
  ordemId: string;
  contratoId: string | null;
  status: string;
  prioridade: "baixa" | "media" | "urgente";
  abertaEm: string;
  descricao: string;
  /** A equipa já pode escrever (pedida, prazo passado ou já escreveu) e o chamado está aberto. */
  equipePode: boolean;
  equipeNoChamado: boolean;
  mensagens: { id: string; autor: "inquilino" | "proprietario" | "equipe"; texto: string; criadoEm: string }[];
}

async function adminDaCentral(): Promise<{ admin: NonNullable<ReturnType<typeof createAdminClient>>; uid: string } | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return null;
  return { admin, uid: user.id };
}

type LinhaDaOrdem = { id: string; tenant_id: string; owner_id: string; contrato_id: string | null; status: string; priority: "baixa" | "media" | "urgente"; opened_at: string; first_response_at: string | null; description: string };

async function lerOrdemDoChamado(admin: NonNullable<ReturnType<typeof createAdminClient>>, chamadoId: string) {
  const { data: ch } = await admin.from("chamados").select("id, service_order_id").eq("id", chamadoId).maybeSingle();
  const soId = (ch as { service_order_id: string | null } | null)?.service_order_id;
  if (!soId) return null;
  const { data: so } = await admin
    .from("service_orders")
    .select("id, tenant_id, owner_id, contrato_id, status, priority, opened_at, first_response_at, description")
    .eq("id", soId)
    .maybeSingle();
  if (!so) return null;
  const o = so as LinhaDaOrdem;
  const [{ data: evs }, { data: msgs }] = await Promise.all([
    admin.from("service_order_eventos").select("papel").eq("service_order_id", o.id).eq("tipo", "ajuda_pedida"),
    admin.from("service_order_messages").select("id, sender_id, body, created_at").eq("service_order_id", o.id).order("created_at").limit(200),
  ]);
  const lados = { uid: null, ownerId: o.owner_id, tenantId: o.tenant_id };
  const mensagens = ((msgs ?? []) as { id: string; sender_id: string; body: string; created_at: string }[]).map((m) => ({
    id: m.id,
    autor: autorDaMensagem(m.sender_id, lados) as "inquilino" | "proprietario" | "equipe",
    texto: m.body,
    criadoEm: m.created_at,
  }));
  const naEquipe = equipeNoChamado({
    ajudaPedidaPor: ((evs ?? []) as { papel: string }[]).map((e) => e.papel as Lado),
    prazoPassado: prazoPassado({ priority: o.priority, openedAt: o.opened_at, status: o.status, firstResponseAt: o.first_response_at }, new Date()),
    equipeEscreveu: mensagens.some((m) => m.autor === "equipe"),
  });
  return { chamadoId: (ch as { id: string }).id, o, mensagens, naEquipe };
}

/** O chamado da estadia ligado a um chamado da Central (só a equipe); sem ordem ligada, null. */
export async function ordemDaEstadiaNaCentral(chamadoId: string): Promise<OrdemNaCentral | null> {
  if (!UUID_RE.test(String(chamadoId))) return null;
  const ctx = await adminDaCentral();
  if (!ctx) return null;
  const l = await lerOrdemDoChamado(ctx.admin, chamadoId);
  if (!l) return null;
  return {
    ordemId: l.o.id,
    contratoId: l.o.contrato_id,
    status: l.o.status,
    prioridade: l.o.priority,
    abertaEm: l.o.opened_at,
    descricao: l.o.description,
    equipePode: l.naEquipe && !["resolvido", "encerrado"].includes(l.o.status),
    equipeNoChamado: l.naEquipe,
    mensagens: l.mensagens,
  };
}

/**
 * A equipa escreve no chamado da estadia (as duas partes leem e são avisadas). Só quando a equipa já está no chamado
 * (pedida ou com o prazo passado) e o chamado ainda está aberto; contatos de fora não passam.
 */
export async function falarNoChamadoComoEquipe(chamadoId: string, texto: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_RE.test(String(chamadoId))) return { ok: false, error: "Chamado não encontrado." };
  const ctx = await adminDaCentral();
  if (!ctx) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.uid);
  if (recusaQa) return { ok: false, error: recusaQa };
  const v = validarMensagem(texto);
  if (!v.ok) return { ok: false, error: v.erro };
  const g = guardContactInfo(v.texto);
  if (g.masked || g.documento) return { ok: false, error: MSG_CONTATO_NO_CHAMADO };
  const l = await lerOrdemDoChamado(ctx.admin, chamadoId);
  if (!l) return { ok: false, error: "Este chamado não tem chamado da estadia ligado." };
  if (["resolvido", "encerrado"].includes(l.o.status)) return { ok: false, error: "O chamado da estadia já está fechado." };
  if (!l.naEquipe) return { ok: false, error: "A equipe entra no chamado quando um dos lados pede ajuda ou quando o prazo passa." };
  const { error } = await ctx.admin.from("service_order_messages").insert({ service_order_id: l.o.id, sender_id: ctx.uid, body: v.texto });
  if (error) return { ok: false, error: "Não foi possível enviar agora. Tente de novo." };
  const agora = new Date().toISOString();
  await ctx.admin.from("chamados").update({ responsavel_admin: ctx.uid, responsavel_tipo: "humano", atualizado_em: agora }).eq("id", l.chamadoId);
  await ctx.admin.from("chamado_eventos").insert({ chamado_id: l.chamadoId, ator_tipo: "admin", ator_id: ctx.uid, acao: "equipe_no_chamado_da_estadia" });
  const link = l.o.contrato_id ? HREF_CHAMADOS(l.o.contrato_id) : "/dashboard/solicitacoes";
  for (const uid of [l.o.tenant_id, l.o.owner_id]) {
    const { data: p } = await ctx.admin.from("profiles").select("email, full_name").eq("id", uid).maybeSingle();
    await notify({
      event: "manutencao_mensagem",
      email: (p?.email as string | null) ?? undefined,
      name: (p?.full_name as string) ?? undefined,
      userId: uid,
      pushUrl: link,
      refId: l.o.id,
      body: (n) => `Olá${n ? " " + n : ""}, ${TEXTO_EQUIPE_ESCREVEU}`,
      ctaLabel: "Ver o chamado",
    }).catch(() => null);
  }
  if (l.o.contrato_id) revalidatePath(HREF_CHAMADOS(l.o.contrato_id));
  revalidatePath(`/admin/atendimento/${l.chamadoId}`);
  return { ok: true };
}
