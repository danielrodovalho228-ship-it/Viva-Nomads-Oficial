"use server";

import { linkProtegidoDe } from "@/lib/protecao/servidor";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { abrirConferencia, janelaVigente } from "@/lib/data/janela-conferencia";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { avisoFotoNaConferencia } from "@/lib/caucao/parecer";
import { consumirLimite, HORA } from "@/lib/limites";
import { fecharConferencia } from "@/lib/fiscal/conferencia-fechamento";
import { prontaParaFechar } from "@/lib/fiscal/fechamento";
import { semMetadados } from "@/lib/foto-reconversao";
import {
  decidirResposta,
  estadoConferencia,
  fonteDaConferencia,
  janelaEncerrada,
  type ItemTela,
  type LaudoTela,
  podeEditarItens,
  prazoDaJanela,
  ERRO_ANTES_DA_OUTRA_PARTE,
  type EntradaDoContrato,
  validarFotoConferencia,
  validarItem,
  validarLaudo,
  type ParteConferencia,
  type RespostaConferencia,
  type RespostaTela,
  type TipoConferencia,
} from "@/lib/conferencia";
import { pendenciasDaConferencia, validarSecaoConforto } from "@/lib/conforto/regras";
import { adicionaisDaConferencia, recalcularNivel } from "@/lib/niveis/servidor";
import { avisarPendenciaConforto } from "@/lib/conforto/avisos";
import { ERRO_SAIDA_NAO_ABERTA, STATUS_DAS_CHAVES, validarDataDasChaves } from "@/lib/estadia/chaves";
import { estadoItemValido } from "@/lib/estadia/roteiro-conferencia";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import { decidirRespostaItem, ladoQueCaptura, regimeDaConferencia, type DecisaoItem, type RegimeConferencia } from "@/lib/conferencia";
import type { RespostaGravada } from "@/lib/estadia/conferencia-item-a-item";

/*
  Vistoria de entrada e de saída (ordem 404cd213, item 1). Toda escrita passa por aqui,
  com o cliente de serviço, DEPOIS de conferir no servidor que quem age é o inquilino do
  contrato ou o dono do imóvel. O banco repete a regra de imutabilidade (migração 0110).
*/

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS_ENTRADA = ["ativo"];
const STATUS_SAIDA = ["ativo", "concluido", "encerrado_sem_renovacao"];

type Resultado = { ok: true; id?: string; item?: ItemTela; resposta?: RespostaTela; laudo?: LaudoTela } | { ok: false; error: string };
const erro = (error: string): Resultado => ({ ok: false, error });

/** Prompt 56 (D5): depois do fechamento nada muda — o banco recusa; aqui a pessoa recebe o motivo em português. */
const ERRO_FECHADA = "Esta vistoria já foi fechada: nada muda depois do fechamento. Uma correção vira uma versão nova, pela equipe.";
async function estaFechada(admin: NonNullable<ReturnType<typeof createAdminClient>>, contratoId: string, tipo: TipoConferencia): Promise<boolean> {
  const { data } = await admin.from("conferencias").select("fechada_em").eq("contrato_id", contratoId).eq("tipo", tipo).maybeSingle();
  return !!data?.fechada_em;
}

/** Quem é a pessoa neste contrato: "inquilino", "proprietario" ou null (não é parte). */
async function parteDoContrato(contratoId: string): Promise<{ uid: string; parte: ParteConferencia; status: string; propertyId: string | null; entrada: EntradaDoContrato; gravado: { entrada: string | null; saida: string | null } } | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin || !UUID_RE.test(contratoId)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: c } = await admin
    .from("contratos")
    .select("tenant_id, status, property_id, properties(owner_id), contrato_blocos(inicio, fim, status)")
    .eq("id", contratoId)
    .maybeSingle();
  if (!c) return null;
  const prop = c.properties as unknown as { owner_id?: string } | null;
  const donoId = prop?.owner_id;
  const parte: ParteConferencia | null = c.tenant_id === user.id ? "inquilino" : donoId === user.id ? "proprietario" : null;
  if (!parte) return null;
  // E1238 (ORDENS-DUET 1207 e 1269): a âncora é a hora das instruções de entrada do contrato; o prazo de cada
  // conferência é o gravado (congelado no momento da entrada — esta leitura congela-o, se for a primeira depois da
  // âncora) ou o cálculo vivo pela hora actual (janela-conferencia.ts). A coluna do anúncio não entra no prazo.
  const janela = await janelaVigente(admin, contratoId, (c.contrato_blocos ?? []) as { inicio: string; fim: string; status: string | null }[]);
  return {
    uid: user.id,
    parte,
    status: String(c.status),
    propertyId: (c.property_id as string | null) ?? null,
    entrada: janela.datas,
    gravado: janela.gravado,
  };
}

/**
 * E1419 (ORDEM-DUET-2386): a data da entrega das chaves na conferência de SAÍDA — opcional, por qualquer das partes,
 * na conferência de saída já aberta e enquanto ela não fecha. Vazio limpa. Vai para o termo da devolução da caução; não é condição de concluir.
 */
export async function registrarEntregaDasChaves(input: { contratoId: string; data: string | null }): Promise<{ ok: true; data: string | null } | { ok: false; error: string }> {
  const ctx = await parteDoContrato(input.contratoId);
  if (!ctx) return { ok: false, error: "Você não faz parte deste contrato." };
  if (!(STATUS_DAS_CHAVES as readonly string[]).includes(ctx.status)) return { ok: false, error: "Este contrato não está em um momento de vistoria." };
  const v = validarDataDasChaves(input.data, hojeEmBrasilia());
  if (!v.ok) return { ok: false, error: v.erro };
  if (!(await consumirLimite(`conferencia-chaves:${ctx.uid}`, 30, HORA))) return { ok: false, error: "Muitos registros em pouco tempo. Tente de novo em instantes." };
  const admin = createAdminClient()!;
  if (await estaFechada(admin, input.contratoId, "saida")) return { ok: false, error: ERRO_FECHADA };
  // Não abre a conferência (os quatro pontos de abertura ficam quatro): a data entra na saída já aberta.
  const { data, error } = await admin
    .from("conferencias")
    .update({ chaves_entregues_em: v.data })
    .eq("contrato_id", input.contratoId)
    .eq("tipo", "saida")
    .is("fechada_em", null)
    .select("id");
  if (error) return { ok: false, error: "Não foi possível salvar a data agora. Tente de novo." };
  if (!(data ?? []).length) return { ok: false, error: ERRO_SAIDA_NAO_ABERTA };
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/contratos");
  return { ok: true, data: v.data };
}

/** Registra um item (cômodo + descrição + foto opcional) na conferência; cria a conferência na primeira vez. */
export async function registrarItemConferencia(input: {
  contratoId: string;
  tipo: TipoConferencia;
  comodo: string;
  descricao: string;
  fotoPath?: string | null;
  precisaReparo?: boolean;
  /** Check-in, tela 3: o estado do item (os seis achados); o formulário de sempre grava sem. */
  estado?: string | null;
}): Promise<Resultado> {
  if (input.tipo !== "entrada" && input.tipo !== "saida") return erro("Tipo de vistoria inválido.");
  const ctx = await parteDoContrato(input.contratoId);
  if (!ctx) return erro("Você não faz parte deste contrato.");
  if (!(input.tipo === "entrada" ? STATUS_ENTRADA : STATUS_SAIDA).includes(ctx.status)) return erro("Este contrato não está em um momento de vistoria.");
  if (input.fotoPath && !input.fotoPath.startsWith(`${ctx.uid}/`)) return erro("Foto inválida.");
  const v = validarItem({ comodo: input.comodo, descricao: input.descricao, fotoPath: input.fotoPath ?? null });
  if (!v.ok) return erro(v.erro);
  if (input.estado != null && !estadoItemValido(input.estado)) return erro("Escolha o estado do item.");
  if (janelaEncerrada(input.tipo, ctx.entrada, new Date(), ctx.gravado[input.tipo])) {
    return erro(`O prazo de 48 horas para a vistoria de ${input.tipo === "entrada" ? "entrada" : "saída"} já passou.`);
  }
  if (!(await consumirLimite(`conferencia-item:${ctx.uid}`, 200, HORA))) return erro("Muitos registros em pouco tempo. Tente de novo em instantes.");

  const admin = createAdminClient()!;
  if (await estaFechada(admin, input.contratoId, input.tipo)) return erro(ERRO_FECHADA);
  // E1238 (ORDEM-DUET 1269): a conferência nasce aqui (ou já existia), sem prazo — o prazo congela no momento da entrada.
  const { data: conf } = await abrirConferencia(admin, { contratoId: input.contratoId, tipo: input.tipo, abertaPor: ctx.uid })
    .select("id, regime")
    .maybeSingle();
  const confRow = conf ?? (await admin.from("conferencias").select("id, regime").eq("contrato_id", input.contratoId).eq("tipo", input.tipo).maybeSingle()).data;
  const confId = confRow?.id;
  if (!confId) return erro("Não foi possível abrir a vistoria. Tente de novo.");
  // Check-in, tela 5 (Pista 3, mordida do #4812): no item a item só o lado que captura regista; o item do lado que confere
  // não teria quem o respondesse (a 0421 recusa) e entraria no fecho sem resposta possível.
  if (regimeDaConferencia(confRow) === "item_a_item" && ctx.parte !== ladoQueCaptura(input.tipo)) return erro(ERRO_SO_QUEM_CAPTURA);

  const { data: respostas } = await admin.from("conferencia_respostas").select("parte, decisao, motivo").eq("conferencia_id", confId);
  if (!podeEditarItens((respostas ?? []) as RespostaConferencia[], ctx.parte)) return erro("Você já respondeu esta vistoria e ela não pode mais ser alterada.");

  const { data, error } = await admin
    .from("conferencia_itens")
    .insert({
      conferencia_id: confId,
      autor_id: ctx.uid,
      parte: ctx.parte,
      comodo: input.comodo.trim(),
      descricao: input.descricao.trim(),
      foto_path: input.fotoPath ?? null,
      // Só o dono, só na saída (Prompt 38). Depois do fechamento nada muda (a trava acima e a do banco).
      precisa_reparo: input.tipo === "saida" && ctx.parte === "proprietario" && input.precisaReparo === true,
      estado: input.estado ?? null,
    })
    .select("id, criado_em")
    .single();
  if (error) return erro("Não foi possível salvar o item. Tente de novo.");
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/contratos");
  // E640 (c): a foto sai pelo link protegido (login, expira, sem download, marca com o nome de quem vê), não pela URL do armazenamento.
  const fotoUrl = linkProtegidoDe(input.fotoPath, ctx.uid);
  const item: ItemTela = { id: data.id as string, parte: ctx.parte, comodo: input.comodo.trim(), descricao: input.descricao.trim(), fotoUrl, criadoEm: String(data.criado_em), precisaReparo: input.tipo === "saida" && ctx.parte === "proprietario" && input.precisaReparo === true, estado: input.estado ?? null };
  return { ok: true, id: item.id, item };
}

/**
 * Prompt 59: o MORADOR responde a seção "Padrão mínimo" da conferência de ENTRADA (uma vez; cada item confere / não
 * confere, com texto curto e foto opcional). Cada "não confere" vira pendência do dono (72 h). Entra no hash de fechamento.
 */
export async function responderConfortoEntrada(input: { contratoId: string; respostas: unknown }): Promise<Resultado & { pendencias?: number }> {
  const ctx = await parteDoContrato(input.contratoId);
  if (!ctx) return erro("Você não faz parte deste contrato.");
  if (ctx.parte !== "inquilino") return erro("O padrão mínimo é conferido pelo morador.");
  if (!STATUS_ENTRADA.includes(ctx.status)) return erro("Este contrato não está em um momento de vistoria.");
  if (janelaEncerrada("entrada", ctx.entrada, new Date(), ctx.gravado.entrada)) return erro("O prazo de 48 horas para a vistoria de entrada já passou.");
  const admin = createAdminClient()!;
  // Adendo 59.1: a seção confere também os itens do nível atual e o ruído (mesma lista da tela).
  // Achado 89: sem a lista completa (nível e ruído), não valida com a lista menor — pede para tentar de novo.
  const adicionais = await adicionaisDaConferencia(admin, ctx.propertyId).catch(() => null);
  if (!adicionais) return erro("Não foi possível carregar a lista da vistoria agora. Tente de novo.");
  const v = validarSecaoConforto(input.respostas, adicionais);
  if (!v.ok) return erro(v.erro);
  if (v.respostas.some((r) => r.foto && !r.foto.startsWith(`${ctx.uid}/`))) return erro("Foto inválida.");
  if (!(await consumirLimite(`conferencia-conforto:${ctx.uid}`, 20, HORA))) return erro("Muitos envios em pouco tempo. Tente de novo em instantes.");

  if (await estaFechada(admin, input.contratoId, "entrada")) return erro(ERRO_FECHADA);
  // E1238 (ORDEM-DUET 1269): a conferência nasce sem prazo; o prazo congela no momento da entrada.
  await abrirConferencia(admin, { contratoId: input.contratoId, tipo: "entrada", abertaPor: ctx.uid });
  const { data: conf } = await admin.from("conferencias").select("id").eq("contrato_id", input.contratoId).eq("tipo", "entrada").maybeSingle();
  if (!conf) return erro("Não foi possível abrir a vistoria. Tente de novo.");
  const { data: respostas, error: erroRespostas } = await admin.from("conferencia_respostas").select("parte, decisao, motivo").eq("conferencia_id", conf.id);
  // Leitura falha não vira "ainda não respondeu": o padrão mínimo depois da resposta abriria tarefas ao dono e mudaria o nível.
  if (erroRespostas) return erro("Não foi possível conferir a sua resposta agora. Tente de novo.");
  if (!podeEditarItens((respostas ?? []) as RespostaConferencia[], ctx.parte)) return erro("Você já respondeu esta vistoria e ela não pode mais ser alterada.");
  const { count } = await admin.from("conferencia_conforto").select("chave", { count: "exact", head: true }).eq("conferencia_id", conf.id);
  if ((count ?? 0) > 0) return erro("O padrão mínimo desta entrada já foi respondido.");

  const agora = new Date();
  const { error } = await admin.from("conferencia_conforto").insert(
    v.respostas.map((r) => ({ conferencia_id: conf.id, chave: r.chave, confere: r.confere, texto: r.confere ? null : r.texto, foto_path: r.confere ? null : (r.foto ?? null), autor_id: ctx.uid, respondido_em: agora.toISOString() })),
  );
  if (error) return erro("Não foi possível salvar o padrão mínimo. Tente de novo.");
  const novas = pendenciasDaConferencia(v.respostas, agora).map((p) => ({ ...p, property_id: ctx.propertyId, contrato_id: input.contratoId, conferencia_id: conf.id }));
  if (novas.length && ctx.propertyId) {
    // insert, não upsert: o índice único (conferencia_id, chave) é parcial e o ON CONFLICT não o reconhece (42P10). Um
    // envio por conferência já é garantido acima; um clique duplo esbarra no índice (23505) e as pendências já existem.
    const { data: criadas, error: ePend } = await admin.from("conforto_pendencias").insert(novas).select("id");
    if (ePend && ePend.code !== "23505") console.error("[responderConfortoEntrada] pendências", ePend.code, ePend.message);
    for (const p of (criadas ?? []) as { id: string }[]) await avisarPendenciaConforto(admin, p.id, "aberta").catch(() => null);
    // "Não confere" num item que define o nível: o imóvel passa a ser exibido no nível que os itens restantes sustentam.
    await recalcularNivel(admin, ctx.propertyId);
  }
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/contratos");
  revalidatePath("/dashboard");
  return { ok: true, pendencias: novas.length };
}

/** Confirma ou contesta (uma vez por parte). Depois disso a conferência fica imutável. */
export async function responderConferencia(input: {
  contratoId: string;
  tipo: TipoConferencia;
  decisao: "confirmou" | "contestou";
  motivo?: string;
}): Promise<Resultado> {
  if (input.tipo !== "entrada" && input.tipo !== "saida") return erro("Tipo de vistoria inválido.");
  if (input.decisao !== "confirmou" && input.decisao !== "contestou") return erro("Resposta inválida.");
  const ctx = await parteDoContrato(input.contratoId);
  if (!ctx) return erro("Você não faz parte deste contrato.");
  const admin = createAdminClient()!;
  if (await estaFechada(admin, input.contratoId, input.tipo)) return erro(ERRO_FECHADA);
  const encerrada = janelaEncerrada(input.tipo, ctx.entrada, new Date(), ctx.gravado[input.tipo]);
  let { data: conf } = await admin.from("conferencias").select("id, regime").eq("contrato_id", input.contratoId).eq("tipo", input.tipo).maybeSingle();
  if (!conf) {
    // Sem conferência = a outra parte não registrou nada. Com o prazo da entrada encerrado, responde mesmo assim.
    if (!encerrada) return erro(ERRO_ANTES_DA_OUTRA_PARTE);
    // E1238 (ORDEM-DUET 1269): a conferência nasce sem prazo; o prazo congela no momento da entrada.
    await abrirConferencia(admin, { contratoId: input.contratoId, tipo: input.tipo, abertaPor: ctx.uid });
    ({ data: conf } = await admin.from("conferencias").select("id, regime").eq("contrato_id", input.contratoId).eq("tipo", input.tipo).maybeSingle());
    if (!conf) return erro("Não foi possível abrir a vistoria. Tente de novo.");
  }

  // Check-in, tela 5 (0421): a conferência item a item não recebe a resposta ao registo inteiro (os regimes não se misturam).
  if (regimeDaConferencia(conf) === "item_a_item") return erro(ERRO_JA_ITEM_A_ITEM);
  const [{ data: respostas }, { data: itens }] = await Promise.all([
    admin.from("conferencia_respostas").select("parte, decisao, motivo").eq("conferencia_id", conf.id),
    admin.from("conferencia_itens").select("parte").eq("conferencia_id", conf.id),
  ]);
  const itensPorParte = { proprietario: 0, inquilino: 0 };
  for (const i of (itens ?? []) as { parte: ParteConferencia }[]) itensPorParte[i.parte] += 1;
  const d = decidirResposta({
    respostas: (respostas ?? []) as RespostaConferencia[],
    parte: ctx.parte,
    decisao: input.decisao,
    motivo: input.motivo ?? "",
    itensPorParte,
    janelaEncerrada: encerrada,
  });
  if (!d.ok) return erro(d.erro);

  const { error } = await admin
    .from("conferencia_respostas")
    .insert({ conferencia_id: conf.id, parte: ctx.parte, autor_id: ctx.uid, decisao: input.decisao, motivo: d.motivo });
  if (error) return erro("Não foi possível registrar sua resposta. Ela pode já ter sido enviada.");
  // As duas partes responderam: fecha (hash de fechamento + CND), depois da resposta, sem atrasar a pessoa.
  const confId = conf.id as string;
  if (prontaParaFechar([...((respostas ?? []) as RespostaConferencia[]), { parte: ctx.parte }])) after(() => fecharConferencia(admin, confId, "duas_respostas"));
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/contratos");
  return { ok: true, resposta: { parte: ctx.parte, decisao: input.decisao, motivo: d.motivo, decididoEm: new Date().toISOString() } };
}

/*
  Check-in, tela 5 (ordem do Gerente de 15/12/2026) — a conferência ITEM A ITEM. A tabela, a coluna conferencias.regime
  e as regras do banco são da migração 0421 (Code 2, #4810; funde antes desta tela):
    conferencia_item_respostas (conferencia_id, item_id UNIQUE, parte, autor_id, decisao 'confere'|'contesta',
    motivo, foto_path, decidido_em) — uma resposta por item, só do lado confirmador, imutável.
  A regra de cada resposta é decidirRespostaItem (lib/conferencia.ts), que o banco repete; o que a tela mostra está em
  lib/estadia/conferencia-item-a-item.ts.
*/
const TABELA_AUSENTE_ITEM = "42P01";
const ERRO_SO_QUEM_CAPTURA = "Nesta vistoria, quem registra os itens é a outra parte. Você confere cada item, um a um.";
const ERRO_JA_ITEM_A_ITEM = "Esta vistoria é conferida item a item: responda em cada item.";
const ERRO_ITEM_A_ITEM_INDISPONIVEL = "A resposta item a item desta vistoria ainda não está disponível. Tente de novo mais tarde.";

export type RespostasDosItens = { disponivel: true; respostas: (RespostaGravada & { fotoUrl: string | null })[] } | { disponivel: false };

/** As respostas por item das conferências do contrato, pelo RLS (as partes e a equipe). Sem a tabela: indisponível. */
export async function respostasDosItens(contratoId: string, conferenciaIds: string[]): Promise<RespostasDosItens> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(contratoId)) return { disponivel: false };
  if (!conferenciaIds.length) return { disponivel: true, respostas: [] };
  const { data, error } = await supabase
    .from("conferencia_item_respostas")
    .select("item_id, parte, decisao, motivo, foto_path, decidido_em")
    .in("conferencia_id", conferenciaIds)
    .order("decidido_em");
  if (error) return { disponivel: false };
  const ctx = await parteDoContrato(contratoId);
  const uidAtual = ctx?.uid ?? null;
  const linhas = (data ?? []) as { item_id: string; parte: ParteConferencia; decisao: DecisaoItem; motivo: string | null; foto_path: string | null; decidido_em: string }[];
  return {
    disponivel: true,
    respostas: await Promise.all(
      linhas.map(async (r) => ({
        itemId: r.item_id,
        parte: r.parte,
        decisao: r.decisao,
        motivo: r.motivo,
        fotoPath: r.foto_path,
        decididoEm: r.decidido_em,
        fotoUrl: await linkProtegidoDe(r.foto_path, uidAtual),
      })),
    ),
  };
}

/**
 * Responde UM item: "confere" ou "contesta" (com motivo e, se quiser, a foto já enviada por enviarFotoConferencia).
 * Só a parte que confere, uma vez por item, dentro do prazo de hoje, na conferência aberta e no regime item a item.
 */
export async function responderItemConferencia(input: {
  contratoId: string;
  tipo: TipoConferencia;
  itemId: string;
  decisao: DecisaoItem;
  motivo?: string;
  fotoPath?: string | null;
}): Promise<{ ok: true; resposta: RespostaGravada } | { ok: false; error: string }> {
  if (input.tipo !== "entrada" && input.tipo !== "saida") return { ok: false, error: "Tipo de vistoria inválido." };
  if (input.decisao !== "confere" && input.decisao !== "contesta") return { ok: false, error: "Resposta inválida." };
  if (!UUID_RE.test(input.itemId)) return { ok: false, error: "Item inválido." };
  const ctx = await parteDoContrato(input.contratoId);
  if (!ctx) return { ok: false, error: "Você não faz parte deste contrato." };
  const admin = createAdminClient()!;
  if (await estaFechada(admin, input.contratoId, input.tipo)) return { ok: false, error: ERRO_FECHADA };
  const { data: conf } = await admin.from("conferencias").select("id, regime").eq("contrato_id", input.contratoId).eq("tipo", input.tipo).maybeSingle();
  if (!conf) return { ok: false, error: "Ainda não há o que conferir nesta vistoria." };
  const [{ data: item }, { data: jaDados, error: erroLeitura }] = await Promise.all([
    admin.from("conferencia_itens").select("id, parte").eq("id", input.itemId).eq("conferencia_id", conf.id).maybeSingle(),
    admin.from("conferencia_item_respostas").select("item_id, parte, decisao, motivo, foto_path, decidido_em").eq("conferencia_id", conf.id),
  ]);
  if (erroLeitura) return { ok: false, error: erroLeitura.code === TABELA_AUSENTE_ITEM ? ERRO_ITEM_A_ITEM_INDISPONIVEL : "Não foi possível ler a vistoria agora. Tente de novo." };
  if (!item) return { ok: false, error: "Este item não é desta vistoria." };
  const respostas = ((jaDados ?? []) as { item_id: string; parte: ParteConferencia; decisao: DecisaoItem; motivo: string | null; foto_path: string | null; decidido_em: string }[]).map((r) => ({
    itemId: r.item_id,
    parte: r.parte,
    decisao: r.decisao,
    motivo: r.motivo,
    fotoPath: r.foto_path,
    decididoEm: r.decidido_em,
  }));
  const d = decidirRespostaItem({
    regime: regimeDaConferencia(conf),
    tipo: input.tipo,
    parte: ctx.parte,
    item: { id: item.id as string, parte: item.parte as ParteConferencia },
    respostasItem: respostas,
    decisao: input.decisao,
    motivo: input.motivo ?? "",
    fotoPath: input.fotoPath ?? null,
    janelaEncerrada: janelaEncerrada(input.tipo, ctx.entrada, new Date(), ctx.gravado[input.tipo]),
  });
  if (!d.ok) return { ok: false, error: d.erro };
  // A foto da contestação tem de estar na pasta de quem responde (o caminho que enviarFotoConferencia devolveu).
  if (d.fotoPath && !d.fotoPath.startsWith(`${ctx.uid}/`)) return { ok: false, error: "Foto inválida." };
  const decididoEm = new Date().toISOString();
  const { error } = await admin.from("conferencia_item_respostas").insert({
    conferencia_id: conf.id,
    item_id: input.itemId,
    parte: ctx.parte,
    autor_id: ctx.uid,
    decisao: input.decisao,
    motivo: d.motivo,
    foto_path: d.fotoPath,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Este item já tem resposta e não muda mais." };
    if (error.code === TABELA_AUSENTE_ITEM) return { ok: false, error: ERRO_ITEM_A_ITEM_INDISPONIVEL };
    return { ok: false, error: "Não foi possível registrar sua resposta. Tente de novo." };
  }
  revalidatePath(`/dashboard/estadia/${input.contratoId}/conferencia/${input.tipo}/conferir`);
  return { ok: true, resposta: { itemId: input.itemId, parte: ctx.parte, decisao: input.decisao, motivo: d.motivo, fotoPath: d.fotoPath, decididoEm } };
}

export interface ConferenciaView {
  id: string;
  tipo: TipoConferencia;
  /** Check-in, tela 5 (0421): opcao_b (as de antes) ou item_a_item (as que abrem a partir da tela 5). */
  regime: RegimeConferencia;
  estado: ReturnType<typeof estadoConferencia>;
  itens: { id: string; parte: ParteConferencia; comodo: string; descricao: string; fotoUrl: string | null; criadoEm: string; estado?: string | null }[];
  respostas: (RespostaConferencia & { decididoEm: string })[];
  /** Laudo de parceiro independente (PDF); quando existe, prevalece sobre as fotos. */
  laudo: { url: string | null; parte: ParteConferencia; criadoEm: string } | null;
  fonte: ReturnType<typeof fonteDaConferencia>;
  /** Prompt 59: seção "Padrão mínimo" do morador (só na entrada). Vazia = ainda não respondeu. */
  conforto: { chave: string; confere: boolean; texto: string | null; fotoUrl: string | null; respondidoEm: string }[];
  /** E1419: a data da entrega das chaves (só na saída; opcional). */
  chavesEntreguesEm?: string | null;
}

export interface ConferenciasContrato {
  /** Adendo 59.1: itens do nível do imóvel e a pergunta do ruído, conferidos na seção "Padrão mínimo" da entrada. */
  confortoAdicionais?: { chave: string; rotulo: string }[];
  /** Quem está olhando: "inquilino", "proprietario" ou null (equipe/leitura). */
  minhaParte: ParteConferencia | null;
  /** Instante do prazo da entrada (ISO), pela fonte única `prazoConferenciaEntrada`. */
  prazoEntradaEm: string | null;
  /** O prazo da entrada já passou (calculado no servidor): libera responder sem itens da outra parte. */
  janelaEntradaEncerrada: boolean;
  /** Instante do prazo da saída (ISO), pela fonte única `prazoConferenciaSaida` (Prompt 56). */
  prazoSaidaEm: string | null;
  janelaSaidaEncerrada: boolean;
  /** Imóvel do contrato (Prompt 57: o morador mede a internet na conferência de entrada). */
  propertyId: string | null;
  conferencias: ConferenciaView[];
  /** E1261 PR 1: o texto da foto na entrada (às duas partes) e as duas linhas da saída (ao dono, no regime dos itens). */
  avisoFoto?: { entrada: boolean; saida: boolean };
}

const BUCKET = "conferencia";

type EnvioArquivo = { ok: true; path: string } | { ok: false; error: string };

/** Lê o arquivo do formulário, confere no servidor e sobe ao bucket privado na pasta de quem enviou. */
async function subirArquivo(
  uid: string,
  file: FormDataEntryValue | null,
  validar: typeof validarLaudo,
): Promise<EnvioArquivo> {
  if (!(file instanceof File)) return { ok: false, error: "Arquivo ausente." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const v = validar({ bytes, tamanho: file.size });
  if (!v.ok) return { ok: false, error: v.erro };
  const admin = createAdminClient()!;
  const path = `${uid}/${crypto.randomUUID()}.${v.ext}`;
  // Prompt 58: foto sem EXIF/GPS (re-codificada no servidor, mesmo formato); o laudo em PDF vai como veio.
  const limpo = await semMetadados(bytes, v.tipo);
  if (!limpo) return { ok: false, error: "Não foi possível ler a imagem. Envie outra foto." };
  const { error } = await admin.storage.from(BUCKET).upload(path, limpo, { contentType: v.tipo, upsert: false });
  if (error) return { ok: false, error: "Não foi possível salvar o arquivo. Tente de novo." };
  return { ok: true, path };
}

/** Sobe a foto de um cômodo; devolve o caminho para passar a `registrarItemConferencia`. */
export async function enviarFotoConferencia(formData: FormData): Promise<Resultado & { path?: string }> {
  const contratoId = String(formData.get("contratoId") ?? "");
  const ctx = await parteDoContrato(contratoId);
  if (!ctx) return erro("Você não faz parte deste contrato.");
  if (!(await consumirLimite(`conferencia-arquivo:${ctx.uid}`, 60, HORA))) return erro("Muitos envios em pouco tempo. Tente de novo em instantes.");
  const r = await subirArquivo(ctx.uid, formData.get("arquivo"), validarFotoConferencia);
  if (!r.ok) return erro(r.error);
  return { ok: true, path: r.path };
}

/** E669: o que cada resposta de `trocar_laudo_conferencia` significa para a pessoa. */
const ERRO_TROCA_LAUDO: Record<string, string> = {
  sem_laudo: "Não há laudo anexado nesta vistoria.",
  nao_autor: "Só quem anexou o laudo pode removê-lo ou trocá-lo.",
  fechada: ERRO_FECHADA,
};

/**
 * E669: o AUTOR retira o laudo que anexou, enquanto a conferência está aberta. O ato fica registrado (quem, quando, o
 * arquivo) em `conferencia_laudos_retirados`; as fotos voltam a valer. A outra parte e a equipe não retiram por aqui.
 */
export async function retirarLaudoConferencia(entrada: { contratoId: string; tipo: TipoConferencia }): Promise<Resultado> {
  const contratoId = String(entrada?.contratoId ?? "");
  const tipo = entrada?.tipo;
  if (tipo !== "entrada" && tipo !== "saida") return erro("Tipo de vistoria inválido.");
  const ctx = await parteDoContrato(contratoId);
  if (!ctx) return erro("Você não faz parte deste contrato.");
  if (!(await consumirLimite(`conferencia-arquivo:${ctx.uid}`, 60, HORA))) return erro("Muitos envios em pouco tempo. Tente de novo em instantes.");
  const admin = createAdminClient()!;
  const { data: conf, error: erroConf } = await admin.from("conferencias").select("id").eq("contrato_id", contratoId).eq("tipo", tipo).maybeSingle();
  if (erroConf) return erro("Não foi possível ler a vistoria agora. Tente de novo.");
  if (!conf) return erro("Não há laudo anexado nesta vistoria.");
  const { data: resultado, error } = await admin.rpc("trocar_laudo_conferencia", { p_conferencia: conf.id, p_user: ctx.uid, p_novo_path: null, p_novo_tamanho: null, p_parte: ctx.parte });
  if (error) return erro("Não foi possível remover o laudo agora. Tente de novo.");
  if (resultado !== "ok") return erro(ERRO_TROCA_LAUDO[String(resultado)] ?? "Não foi possível remover o laudo.");
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/contratos");
  return { ok: true };
}

/** Anexa o laudo de parceiro independente (PDF, até 15 MB) à conferência. Um por conferência; imutável. */
export async function anexarLaudoConferencia(formData: FormData): Promise<Resultado> {
  const contratoId = String(formData.get("contratoId") ?? "");
  const tipo = String(formData.get("tipo") ?? "") as TipoConferencia;
  if (tipo !== "entrada" && tipo !== "saida") return erro("Tipo de vistoria inválido.");
  const ctx = await parteDoContrato(contratoId);
  if (!ctx) return erro("Você não faz parte deste contrato.");
  if (!(await consumirLimite(`conferencia-arquivo:${ctx.uid}`, 60, HORA))) return erro("Muitos envios em pouco tempo. Tente de novo em instantes.");

  const admin = createAdminClient()!;
  if (await estaFechada(admin, contratoId, tipo)) return erro(ERRO_FECHADA);
  // E1238 (ORDEM-DUET 1269): a conferência nasce sem prazo; o prazo congela no momento da entrada.
  await abrirConferencia(admin, { contratoId, tipo, abertaPor: ctx.uid });
  const { data: conf } = await admin.from("conferencias").select("id").eq("contrato_id", contratoId).eq("tipo", tipo).maybeSingle();
  if (!conf) return erro("Não foi possível abrir a vistoria. Tente de novo.");
  const { data: ja } = await admin.from("conferencia_laudos").select("conferencia_id").eq("conferencia_id", conf.id).maybeSingle();
  // E669: com `substituir=1` o AUTOR troca o laudo (enquanto a conferência está aberta); sem a marca, um laudo por conferência.
  const substituir = formData.get("substituir") === "1";
  if (ja && !substituir) return erro("Esta vistoria já tem um laudo independente anexado.");
  if (!ja && substituir) return erro("Não há laudo anexado para trocar.");

  // O arquivo novo é validado e subido ANTES de mexer no antigo: um arquivo recusado nunca apaga o laudo que já estava lá.
  const file = formData.get("arquivo");
  const r = await subirArquivo(ctx.uid, file, validarLaudo);
  if (!r.ok) return erro(r.error);
  if (ja && substituir) {
    const { data: resultado, error: erroTroca } = await admin.rpc("trocar_laudo_conferencia", {
      p_conferencia: conf.id,
      p_user: ctx.uid,
      p_novo_path: r.path,
      p_novo_tamanho: (file as File).size,
      p_parte: ctx.parte,
    });
    if (erroTroca || resultado !== "ok") {
      await admin.storage.from(BUCKET).remove([r.path]);
      return erro(erroTroca ? "Não foi possível trocar o laudo agora. Tente de novo." : ERRO_TROCA_LAUDO[String(resultado)] ?? "Não foi possível trocar o laudo.");
    }
    revalidatePath("/dashboard/locacoes");
    revalidatePath("/dashboard/contratos");
    return { ok: true, laudo: { url: null, parte: ctx.parte, criadoEm: new Date().toISOString() } };
  }
  const { error } = await admin
    .from("conferencia_laudos")
    .insert({ conferencia_id: conf.id, path: r.path, tamanho: (file as File).size, enviado_por: ctx.uid, parte: ctx.parte });
  if (error) {
    await admin.storage.from(BUCKET).remove([r.path]);
    return erro("Não foi possível anexar o laudo. Ele pode já ter sido anexado.");
  }
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/contratos");
  return { ok: true, laudo: { url: null, parte: ctx.parte, criadoEm: new Date().toISOString() } };
}

/** As conferências do contrato, lidas pelo RLS (só as partes e a equipe enxergam). */
export async function conferenciasDoContrato(contratoId: string): Promise<ConferenciasContrato> {
  const vazio: ConferenciasContrato = { minhaParte: null, prazoEntradaEm: null, janelaEntradaEncerrada: false, prazoSaidaEm: null, janelaSaidaEncerrada: false, propertyId: null, conferencias: [] };
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(contratoId)) return vazio;
  const ctx = await parteDoContrato(contratoId);
  // E1238 (ORDEM-DUET 1269): o prazo gravado (congelado no momento da entrada); sem ele, o cálculo vivo pela hora actual.
  const prazoEntradaEm = ctx ? (prazoDaJanela("entrada", ctx.entrada, ctx.gravado.entrada)?.toISOString() ?? null) : null;
  const janelaEntradaEncerrada = ctx ? janelaEncerrada("entrada", ctx.entrada, new Date(), ctx.gravado.entrada) : false;
  const prazoSaidaEm = ctx ? (prazoDaJanela("saida", ctx.entrada, ctx.gravado.saida)?.toISOString() ?? null) : null;
  const janelaSaidaEncerrada = ctx ? janelaEncerrada("saida", ctx.entrada, new Date(), ctx.gravado.saida) : false;
  const adminNivel = createAdminClient();
  const confortoAdicionais = adminNivel ? await adicionaisDaConferencia(adminNivel, ctx?.propertyId ?? null) : [];
  const { data: confs } = await supabase.from("conferencias").select("id, tipo, aviso_foto_em, chaves_entregues_em, regime").eq("contrato_id", contratoId);
  // E1261 PR 1: a marca da conferência de entrada decide o texto da foto e o regime (a regra pura avisoFotoNaConferencia).
  const entrada = (confs ?? []).find((c) => c.tipo === "entrada") as { aviso_foto_em?: string | null } | undefined;
  const avisoFoto = avisoFotoNaConferencia({ chaveLigada: CAUCAO_PRAZOS_ATIVA, entrada: { existe: !!entrada, marca: entrada?.aviso_foto_em ?? null }, parte: ctx?.parte ?? null });
  if (!confs?.length) return { minhaParte: ctx?.parte ?? null, prazoEntradaEm, janelaEntradaEncerrada, prazoSaidaEm, janelaSaidaEncerrada, propertyId: ctx?.propertyId ?? null, conferencias: [], confortoAdicionais, avisoFoto };
  const ids = confs.map((c) => c.id as string);
  const [{ data: itens }, { data: respostas }, { data: laudos }, { data: conforto }] = await Promise.all([
    supabase.from("conferencia_itens").select("id, conferencia_id, parte, comodo, descricao, foto_path, criado_em, precisa_reparo, estado").in("conferencia_id", ids).order("criado_em"),
    supabase.from("conferencia_respostas").select("conferencia_id, parte, decisao, motivo, decidido_em").in("conferencia_id", ids),
    supabase.from("conferencia_laudos").select("conferencia_id, path, parte, criado_em").in("conferencia_id", ids),
    supabase.from("conferencia_conforto").select("conferencia_id, chave, confere, texto, foto_path, respondido_em").in("conferencia_id", ids),
  ]);
  // E640 (c): foto e laudo saem pelo link protegido (login, expira, sem download, marca com o nome de quem vê).
  const uidAtual = ctx?.uid ?? null;
  const assinar = async (path: string | null) => linkProtegidoDe(path, uidAtual);
  const conferencias = await Promise.all(
    confs.map(async (c) => {
      const rs = (respostas ?? []).filter((r) => r.conferencia_id === c.id) as unknown as (RespostaConferencia & { decidido_em: string })[];
      const laudo = (laudos ?? []).find((l) => l.conferencia_id === c.id);
      return {
        id: c.id as string,
        tipo: c.tipo as TipoConferencia,
        regime: regimeDaConferencia(c as { regime?: string | null }),
        estado: estadoConferencia(rs),
        itens: await Promise.all(
          (itens ?? [])
            .filter((i) => i.conferencia_id === c.id)
            .map(async (i) => ({ id: i.id as string, parte: i.parte as ParteConferencia, comodo: i.comodo as string, descricao: i.descricao as string, fotoUrl: await assinar((i.foto_path as string) ?? null), criadoEm: i.criado_em as string, precisaReparo: i.precisa_reparo === true, estado: (i.estado as string | null) ?? null })),
        ),
        respostas: rs.map((r) => ({ parte: r.parte, decisao: r.decisao, motivo: r.motivo, decididoEm: r.decidido_em })),
        laudo: laudo ? { url: await assinar(laudo.path as string), parte: laudo.parte as ParteConferencia, criadoEm: laudo.criado_em as string } : null,
        fonte: fonteDaConferencia(!!laudo),
        chavesEntreguesEm: c.tipo === "saida" ? (((c as { chaves_entregues_em?: string | null }).chaves_entregues_em as string | null) ?? null) : null,
        conforto: await Promise.all(
          ((conforto ?? []) as { conferencia_id: string; chave: string; confere: boolean; texto: string | null; foto_path: string | null; respondido_em: string }[])
            .filter((r) => r.conferencia_id === c.id)
            .map(async (r) => ({ chave: r.chave, confere: r.confere, texto: r.texto, fotoUrl: await assinar(r.foto_path), respondidoEm: r.respondido_em })),
        ),
      } satisfies ConferenciaView;
    }),
  );
  return { minhaParte: ctx?.parte ?? null, prazoEntradaEm, janelaEntradaEncerrada, prazoSaidaEm, janelaSaidaEncerrada, propertyId: ctx?.propertyId ?? null, conferencias, confortoAdicionais, avisoFoto };
}
