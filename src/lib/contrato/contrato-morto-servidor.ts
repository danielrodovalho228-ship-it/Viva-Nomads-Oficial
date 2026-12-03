import "server-only";
/*
  E1283 (lotes 58, 60, 61 e 62; ORDENS-DUET 1577, 1582, 1583 e 1585) — a rotina do contrato que ninguém assinou até à
  entrada (servidor, cliente de serviço), de hora em hora (api/cron/assinatura-entrada):
   1. o aviso crítico das 24 h antes da âncora, UMA vez por parte em falta. A marca (contrato_eventos
      "assinatura_aviso_entrada", com o papel) grava-se SÓ com prova de envio — um canal que entregou, ou o sino que
      ganhou o aviso; sem prova, nada se grava e a hora seguinte tenta outra vez;
   2. o cancelamento do contrato morto pela função cancelar_contrato_morto (0377): só ativo, com pelo menos uma assinatura
      vazia, a âncora passada e sem dinheiro — as guardas estão na própria escrita. Cancelado, o aviso "Contrato
      cancelado" vai às DUAS partes (incluindo a que assinou), uma vez: a função só devolve true na primeira vez;
   3. as leituras das duas linhas da Central (calculadas, nada se grava para elas).
  E1289 (acréscimo T, ESPEC-E1289-v4 secção 8; ORDEM-DUET-1674 — a decisão do Daniel): a taxa do contrato cancelado sem
  as duas assinaturas não se cobra. Depois de cancelar, a rotina cancela a cobrança em aberto (pendente ou vencida) pela
  função cancelar_taxa_de_cancelado (0382): uma escrita só, que não se repete; a paga nunca é tocada. A linha 2 da
  Central passa a "taxas a cancelar" (só o que falhou ao cancelar, até a equipe o cancelar).
*/
import { ancoraDaEntrada, horasDeEntrada } from "@/lib/data/janela-conferencia";
import { assinaturaFechadaPelaEntrada } from "@/lib/contrato-assinar";
import { algumCanalEntregou, retratoDoSino, sinoMudou } from "@/lib/caucao/prova-de-envio";
import { notify } from "@/lib/notifications";
import {
  ASSUNTO_CONTRATO_CANCELADO,
  avisoDeAssinaturaDevido,
  partesEmFalta,
  textoAvisoAssinatura,
  textoContratoCancelado,
  type ParteDoContrato,
} from "@/lib/contrato/contrato-morto";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente do banco, real ou o falso das travas
type Admin = { from: (t: string) => any; rpc: (nome: string, args?: Record<string, unknown>) => any };

export type ContratoPorAssinar = {
  id: string;
  tenantId: string;
  donoId: string | null;
  leadId: string | null;
  propostaId: string | null;
  assinadoProprietarioEm: string | null;
  assinadoInquilinoEm: string | null;
  imovel: string;
  ancora: Date | null;
};

type Linha = {
  id: string;
  tenant_id: string;
  lead_id: string | null;
  proposta_id: string | null;
  status: string;
  assinado_proprietario_em: string | null;
  assinado_inquilino_em: string | null;
  properties: { title: string | null; owner_id: string | null } | null;
  contrato_blocos: { inicio: string | null; fim: string | null; status?: string | null }[] | null;
};

const COLUNAS = "id, tenant_id, lead_id, proposta_id, status, assinado_proprietario_em, assinado_inquilino_em, properties(title, owner_id), contrato_blocos(inicio, fim, status)";

/** Os contratos ATIVOS com pelo menos uma assinatura vazia, com a âncora da entrada (E1238). Leitura que falha LANÇA. */
export async function lerContratosPorAssinar(admin: Admin): Promise<ContratoPorAssinar[]> {
  const { data, error } = await admin.from("contratos").select(COLUNAS).eq("status", "ativo").limit(2000);
  if (error) throw new Error(`[E1283] contratos: ${error.message}`);
  const linhas = ((data ?? []) as Linha[]).filter((c) => partesEmFalta(c).length > 0);
  if (!linhas.length) return [];
  const horas = await horasDeEntrada(admin as never, linhas.map((c) => c.id));
  return linhas.map((c) => ({
    id: c.id,
    tenantId: c.tenant_id,
    donoId: c.properties?.owner_id ?? null,
    leadId: c.lead_id,
    propostaId: c.proposta_id,
    assinadoProprietarioEm: c.assinado_proprietario_em,
    assinadoInquilinoEm: c.assinado_inquilino_em,
    imovel: c.properties?.title || "o imóvel",
    ancora: ancoraDaEntrada(c.contrato_blocos ?? [], horas.get(c.id) ?? null),
  }));
}

const quemE = (c: ContratoPorAssinar, papel: ParteDoContrato) => (papel === "proprietario" ? c.donoId : c.tenantId);
const papelDoAviso = (papel: ParteDoContrato) => (papel === "proprietario" ? "dono" : "morador");

async function emailDe(admin: Admin, id: string): Promise<{ email?: string; nome?: string }> {
  const { data } = await admin.from("profiles").select("email, full_name").eq("id", id).maybeSingle();
  const p = data as { email?: string | null; full_name?: string | null } | null;
  return { email: p?.email ?? undefined, nome: p?.full_name ?? undefined };
}

/** 1. O aviso crítico das 24 h antes da âncora, uma vez por parte em falta, marcado só com prova de envio. */
export async function avisarAssinaturaAntesDaEntrada(admin: Admin, agora: Date): Promise<{ devidos: number; avisados: number }> {
  const devidos = (await lerContratosPorAssinar(admin)).filter((c) => avisoDeAssinaturaDevido(c.ancora, agora.getTime()));
  if (!devidos.length) return { devidos: 0, avisados: 0 };
  const { data: marcas, error } = await admin.from("contrato_eventos").select("contrato_id, dados").eq("tipo", "assinatura_aviso_entrada").in("contrato_id", devidos.map((c) => c.id));
  if (error) throw new Error(`[E1283] marcas do aviso: ${error.message}`);
  const ja = new Set(((marcas ?? []) as { contrato_id: string; dados: { papel?: string } | null }[]).map((m) => `${m.contrato_id}:${m.dados?.papel ?? ""}`));
  let avisados = 0;
  for (const c of devidos) {
    for (const papel of partesEmFalta({ assinado_proprietario_em: c.assinadoProprietarioEm, assinado_inquilino_em: c.assinadoInquilinoEm })) {
      const userId = quemE(c, papel);
      if (!userId || ja.has(`${c.id}:${papel}`)) continue;
      const texto = textoAvisoAssinatura(c.imovel, c.ancora!);
      const { email, nome } = await emailDe(admin, userId);
      const antes = await retratoDoSino(admin, { usuarioId: userId, evento: "contrato_assinar_antes_entrada", refId: c.id });
      const r = await notify({
        event: "contrato_assinar_antes_entrada",
        email,
        name: nome,
        userId,
        papelAviso: papelDoAviso(papel),
        refId: c.id,
        pushUrl: `/dashboard/contratos/${c.id}`,
        textoAviso: texto,
        body: (n?: string) => `Olá${n ? " " + n : ""}. ${texto}`,
      });
      const depois = await retratoDoSino(admin, { usuarioId: userId, evento: "contrato_assinar_antes_entrada", refId: c.id });
      if (!algumCanalEntregou(r) && !sinoMudou(antes, depois)) continue;
      const { error: eMarca } = await admin.from("contrato_eventos").insert({ contrato_id: c.id, tipo: "assinatura_aviso_entrada", autor_id: null, dados: { papel } });
      if (eMarca) console.error("[E1283] a marca do aviso não gravou:", c.id, papel, eMarca.message);
      else avisados++;
    }
  }
  return { devidos: devidos.length, avisados };
}

/** 2. O cancelamento do contrato morto (a função da 0377) e o aviso "Contrato cancelado" às duas partes. */
export async function cancelarContratosMortos(admin: Admin, agora: Date): Promise<{ vencidos: number; cancelados: number }> {
  const vencidos = (await lerContratosPorAssinar(admin)).filter((c) => assinaturaFechadaPelaEntrada(c.ancora, agora.getTime()));
  let cancelados = 0;
  for (const c of vencidos) {
    const { data, error } = await admin.rpc("cancelar_contrato_morto", { p_contrato: c.id, p_ancora: c.ancora!.toISOString() });
    if (error) {
      console.error("[E1283] cancelar_contrato_morto falhou:", c.id, error.message);
      continue;
    }
    if (data !== true) continue;
    cancelados++;
    await cancelarTaxaDeCancelado(admin, { contratoId: c.id, autorId: null, origem: "rotina" });
    const texto = textoContratoCancelado(c.imovel);
    for (const papel of ["proprietario", "inquilino"] as const) {
      const userId = quemE(c, papel);
      if (!userId) continue;
      const { email, nome } = await emailDe(admin, userId);
      try {
        await notify({
          event: "contrato_cancelado",
          email,
          name: nome,
          userId,
          papelAviso: papelDoAviso(papel),
          refId: c.id,
          pushUrl: `/dashboard/contratos/${c.id}`,
          subject: ASSUNTO_CONTRATO_CANCELADO,
          textoAviso: texto,
          body: (n?: string) => `Olá${n ? " " + n : ""}. ${texto}`,
        });
      } catch (e) {
        console.error("[E1283] o aviso do cancelamento falhou:", c.id, papel, e instanceof Error ? e.message : e);
      }
    }
  }
  return { vencidos: vencidos.length, cancelados };
}

/** 3a. Linha 1 da Central: não assinado, com a entrada passada e dinheiro (o contrato fica ativo; a equipe trata). */
export async function lerNaoAssinadosComDinheiro(admin: Admin, agora: Date): Promise<{ id: string; imovel: string; ancora: string; motivo: "pagamento" | "acerto" | "taxa"; donoId: string | null }[]> {
  const vencidos = (await lerContratosPorAssinar(admin)).filter((c) => assinaturaFechadaPelaEntrada(c.ancora, agora.getTime()));
  if (!vencidos.length) return [];
  const ids = vencidos.map((c) => c.id);
  const [{ data: pgs, error: e1 }, { data: acs, error: e2 }, { data: txs, error: e3 }] = await Promise.all([
    admin.from("pagamentos_bloco").select("contrato_id").in("contrato_id", ids).is("anulado_em", null),
    admin.from("caucao_acertos").select("contrato_id").in("contrato_id", ids),
    admin.from("cobrancas_fechamento").select("lead_id, proposta_id, status").eq("tipo", "comissao").eq("status", "pago").in("lead_id", vencidos.map((c) => c.leadId).filter((x): x is string => !!x)),
  ]);
  if (e1 || e2 || e3) throw new Error(`[E1283] dinheiro: ${(e1 ?? e2 ?? e3).message}`);
  const comPagamento = new Set(((pgs ?? []) as { contrato_id: string }[]).map((p) => p.contrato_id));
  const comAcerto = new Set(((acs ?? []) as { contrato_id: string }[]).map((a) => a.contrato_id));
  const taxas = (txs ?? []) as { lead_id: string; proposta_id: string | null }[];
  const out: { id: string; imovel: string; ancora: string; motivo: "pagamento" | "acerto" | "taxa"; donoId: string | null }[] = [];
  for (const c of vencidos) {
    const motivo = comPagamento.has(c.id) ? "pagamento" : comAcerto.has(c.id) ? "acerto" : taxas.some((t) => t.lead_id === c.leadId && (t.proposta_id ?? null) === (c.propostaId ?? null)) ? "taxa" : null;
    if (motivo) out.push({ id: c.id, imovel: c.imovel, ancora: c.ancora!.toISOString(), motivo, donoId: c.donoId });
  }
  return out;
}

/** O resultado de cancelar_taxa_de_cancelado (0382), ou "erro" quando a chamada cai. */
export type ResultadoTaxaDeCancelado = "cancelada" | "ja_cancelada" | "paga" | "sem_taxa" | "assinado" | "nao_cancelado" | "nao_encontrado" | "erro";

/**
 * E1289 (acréscimo T): cancela a cobrança em aberto da taxa do contrato cancelado sem as duas assinaturas — a função
 * cancelar_taxa_de_cancelado (0382), a escrita única que não se repete e nunca toca a paga. As três portas: a equipe
 * (cancelarContratoPelaEquipe), a rotina (cancelarContratosMortos) e a Central (a ação da página do contrato). Uma falha
 * não desfaz nada: o contrato fica na linha "taxas a cancelar" até a equipe a cancelar.
 */
export async function cancelarTaxaDeCancelado(admin: Admin, e: { contratoId: string; autorId: string | null; origem: "equipe" | "rotina" | "central" }): Promise<ResultadoTaxaDeCancelado> {
  const { data, error } = await admin.rpc("cancelar_taxa_de_cancelado", { p_contrato: e.contratoId, p_autor: e.autorId, p_origem: e.origem });
  if (error) {
    console.error("[E1289] cancelar_taxa_de_cancelado falhou:", e.contratoId, e.origem, error.message);
    return "erro";
  }
  const r = String(data) as ResultadoTaxaDeCancelado;
  return ["cancelada", "ja_cancelada", "paga", "sem_taxa", "assinado", "nao_cancelado", "nao_encontrado"].includes(r) ? r : "erro";
}

/** As taxas (comissao) de cada contrato cancelado pela rotina ou pela equipe (E1289, D-B) sem as duas assinaturas, com o estado de cada uma. Leitura que falha LANÇA. */
async function taxasDosCancelados(admin: Admin): Promise<{ id: string; imovel: string; status: string; desde: string; donoId: string | null }[]> {
  const { data: evs, error } = await admin.from("contrato_eventos").select("contrato_id, criado_em").eq("tipo", "contrato_cancelado").limit(2000);
  if (error) throw new Error(`[E1283] cancelados: ${error.message}`);
  const eventos = (evs ?? []) as { contrato_id: string; criado_em?: string | null }[];
  if (!eventos.length) return [];
  const { data: cs, error: eC } = await admin.from("contratos").select("id, lead_id, proposta_id, status, assinado_proprietario_em, assinado_inquilino_em, properties(title, owner_id)").in("id", eventos.map((e) => e.contrato_id)).eq("status", "cancelado");
  if (eC) throw new Error(`[E1283] contratos cancelados: ${eC.message}`);
  // E1289 (acréscimo T): a decisão do Daniel é só para o contrato cancelado SEM as duas assinaturas.
  const contratos = ((cs ?? []) as { id: string; lead_id: string | null; proposta_id: string | null; assinado_proprietario_em?: string | null; assinado_inquilino_em?: string | null; properties: { title: string | null; owner_id: string | null } | null }[]).filter((c) => !c.assinado_proprietario_em || !c.assinado_inquilino_em);
  if (!contratos.length) return [];
  const { data: txs, error: eT } = await admin.from("cobrancas_fechamento").select("lead_id, proposta_id, status").eq("tipo", "comissao").in("lead_id", contratos.map((c) => c.lead_id).filter((x): x is string => !!x));
  if (eT) throw new Error(`[E1283] taxas: ${eT.message}`);
  const taxas = (txs ?? []) as { lead_id: string; proposta_id: string | null; status: string }[];
  const desde = new Map(eventos.map((e) => [e.contrato_id, e.criado_em ?? new Date(0).toISOString()]));
  const out: { id: string; imovel: string; status: string; desde: string; donoId: string | null }[] = [];
  for (const c of contratos) {
    const t = taxas.find((x) => x.lead_id === c.lead_id && (x.proposta_id ?? null) === (c.proposta_id ?? null));
    if (t) out.push({ id: c.id, imovel: c.properties?.title || "o imóvel", status: t.status, desde: desde.get(c.id) ?? new Date(0).toISOString(), donoId: c.properties?.owner_id ?? null });
  }
  return out;
}

/** 3b. Linha 2 da Central, "taxas a cancelar" (E1289, acréscimo T): a taxa pendente ou vencida de um contrato cancelado sem as duas assinaturas. Sai quando a cobrança é cancelada. */
export async function lerTaxasACancelar(admin: Admin): Promise<{ id: string; imovel: string; status: string; desde: string; donoId: string | null }[]> {
  return (await taxasDosCancelados(admin)).filter((t) => t.status === "pendente" || t.status === "vencido");
}

/** 3c. Lote 62: a taxa paga DEPOIS do cancelamento passa para a linha 1 (dinheiro recebido num contrato que não seguiu). */
export async function lerCanceladosComTaxaPaga(admin: Admin): Promise<{ id: string; imovel: string; ancora: string; motivo: "taxa"; donoId: string | null }[]> {
  return (await taxasDosCancelados(admin)).filter((t) => t.status === "pago").map((t) => ({ id: t.id, imovel: t.imovel, ancora: t.desde, motivo: "taxa" as const, donoId: t.donoId }));
}

