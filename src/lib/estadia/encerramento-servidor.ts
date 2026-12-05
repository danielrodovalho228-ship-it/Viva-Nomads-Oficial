import "server-only";

/*
  E1275 (ORDENS-DUET 1545 c e 1629) — a função ÚNICA de encerramento de um contrato. As duas portas chamam-na: a
  conclusão do pedido de encerramento pela Central (atualizarPedidoEncerramento) e a jornada de teste do /admin (Nova
  jornada / Encerrar jornadas). Nenhuma porta copia as consequências.
  O que faz, só se o contrato ainda estiver ativo (a troca de estado vale UMA vez; sem ela, nada mais acontece):
    - estado "encerrado_em_acerto" e a hora do encerramento (os prazos da caução contam daí — saidaDoContrato), pela
      função do banco encerrar_contrato (0380, E1260), que conclui o pedido na mesma transação;
    - o evento contrato_encerrado;
    - o ENC no registo único: ligado ao pedido, com o motivo; sem pedido (a jornada de teste), ligado ao contrato, com a
      linha "Encerrado pela equipe (jornada de teste)" — nada de requerente falso;
    - a conferência de saída aberta fecha (encerramento_concluido);
    - a limpeza/lavanderia automática ainda não aceita é cancelada (Prompt 38) e as mensagens programadas que não saíram
      também (Prompt 55-E2).
*/
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrarDocumento } from "@/lib/fiscal/registro";
import { fecharConferencia } from "@/lib/fiscal/conferencia-fechamento";
import { aoEventoDaEstadia } from "@/lib/automacao/servidor";
import { cancelarProgramadas } from "@/lib/respostas/servidor";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { rotuloMotivo, textoCanceladoPelaEquipe } from "@/lib/estadia/encerramento";
import { notify } from "@/lib/notifications";
import { ASSUNTO_CONTRATO_CANCELADO } from "@/lib/contrato/contrato-morto";
import { cancelarTaxaDeCancelado } from "@/lib/contrato/contrato-morto-servidor";

export interface PedidoEncerramento {
  id: string;
  contrato_id: string;
  papel: string;
  motivo: string;
  texto: string | null;
  criado_em: string;
}

/** A linha do ENC quando o encerramento vem da jornada de teste (sem pedido). */
export const LINHA_ENC_JORNADA_TESTE = "Encerrado pela equipe (jornada de teste)";

/**
 * O resultado da função do banco encerrar_contrato (0380, E1260): 'encerrado' (o contrato encerrou agora e, com pedido,
 * o pedido concluiu na mesma transação), 'sem_efeito' (o contrato já não estava ativo; com pedido, o pedido ficou sem
 * efeito), 'ja_resolvido' (o pedido já não estava aberto nem em condução), 'nao_encontrado', 'nao_assinado' (E1289, 0381:
 * falta uma das duas assinaturas — nada mudou; o chamador cancela pela equipe), ou 'erro' (a função falhou: nada mudou).
 */
export type ResultadoEncerramento = "encerrado" | "sem_efeito" | "ja_resolvido" | "nao_encontrado" | "nao_assinado" | "erro";

/**
 * Encerra o contrato pela função do banco (a troca de estado vive lá, numa transação só, com o pedido — E1260). As
 * consequências correm SÓ quando devolve 'encerrado'.
 */
export async function encerrarContrato(
  admin: SupabaseClient,
  e: { contratoId: string; adminId: string; pedido?: PedidoEncerramento | null },
): Promise<ResultadoEncerramento> {
  const { data, error } = await admin.rpc("encerrar_contrato", { p_contrato: e.contratoId, p_pedido: e.pedido?.id ?? null });
  if (error) return "erro";
  const r = String(data) as ResultadoEncerramento;
  if (r !== "encerrado") return ["sem_efeito", "ja_resolvido", "nao_encontrado", "nao_assinado"].includes(r) ? r : "erro";
  await admin
    .from("contrato_eventos")
    .insert({ contrato_id: e.contratoId, autor_id: e.adminId, tipo: "contrato_encerrado", dados: e.pedido ? { pedido: e.pedido.id } : { origem: "jornada_teste" } })
    .then(undefined, () => {});
  await registrarEncerramento(admin, e.contratoId, e.pedido ?? null, e.adminId);
  await aoEventoDaEstadia(admin, e.contratoId, { tipo: "contrato_encerrado" });
  await cancelarProgramadas(admin, e.contratoId, "contrato_encerrado");
  return "encerrado";
}

/** O resultado da função do banco cancelar_contrato_pela_equipe (0381, E1289), ou 'erro' (a função falhou: nada mudou). */
export type ResultadoCancelamento = "cancelado" | "com_dinheiro" | "assinado" | "nao_ativo" | "ja_resolvido" | "nao_encontrado" | "erro";

/**
 * E1289: cancela pela equipe o contrato que ainda não foi assinado pelas duas partes (a Central, com o pedido; a jornada
 * de teste, sem). A troca de estado, o pedido (D-A) e o evento vivem na função do banco, numa transação só. Só com
 * 'cancelado': as mensagens programadas que não saíram são canceladas e, se `avisar` (o contrato real; nunca o de teste
 * nem a jornada), cada parte recebe o AVISO-EQUIPE uma vez. Nunca há ENC nem contrato_encerrado.
 */
export async function cancelarContratoPelaEquipe(
  admin: SupabaseClient,
  e: { contratoId: string; adminId: string; pedido?: { id: string } | null; avisar: boolean },
): Promise<ResultadoCancelamento> {
  const { data, error } = await admin.rpc("cancelar_contrato_pela_equipe", { p_contrato: e.contratoId, p_pedido: e.pedido?.id ?? null, p_autor: e.adminId });
  if (error) return "erro";
  const r = String(data) as ResultadoCancelamento;
  if (r !== "cancelado") return ["com_dinheiro", "assinado", "nao_ativo", "ja_resolvido", "nao_encontrado"].includes(r) ? r : "erro";
  // E1289 (acréscimo T, 0382): a taxa do contrato cancelado sem as duas assinaturas não se cobra — a cobrança em aberto
  // cancela-se. Uma falha não desfaz o cancelamento: o contrato fica na linha "taxas a cancelar" da Central.
  await cancelarTaxaDeCancelado(admin, { contratoId: e.contratoId, autorId: e.adminId, origem: "equipe" });
  // O motivo fica "contrato_encerrado": o check da 0230 (motivo_cancelamento) não aceita "contrato_cancelado" (Dúvida no PR).
  await cancelarProgramadas(admin, e.contratoId, "contrato_encerrado");
  if (e.avisar) await avisarCanceladoPelaEquipe(admin, e.contratoId);
  return "cancelado";
}

/** O AVISO-EQUIPE às duas partes, uma vez cada (como o aviso do contrato morto, E1283). Uma falha não desfaz nada. */
async function avisarCanceladoPelaEquipe(admin: SupabaseClient, contratoId: string): Promise<void> {
  try {
    const { data: c } = await admin.from("contratos").select("tenant_id, properties(title, owner_id)").eq("id", contratoId).maybeSingle();
    const prop = (c?.properties as unknown as { title: string | null; owner_id: string | null } | null) ?? null;
    const texto = textoCanceladoPelaEquipe(prop?.title || "o imóvel");
    for (const [userId, papelAviso] of [
      [prop?.owner_id ?? null, "dono"],
      [(c?.tenant_id as string | null | undefined) ?? null, "morador"],
    ] as const) {
      if (!userId) continue;
      const { data: perfil } = await admin.from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
      const p = perfil as { email?: string | null; full_name?: string | null } | null;
      try {
        await notify({
          event: "contrato_cancelado",
          email: p?.email ?? undefined,
          name: p?.full_name ?? undefined,
          userId,
          papelAviso,
          refId: contratoId,
          pushUrl: `/dashboard/contratos/${contratoId}`,
          subject: ASSUNTO_CONTRATO_CANCELADO,
          textoAviso: texto,
          body: (n?: string) => `Olá${n ? " " + n : ""}. ${texto}`,
        });
      } catch (err) {
        console.error("[E1289] o aviso do cancelamento falhou:", contratoId, papelAviso, err instanceof Error ? err.message : err);
      }
    }
  } catch (err) {
    console.error("[E1289] aviso do cancelamento:", err instanceof Error ? err.message : err);
  }
}

/**
 * Prompt 56: o encerramento concluído vira o ENC no registro único, e a conferência de saída aberta fecha junto,
 * registrando quem não respondeu (sem janela automática nova na saída).
 * E1288: dois passos, cada um tentado em separado — a conferência fecha mesmo que o ENC falhe, e o ENC fica mesmo que o
 * fecho falhe. A falha vai para o log; a rede é a linha "Contrato encerrado sem ENC" da Central.
 */
async function registrarEncerramento(admin: SupabaseClient, contratoId: string, pedido: PedidoEncerramento | null, adminId: string): Promise<void> {
  try {
    await emitirEncDoEncerramento(admin, contratoId, pedido, adminId);
  } catch (err) {
    console.error("[encerramento] ENC:", contratoId, err instanceof Error ? err.message : err);
  }
  try {
    await fecharSaidaDoEncerramento(admin, contratoId);
  } catch (err) {
    console.error("[encerramento] conferência de saída:", contratoId, err instanceof Error ? err.message : err);
  }
}

/** A referência do ENC de um encerramento: o pedido concluído; sem pedido (a jornada de teste), o próprio contrato. */
const refDoEnc = (contratoId: string, pedidoId: string | null) =>
  pedidoId ? { tabela: "contrato_encerramento_pedidos", id: pedidoId } : { tabela: "contratos", id: contratoId };

/** O ENC válido desta referência já existe? Uma leitura que falha lança (nunca vira "não existe" e emite outro). */
async function haEncValido(admin: SupabaseClient, ref: { tabela: string; id: string }): Promise<boolean> {
  const { data, error } = await admin.from("documentos_registro").select("id").eq("prefixo", "ENC").eq("status", "valido").eq("ref_tabela", ref.tabela).eq("ref_id", ref.id).limit(1);
  if (error) throw new Error(`ENC não lido (${error.message})`);
  return ((data ?? []) as unknown[]).length > 0;
}

/**
 * E1288, passo 1: emite o ENC do encerramento, se ainda não houver um válido com a referência certa (lê antes de emitir).
 * Lança se a leitura do contrato falhar ou se faltar uma das partes: o ENC nunca nasce com uma parte vazia.
 */
export async function emitirEncDoEncerramento(admin: SupabaseClient, contratoId: string, pedido: PedidoEncerramento | null, adminId: string): Promise<"emitido" | "ja_existia"> {
  const { data: c, error } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", contratoId).maybeSingle();
  if (error) throw new Error(`partes do contrato não lidas (${error.message})`);
  const ownerId = (c?.properties as unknown as { owner_id: string | null } | null)?.owner_id ?? null;
  const tenantId = (c?.tenant_id as string | null | undefined) ?? null;
  if (!ownerId || !tenantId) throw new Error("contrato sem uma das partes: o ENC não sai com uma parte vazia");
  const ref = refDoEnc(contratoId, pedido?.id ?? null);
  if (await haEncValido(admin, ref)) return "ja_existia";
  const concluidoEm = new Date().toISOString();
  await registrarDocumento(admin, {
    prefixo: "ENC",
    tipo: "encerramento",
    ref,
    partes: [ownerId, tenantId],
    emitidoPor: adminId,
    conteudo: ({ numero }) =>
      [
        `Encerramento ${numero} · contrato ${numeroPublicoContrato(contratoId)}`,
        ...(pedido
          ? [
              `Pedido por: ${pedido.papel === "proprietario" ? "proprietário" : "morador"} em ${pedido.criado_em}`,
              `Motivo: ${rotuloMotivo(pedido.motivo)}${pedido.texto ? ` · ${pedido.texto}` : ""}`,
            ]
          : [LINHA_ENC_JORNADA_TESTE]),
        `Concluído pela equipe em ${concluidoEm}; contrato em acerto de saída.`,
      ].join("\n"),
  });
  return "emitido";
}

/** E1288, passo 2: fecha a conferência de saída aberta (encerramento_concluido). Sem conferência aberta, nada. Lança se falhar. */
export async function fecharSaidaDoEncerramento(admin: SupabaseClient, contratoId: string): Promise<"fechada" | "sem_conferencia"> {
  const { data: saida, error } = await admin.from("conferencias").select("id").eq("contrato_id", contratoId).eq("tipo", "saida").is("fechada_em", null).maybeSingle();
  if (error) throw new Error(`conferência de saída não lida (${error.message})`);
  if (!saida) return "sem_conferencia";
  const r = await fecharConferencia(admin, saida.id as string, "encerramento_concluido");
  if (!r.fechou) throw new Error("a conferência de saída não fechou");
  return "fechada";
}

/** O contrato encerrado em acerto a quem falta o ENC válido ou cuja conferência de saída continua aberta. */
export interface EncerradoSemEnc {
  id: string;
  imovel: string;
  desde: string;
  donoId: string | null;
  semEnc: boolean;
  saidaAberta: boolean;
}

/** E1299: teto fixo de contratos lidos para a linha (os mais antigos primeiro) e tamanho máximo de cada filtro por ids. */
export const TETO_ENCERRADOS_SEM_ENC = 2000;
export const BLOCO_IDS_ENCERRADOS = 200;
const LOTE_ENCERRADOS = 500;

/** Fatia `ids` em blocos de até BLOCO_IDS_ENCERRADOS e junta as linhas; um bloco que falha LANÇA. */
async function emBlocos<T>(ids: string[], ler: (bloco: string[]) => PromiseLike<{ data: unknown; error: { message: string } | null }>, oque: string): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += BLOCO_IDS_ENCERRADOS) {
    const r = await ler(ids.slice(i, i + BLOCO_IDS_ENCERRADOS));
    if (r.error) throw new Error(`${oque} (${r.error.message})`);
    out.push(...((r.data ?? []) as T[]));
  }
  return out;
}

/**
 * E1288: a leitura da linha "Contrato encerrado sem ENC" — os contratos em encerrado_em_acerto (o corte é pelo estado)
 * sem ENC válido com a referência certa (o pedido concluído; sem ele, o contrato) ou com a conferência de saída aberta.
 * Uma leitura que falha LANÇA: a Central tira só esta fila do ar.
 * E1299: lê em lotes ordenados por encerrado_em (os sem data e os mais antigos primeiro), até TETO_ENCERRADOS_SEM_ENC, e
 * cada filtro por ids vai em blocos de até BLOCO_IDS_ENCERRADOS.
 */
export async function lerEncerradosSemEnc(admin: SupabaseClient): Promise<EncerradoSemEnc[]> {
  type Contrato = { id: string; encerrado_em: string | null; properties: { title: string | null; owner_id: string | null } | null };
  const contratos: Contrato[] = [];
  while (contratos.length < TETO_ENCERRADOS_SEM_ENC) {
    const de = contratos.length;
    const ate = Math.min(de + LOTE_ENCERRADOS, TETO_ENCERRADOS_SEM_ENC) - 1;
    const { data: cs, error } = await admin
      .from("contratos")
      .select("id, encerrado_em, properties(title, owner_id)")
      .eq("status", "encerrado_em_acerto")
      .order("encerrado_em", { ascending: true, nullsFirst: true })
      .order("id", { ascending: true })
      .range(de, ate);
    if (error) throw new Error(`contratos não lidos (${error.message})`);
    const lote = (cs ?? []) as unknown as Contrato[];
    contratos.push(...lote);
    if (lote.length < ate - de + 1) break;
  }
  if (!contratos.length) return [];
  const ids = contratos.map((c) => c.id);
  const falhou = "leitura dos encerrados sem ENC falhou";
  const [pedidos, saidas] = await Promise.all([
    emBlocos<{ id: string; contrato_id: string }>(ids, (b) => admin.from("contrato_encerramento_pedidos").select("id, contrato_id").in("contrato_id", b).eq("status", "concluido"), falhou),
    emBlocos<{ contrato_id: string }>(ids, (b) => admin.from("conferencias").select("contrato_id").in("contrato_id", b).eq("tipo", "saida").is("fechada_em", null), falhou),
  ]);
  const pedidoIds = pedidos.map((p) => p.id);
  const docs = await emBlocos<{ ref_tabela: string; ref_id: string }>(
    [...ids, ...pedidoIds],
    (b) => admin.from("documentos_registro").select("ref_tabela, ref_id").eq("prefixo", "ENC").eq("status", "valido").in("ref_id", b),
    "ENC não lidos",
  );
  const pedidoDe = new Map(pedidos.map((p) => [p.contrato_id, p.id]));
  const comEnc = new Set(docs.map((d) => `${d.ref_tabela}:${d.ref_id}`));
  const abertas = new Set(saidas.map((x) => x.contrato_id));
  const out: EncerradoSemEnc[] = [];
  for (const c of contratos) {
    const ref = refDoEnc(c.id, pedidoDe.get(c.id) ?? null);
    const semEnc = !comEnc.has(`${ref.tabela}:${ref.id}`);
    const saidaAberta = abertas.has(c.id);
    if (!semEnc && !saidaAberta) continue;
    out.push({ id: c.id, imovel: c.properties?.title || "o imóvel", desde: c.encerrado_em ?? new Date(0).toISOString(), donoId: c.properties?.owner_id ?? null, semEnc, saidaAberta });
  }
  return out;
}
