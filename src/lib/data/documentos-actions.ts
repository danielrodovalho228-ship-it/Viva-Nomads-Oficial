"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emitirTermoDevolucaoComRegistro } from "@/lib/fiscal/emitir";
import { ROTULO_TIPO, type TipoDocumento } from "@/lib/fiscal/documento";
import { regraDevolucao } from "@/lib/fiscal/devolucao";
import { componentesDoPagamento, parteDaColuna } from "@/lib/pagamento-componentes";
import { anulacaoDaLinha } from "@/lib/documentos-linha";
import { abrirChamado } from "@/lib/data/atendimento-actions";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import { linkDoComprovante } from "@/lib/protecao/servidor";
import {
  disputaAberta,
  fimDoPrazoDeResposta,
  fimDoPrazoDoAnexo,
  motivoValido,
  prazoDeRespostaTerminou,
  textoContestacaoAoDono,
  textoPedidoDoComprovante,
  textoRespostaTardia,
} from "@/lib/caucao/devolucao-maquina";
import { AVISOS_DOS_PRAZOS, contaDaCaucaoNosItens, gravarDevolucaoNosPrazos } from "@/lib/caucao/devolucao-nos-prazos";
import { devidoAgora } from "@/lib/caucao/devolucao-nos-itens";
import { regraDosItensDoDesconto, type ItemDaSaida, type ItemDoDesconto } from "@/lib/caucao/acerto-itens-e1248";
import { AVISOS_DO_MORADOR, enviarAvisoDoRegistro, enviarSemFalhar, confirmarPorFaltaDeResposta, ligarChamadoAoAcerto, mensagemDaContestacao, statusConfirmado, urlDoDono, valorDoAcerto, type Acerto } from "@/lib/caucao/devolucao-servidor";

/**
 * Documentos do contrato (recibos, comprovante e termo da caução) e a
 * DEVOLUÇÃO DA CAUÇÃO: o proprietário registra quanto devolveu (fora da
 * plataforma — ela nunca movimenta o valor), o inquilino confirma, e só então
 * sai o termo de devolução. A escrita em caucao_acertos é só pelo servidor
 * (0074), com o papel de cada um conferido aqui.
 */

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DocumentoView {
  id: string;
  tipo: TipoDocumento;
  rotulo: string;
  numero: string;
  valor: number;
  periodoInicio: string | null;
  periodoFim: string | null;
  criadoEm: string;
  /** E1250: anulado (0083/0182) pela DATA — o documento existiu e o PDF continua acessível, mas não vale mais. */
  anulada: boolean;
  /** E1250: o motivo, só para o texto do selo (null = sem motivo: o selo diz "Anulado"). */
  motivoAnulacao: string | null;
}

/** Pagamento confirmado pelo inquilino e o recibo dele (ou "em preparação" enquanto não sai). */
export interface ReciboView {
  pagamentoId: string;
  /** E1067 (fusão, ORDENS-DUET 1149 e 1194): a linha é o número, o TOTAL do registro e o período em datas. */
  tipo: string;
  /** O TOTAL do registro (valor + encargos), pela fonte única componentesDoPagamento — nunca só a coluna valor. */
  total: number;
  inicio: string | null;
  fim: string | null;
  /** E1233: o número do bloco (null no registro antigo, sem bloco) e a parte, lida da coluna (2+ = complementar). */
  bloco: number | null;
  parte: number;
  documentoId: string | null;
  numero: string | null;
  /** E1250: anulado pela DATA, no documento ou no pagamento (anulacaoDaLinha). */
  anulada: boolean;
  /** E1250: o motivo do lado com data (ex.: "registro em duplicidade"), só para o texto do selo; null = sem motivo. */
  motivoAnulacao: string | null;
  /** E1243: o número do chamado ABERTO que pede a anulação deste registro à Central (null = nenhum). */
  pedidoAnulacao?: string | null;
}

export interface AcertoView {
  id: string;
  caucaoTotal: number;
  valorDevolvido: number;
  dataDevolucao: string | null;
  meio: string | null;
  status: string;
  /** E1248: como foi confirmada (morador, falta_de_resposta, central); null nos acertos anteriores. */
  confirmacaoVia: string | null;
  /** E1248: o fim do prazo de resposta do morador (ISO), pela função do aviso; null sem a hora do aviso. */
  prazoRespostaAte: string | null;
  /** E1248: contestada depois do E1248 e sem decisão da Central. */
  disputaAberta: boolean;
  /** E1248: a equipe pediu o comprovante e ele ainda não chegou; o fim do prazo do anexo (ISO). */
  comprovantePedidoAte: string | null;
  /** E1248: há comprovante anexado. */
  temComprovante: boolean;
  /** E1248: o link assinado do comprovante para quem está a ver (o dono que enviou, ou o morador). */
  comprovanteUrl: string | null;
}

/** Documentos e acerto da caução de contratos em que a pessoa é parte (o RLS filtra). */
const NOTA_DO_PEDIDO = /^\[anulacao\] pagamento=([0-9a-f-]{36})$/i;
const CHAMADO_FECHADO = new Set(["resolvido", "encerrado"]);

/**
 * E1243: os chamados ABERTOS que pedem a anulação de um registro destes contratos (o contexto do contrato e a nota do
 * SISTEMA "[anulacao] pagamento=<id>", gravada na abertura do pedido) → pagamento → número do chamado. Só o servidor lê
 * as notas internas; os registros a que a linha se junta são os que a sessão da pessoa leu. Falha: nenhuma linha.
 */
async function pedidosDeAnulacaoAbertos(contratoIds: string[]): Promise<Map<string, string>> {
  const pedidos = new Map<string, string>();
  const admin = createAdminClient();
  if (!admin || contratoIds.length === 0) return pedidos;
  const { data: chs, error } = await admin.from("chamados").select("id, numero_publico, status, contexto_id").eq("contexto_tipo", "contrato").in("contexto_id", contratoIds);
  const abertos = ((chs ?? []) as { id: string; numero_publico: string; status: string }[]).filter((c) => !CHAMADO_FECHADO.has(String(c.status)));
  if (error || abertos.length === 0) return pedidos;
  const { data: notas, error: eNotas } = await admin
    .from("chamado_mensagens")
    .select("chamado_id, corpo")
    .in("chamado_id", abertos.map((c) => c.id))
    .eq("autor", "sistema")
    .eq("interno", true);
  if (eNotas) return pedidos;
  const numero = new Map(abertos.map((c) => [c.id, String(c.numero_publico)]));
  for (const n of (notas ?? []) as { chamado_id: string; corpo: string }[]) {
    const pg = NOTA_DO_PEDIDO.exec(String(n.corpo ?? "").trim())?.[1]?.toLowerCase();
    const num = numero.get(n.chamado_id);
    if (pg && num) pedidos.set(pg, num);
  }
  return pedidos;
}

/** E1250: a decisão (pela data) e o motivo do selo, nos dois campos das linhas. */
const anulacaoNaVista = (a: { anulada: boolean; motivo: string | null }) => ({ anulada: a.anulada, motivoAnulacao: a.motivo });

export async function documentosDosContratos(
  contratoIds: string[],
): Promise<Record<string, { documentos: DocumentoView[]; recibos: ReciboView[]; acerto: AcertoView | null; caucaoConfirmada: number; /** §39(3): os itens da vistoria de saída (null: a leitura falhou). */ itensDaSaida: ItemDaSaida[] | null; falhou?: true }>> {
  const supabase = await createClient();
  const ids = contratoIds.filter((id) => UUID_RE.test(id));
  const vazio = Object.fromEntries(ids.map((id) => [id, { documentos: [] as DocumentoView[], recibos: [] as ReciboView[], acerto: null as AcertoView | null, caucaoConfirmada: 0, itensDaSaida: [] as ItemDaSaida[] | null }]));
  if (!supabase || ids.length === 0) return vazio;
  const [{ data: docs, error: eDocs }, { data: acertos, error: eAcertos }, { data: caucoes, error: eCaucoes }, { data: confirmados, error: eConfirmados }] = await Promise.all([
    supabase.from("documentos_fiscais").select("id, tipo, numero, valor, periodo_inicio, periodo_fim, criado_em, contrato_id, pagamento_id, anulado_em, anulado_motivo").in("contrato_id", ids).order("criado_em", { ascending: false }),
    supabase
      .from("caucao_acertos")
      .select("id, contrato_id, caucao_total, valor_devolvido, data_devolucao, meio, status, created_at, aviso_em, confirmacao_via, contestado_em, central_decisao, comprovante_path, comprovante_pedido_em, comprovante_anexado_em")
      .in("contrato_id", ids)
      .order("created_at", { ascending: false }),
    supabase.from("pagamentos_bloco").select("contrato_id, valor").in("contrato_id", ids).eq("tipo", "caucao").eq("confirmado_pelo_inquilino", true).is("anulado_em", null),
    supabase
      .from("pagamentos_bloco")
      .select("id, contrato_id, tipo, parte, valor, encargos, data_pagamento, anulado_em, anulado_motivo, contrato_blocos(numero_bloco, meses, inicio, fim)")
      .in("contrato_id", ids)
      .eq("confirmado_pelo_inquilino", true)
      .order("data_pagamento", { ascending: true }),
  ]);
  // Estados vazios: qualquer leitura que falhe marca o contrato — a tela avisa e não mostra "sem documentos", caução 0
  // nem o formulário da devolução como se nada tivesse sido registrado.
  if (eDocs || eAcertos || eCaucoes || eConfirmados) {
    return Object.fromEntries(ids.map((id) => [id, { ...vazio[id], falhou: true as const }]));
  }
  // Recibo de cada pagamento confirmado: o documento quando já saiu; senão "Recibo em preparação" (jornada de
  // assinatura, 19/10 — antes a tela prometia o envio e o recibo nunca saía).
  const docDoPagamento = new Map(((docs ?? []) as Record<string, unknown>[]).filter((d) => d.pagamento_id).map((d) => [String(d.pagamento_id), d]));
  for (const pg of (confirmados ?? []) as Record<string, unknown>[]) {
    const alvo = vazio[pg.contrato_id as string];
    if (!alvo) continue;
    const b = pg.contrato_blocos as { numero_bloco?: number | null; meses?: number | null; inicio?: string | null; fim?: string | null } | null;
    const doc = docDoPagamento.get(String(pg.id));
    alvo.recibos.push({
      pagamentoId: String(pg.id),
      tipo: String(pg.tipo ?? "aluguel"),
      total: componentesDoPagamento({ valor: Number(pg.valor), encargos: String(pg.tipo ?? "aluguel") === "caucao" ? [] : pg.encargos }).total,
      inicio: b?.inicio ?? null,
      fim: b?.fim ?? null,
      bloco: b?.numero_bloco ? Number(b.numero_bloco) : null,
      parte: parteDaColuna(pg.parte),
      documentoId: doc ? String(doc.id) : null,
      numero: doc ? String(doc.numero) : null,
      ...anulacaoNaVista(
        anulacaoDaLinha({
          documento: doc ? { anuladoEm: doc.anulado_em as string | null, motivo: doc.anulado_motivo as string | null } : null,
          pagamento: { anuladoEm: pg.anulado_em as string | null, motivo: pg.anulado_motivo as string | null },
        }),
      ),
    });
  }
  // E1243 (ORDENS-DUET 1213 e 1216): o pedido de anulação à Central continua visível enquanto o chamado está aberto.
  const pedidos = await pedidosDeAnulacaoAbertos(ids);
  for (const alvo of Object.values(vazio)) for (const r of alvo.recibos) r.pedidoAnulacao = pedidos.get(r.pagamentoId) ?? null;
  for (const d of docs ?? []) {
    const alvo = vazio[d.contrato_id as string];
    if (!alvo || d.pagamento_id) continue; // o recibo de um pagamento aparece na lista de recibos
    alvo.documentos.push({
      id: d.id as string,
      tipo: d.tipo as TipoDocumento,
      rotulo: ROTULO_TIPO[d.tipo as TipoDocumento] ?? String(d.tipo),
      numero: d.numero as string,
      valor: Number(d.valor),
      periodoInicio: (d.periodo_inicio as string) ?? null,
      periodoFim: (d.periodo_fim as string) ?? null,
      criadoEm: d.criado_em as string,
      ...anulacaoNaVista(anulacaoDaLinha({ documento: { anuladoEm: d.anulado_em as string | null, motivo: d.anulado_motivo as string | null } })),
    });
  }
  // E1248: o link do comprovante é de quem está a ver; a rota confere de novo quem o pode ler.
  const quemVe = (acertos ?? []).some((a) => a.comprovante_path) ? ((await supabase.auth.getUser()).data.user?.id ?? null) : null;
  for (const a of acertos ?? []) {
    const alvo = vazio[a.contrato_id as string];
    if (!alvo || alvo.acerto) continue; // o mais recente
    const pedidoEm = (a.comprovante_pedido_em as string | null) ?? null;
    alvo.acerto = {
      id: a.id as string,
      caucaoTotal: Number(a.caucao_total),
      valorDevolvido: Number(a.valor_devolvido ?? 0),
      dataDevolucao: (a.data_devolucao as string) ?? null,
      meio: (a.meio as string) ?? null,
      status: a.status as string,
      confirmacaoVia: (a.confirmacao_via as string | null) ?? null,
      prazoRespostaAte: a.aviso_em ? fimDoPrazoDeResposta(a.aviso_em as string).toISOString() : null,
      disputaAberta: disputaAberta({ status: a.status as string, contestado_em: a.contestado_em as string | null, central_decisao: a.central_decisao as string | null }),
      comprovantePedidoAte: pedidoEm && !a.comprovante_anexado_em ? fimDoPrazoDoAnexo(pedidoEm).toISOString() : null,
      temComprovante: !!a.comprovante_path,
      comprovanteUrl: linkDoComprovante((a.comprovante_path as string | null) ?? null, quemVe),
    };
  }
  for (const c of caucoes ?? []) {
    const alvo = vazio[c.contrato_id as string];
    if (alvo) alvo.caucaoConfirmada = Math.round((alvo.caucaoConfirmada + Number(c.valor)) * 100) / 100;
  }
  // §39(3): os itens da vistoria de saída, para o dono apontar cada desconto a um deles. Leitura falhou → null em todos
  // (o formulário não deixa registrar desconto sem os ver).
  const { data: saidas, error: eSaidas } = await supabase.from("conferencias").select("contrato_id, conferencia_itens(id, comodo, descricao, foto_path, criado_em)").in("contrato_id", ids).eq("tipo", "saida");
  for (const alvo of Object.values(vazio)) alvo.itensDaSaida = eSaidas ? null : [];
  if (!eSaidas) {
    for (const f of (saidas ?? []) as unknown as { contrato_id: string; conferencia_itens: { id: string; comodo: string; descricao: string; foto_path: string | null; criado_em: string }[] | null }[]) {
      const alvo = vazio[f.contrato_id];
      if (!alvo) continue;
      alvo.itensDaSaida = (f.conferencia_itens ?? [])
        .slice()
        .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))
        .map((i) => ({ id: i.id, comodo: i.comodo, descricao: i.descricao, temFoto: !!i.foto_path }));
    }
  }
  return vazio;
}

/** Contrato + papel da pessoa (dono do imóvel ou inquilino). */
async function papelNoContrato(contratoId: string): Promise<{ admin: NonNullable<ReturnType<typeof createAdminClient>>; userId: string; papel: "dono" | "inquilino" | null; status: string } | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin || !UUID_RE.test(contratoId)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: c } = await admin.from("contratos").select("id, status, tenant_id, properties!inner(owner_id)").eq("id", contratoId).maybeSingle();
  if (!c) return null;
  const dono = (c.properties as unknown as { owner_id: string }).owner_id;
  return { admin, userId: user.id, papel: dono === user.id ? "dono" : c.tenant_id === user.id ? "inquilino" : null, status: c.status as string };
}

/** O PROPRIETÁRIO registra a devolução da caução (fora da plataforma). */
export async function registrarDevolucaoCaucao(input: { contratoId: string; valorDevolvido: number; dataDevolucao: string; meio: string; /** §39(3): na máquina da E1248, cada desconto aponta para um item da vistoria de saída. */ itens?: ItemDoDesconto[] }): Promise<Res<{ id: string }>> {
  const ctx = await papelNoContrato(input.contratoId);
  if (!ctx) return { ok: false, error: "Contrato não encontrado." };
  if (ctx.papel !== "dono") return { ok: false, error: "Só o proprietário registra a devolução." };
  const { admin } = ctx;
  const [{ data: caucoes, error: erroCaucoes }, { data: abertos, error: erroAbertos }] = await Promise.all([
    admin.from("pagamentos_bloco").select("valor").eq("contrato_id", input.contratoId).eq("tipo", "caucao").eq("confirmado_pelo_inquilino", true).is("anulado_em", null),
    admin.from("caucao_acertos").select("id, status").eq("contrato_id", input.contratoId).in("status", ["aguardando_confirmacao", "devolvida_integral", "desconto_confirmado"]),
  ]);
  // Leitura falhou → nada é gravado: caução zerada ou um segundo acerto em aberto sairiam de uma lista vazia por erro.
  if (erroCaucoes || erroAbertos) return { ok: false, error: "Não foi possível registrar agora. Tente de novo." };
  // E1248 (decisão 6, ORDEM-1318): com a disputa aberta — contestada depois do E1248 e sem decisão da Central — o dono
  // não registra outra devolução; depois de um "não vale", pode (é assim que corrige). Leitura falhou → nada é gravado.
  const { data: emDisputa, error: erroDisputa } = await admin
    .from("caucao_acertos")
    .select("id")
    .eq("contrato_id", input.contratoId)
    .eq("status", "desconto_contestado")
    .not("contestado_em", "is", null)
    .is("central_decisao", null);
  if (erroDisputa) return { ok: false, error: "Não foi possível registrar agora. Tente de novo." };
  if ((emDisputa ?? []).length > 0) return { ok: false, error: MSG_DISPUTA_ABERTA };
  const caucaoTotal = Math.round((caucoes ?? []).reduce((s, c) => s + Number(c.valor), 0) * 100) / 100;
  // E1261 PR 3 (ORDEM-1399): no regime dos itens, outra devolução enquanto a soma confirmada não chega ao valor devido.
  let conta: Awaited<ReturnType<typeof contaDaCaucaoNosItens>>;
  try {
    conta = await contaDaCaucaoNosItens(admin, input.contratoId);
  } catch {
    return { ok: false, error: "Não foi possível registrar agora. Tente de novo." };
  }
  const regra = regraDevolucao({
    statusContrato: ctx.status,
    caucaoTotal,
    valorDevolvido: input.valorDevolvido,
    dataDevolucao: input.dataDevolucao,
    meio: input.meio,
    jaTemAcerto: (abertos ?? []).length > 0,
    regimeDosItens: conta ? (() => {
      // E1261 PR 4 (lote 36, 1): o valor é o devido agora, inteiro — o servidor calcula-o; com zero, o motivo (lote 37).
      const d = devidoAgora({ caucao: conta.caucao, itens: conta.itens, fim: conta.fim, total: conta.total });
      return { aguardando: conta.aguardando, devolvida: conta.devolvida, devido: d.valor, motivo: d.motivo };
    })() : null,
  });
  if (!regra.ok) return { ok: false, error: regra.error };
  // §39(3): fora do regime dos itens (a chave dos prazos desligada), a devolução com desconto aponta cada valor para um item
  // da vistoria de saída; desconto sem item é recusado. O acerto e os itens gravam-se juntos (0423); a integral, como antes.
  if (!conta && (regra.tipo === "desconto" || (input.itens ?? []).length > 0)) {
    const saida = await itensDaVistoriaDeSaida(admin, input.contratoId);
    if (!saida) return { ok: false, error: "Não foi possível registrar agora. Tente de novo." };
    const r = regraDosItensDoDesconto({ caucaoTotal, valor: regra.valor, itens: input.itens, itensDaSaida: saida });
    if (!r.ok) return { ok: false, error: r.error };
    const { data: id, error: erroRpc } = await admin.rpc("registrar_devolucao_com_itens_e1248", {
      p_contrato: input.contratoId,
      p_caucao: caucaoTotal,
      p_valor: regra.valor,
      p_data: input.dataDevolucao,
      p_meio: input.meio,
      p_registrado_por: ctx.userId,
      p_itens: r.itens.map((i) => ({ item_id: i.itemId, valor: i.valor })),
    });
    if (erroRpc || !id) return { ok: false, error: "Não foi possível registrar agora." };
    return depoisDoRegistro(admin, { id: id as string, contratoId: input.contratoId, valor: regra.valor, dataDevolucao: input.dataDevolucao, donoId: ctx.userId });
  }
  const { data, error } = await admin
    .from("caucao_acertos")
    .insert({
      contrato_id: input.contratoId,
      tipo: regra.tipo,
      caucao_total: caucaoTotal,
      valor_devolvido: regra.valor,
      data_devolucao: input.dataDevolucao,
      meio: input.meio,
      status: "aguardando_confirmacao",
      registrado_por: ctx.userId,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Não foi possível registrar agora." };
  return depoisDoRegistro(admin, { id: data.id as string, contratoId: input.contratoId, valor: regra.valor, dataDevolucao: input.dataDevolucao, donoId: ctx.userId });
}

/** §39(3): os itens da vistoria de saída do contrato (sem vistoria, nenhum). Leitura falhou → null (nada é gravado). */
async function itensDaVistoriaDeSaida(admin: NonNullable<ReturnType<typeof createAdminClient>>, contratoId: string): Promise<{ id: string; comodo: string; descricao: string; temFoto: boolean }[] | null> {
  const { data: conf, error } = await admin.from("conferencias").select("id").eq("contrato_id", contratoId).eq("tipo", "saida").maybeSingle();
  if (error) return null;
  if (!conf) return [];
  const { data: itens, error: erroItens } = await admin.from("conferencia_itens").select("id, comodo, descricao, foto_path").eq("conferencia_id", conf.id);
  if (erroItens) return null;
  return ((itens ?? []) as { id: string; comodo: string; descricao: string; foto_path: string | null }[]).map((i) => ({ id: i.id, comodo: i.comodo, descricao: i.descricao, temFoto: !!i.foto_path }));
}

/** O que segue a gravação do registro, com ou sem itens. */
async function depoisDoRegistro(admin: NonNullable<ReturnType<typeof createAdminClient>>, p: { id: string; contratoId: string; valor: number; dataDevolucao: string; donoId: string }): Promise<Res<{ id: string }>> {
  // E1248 (2.2): o aviso ao morador sai DEPOIS de a gravação dar certo; o acerto guarda a hora em que ele saiu, e os 5
  // dias contam dela. Se o envio falhar, a hora fica vazia (sem aviso, a falta de resposta nunca confirma, M4) e a rotina
  // de hora a hora volta a enviá-lo (ORDEM-DUET 1359, correção 1).
  try {
    await enviarAvisoDoRegistro(admin, { id: p.id, contrato_id: p.contratoId, valor_devolvido: p.valor, data_devolucao: p.dataDevolucao });
  } catch (e) {
    console.error("[devolucao-caucao] o aviso do registro não saiu; a rotina tenta de novo:", e instanceof Error ? e.message : e);
  }
  // E1247 passo 2, PR 3 (ORDEM-DUET 1372, decisão 2): o dono fez a ação que os avisos dele pedem — saem a devolução
  // devida e o atraso DELE. A pendência e o bloqueio dos anúncios ficam até à confirmação.
  await resolverAvisosDaReferencia(admin, { eventos: AVISOS_DOS_PRAZOS, refId: p.contratoId, usuarioId: p.donoId });
  return { ok: true, id: p.id };
}

/** E1248 (texto aprovado, ORDEM-DUET 1359): a recusa do registro com a disputa aberta. */
const MSG_DISPUTA_ABERTA = "A devolução anterior foi contestada pelo morador e a equipe da Viva está analisando. Você poderá registrar outra devolução depois da decisão.";
/** E1248 (texto aprovado, ORDEM-DUET 1359; decisão 12 da ESPEC): a recusa da contestação sem motivo. */
const MSG_MOTIVO_DA_CONTESTACAO = "Escreva o motivo da contestação (pelo menos 5 letras): ele vai para a equipe da Viva.";


/**
 * O INQUILINO confirma (ou contesta) a devolução. Confirmada → termo em PDF às duas partes.
 * E1248: a contestação exige o motivo (5 letras ou mais) e abre o item na Central; a resposta depois do fim do prazo é
 * recusada, e a própria ação grava a confirmação por falta de resposta, com a hora do fim do prazo (M22, M23).
 */
export async function responderDevolucaoCaucao(acertoId: string, resposta: "confirmar" | "contestar", motivo?: string): Promise<Res> {
  const admin = createAdminClient();
  if (!admin || !UUID_RE.test(acertoId)) return { ok: false, error: "Devolução não encontrada." };
  const { data: a, error: erroAcerto } = await admin
    .from("caucao_acertos")
    .select("id, contrato_id, tipo, status, caucao_total, valor_devolvido, data_devolucao, meio, created_at, aviso_em, confirmacao_via, comprovante_path")
    .eq("id", acertoId)
    .maybeSingle();
  if (erroAcerto) return { ok: false, error: "Não foi possível registrar agora. Tente de novo." };
  if (!a) return { ok: false, error: "Devolução não encontrada." };
  const ctx = await papelNoContrato(a.contrato_id as string);
  if (!ctx || ctx.papel !== "inquilino") return { ok: false, error: "Só o inquilino confirma a devolução." };
  const avisoEm = (a.aviso_em as string | null) ?? null;
  if (a.status !== "aguardando_confirmacao") {
    if (a.confirmacao_via === "falta_de_resposta" && avisoEm) return { ok: false, error: textoRespostaTardia({ avisoEm }) };
    return { ok: false, error: "Esta devolução já foi respondida." };
  }
  const agora = new Date();
  // O prazo terminou (no instante exato do fim, já terminou): a resposta não vale; quem chega primeiro grava a
  // confirmação por falta de resposta — aqui, a própria ação —, sempre com a hora do fim do prazo.
  if (avisoEm && prazoDeRespostaTerminou(avisoEm, agora)) {
    await confirmarPorFaltaDeResposta(admin, acertoId, agora);
    return { ok: false, error: textoRespostaTardia({ avisoEm }) };
  }
  const motivoLimpo = resposta === "contestar" ? motivoValido(motivo) : null;
  if (resposta === "contestar" && !motivoLimpo) return { ok: false, error: MSG_MOTIVO_DA_CONTESTACAO };
  const status = resposta === "contestar" ? "desconto_contestado" : statusConfirmado(a.tipo as string);
  const semComprovante = !a.comprovante_path;
  const mudanca =
    resposta === "confirmar"
      ? { status, confirmado_em: agora.toISOString(), confirmacao_via: "morador" }
      : { status, confirmado_em: null, contestado_em: agora.toISOString(), contestacao_motivo: motivoLimpo, ...(semComprovante ? { comprovante_pedido_em: agora.toISOString() } : {}) };
  const { data: mudou, error } = await admin
    .from("caucao_acertos")
    .update(mudanca)
    .eq("id", acertoId)
    .eq("status", "aguardando_confirmacao")
    .select("id");
  if (error) return { ok: false, error: "Não foi possível registrar agora." };
  // Duas respostas ao mesmo tempo: só a que mudou o status emite o termo (nunca dois termos da mesma devolução).
  if (!mudou?.length) return { ok: false, error: "Esta devolução já foi respondida." };
  // O morador respondeu: o aviso e o lembrete dele saem de tudo (M18).
  // E1247 passo 2, PR 3: e o aviso da devolução devida dele (K3, K6).
  await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DO_MORADOR, "caucao_devolucao_devida"], refId: a.contrato_id as string, usuarioId: ctx.userId }).catch(() => undefined);
  if (resposta === "confirmar") {
    // E1248 PR 2: a devolução chega aos prazos com a hora do clique (a que ficou no acerto); espera-se.
    await gravarDevolucaoNosPrazos(admin, { contratoId: a.contrato_id as string, devolvidaEm: agora.toISOString() });
    after(() => emitirTermoDevolucaoComRegistro(acertoId));
    return { ok: true };
  }
  await abrirDisputa(admin, a as unknown as Acerto, { motivo: motivoLimpo!, contestadoEm: agora, pedidoEm: semComprovante ? agora : null });
  return { ok: true };
}

/**
 * E1248 (2.4 e 2.7): a contestação abre o item na Central, no molde do E1229 — o chamado nasce na sessão do morador,
 * na fila da caução, com o contrato no contexto, o valor, o motivo e as datas; uma nota do SISTEMA guarda qual acerto
 * é. O dono é avisado (texto 2); sem comprovante, recebe o pedido, e o prazo da decisão só começa no fim do prazo do
 * anexo (o anexo recalcula-o, a contar da hora dele).
 */
async function abrirDisputa(admin: NonNullable<ReturnType<typeof createAdminClient>>, a: Acerto, p: { motivo: string; contestadoEm: Date; pedidoEm: Date | null }): Promise<void> {
  const valor = valorDoAcerto(a);
  const { assunto, mensagem } = mensagemDaContestacao(a, p);
  const r = await abrirChamado({ categoria: "caucao", assunto, mensagem, contextoTipo: "contrato", contextoId: a.contrato_id, pedePessoa: true });
  const { data: ch } = r.ok ? await admin.from("chamados").select("id, prioridade").eq("numero_publico", r.numero).maybeSingle() : { data: null };
  // O chamado liga-se sem duplicar; se não abriu, a contestação fica gravada, a Central vê-a pela linha calculada e a
  // rotina de hora a hora abre-o (ORDEM-DUET 1359, correção 2).
  if (ch?.id) await ligarChamadoAoAcerto(admin, { id: a.id, comprovante_pedido_em: p.pedidoEm?.toISOString() ?? null, comprovante_anexado_em: null }, { id: ch.id as string, prioridade: ch.prioridade as string | null });
  else console.error("[devolucao-caucao] o chamado da contestação não abriu; a rotina tenta de novo:", a.id);
  const dono = (await admin.from("contratos").select("properties!inner(owner_id)").eq("id", a.contrato_id).maybeSingle()).data as { properties?: { owner_id?: string | null } } | null;
  const donoId = dono?.properties?.owner_id ?? null;
  await enviarSemFalhar(admin, { evento: "caucao_devolucao_contestada", userId: donoId, papel: "dono", contratoId: a.contrato_id, url: urlDoDono(a.contrato_id), texto: textoContestacaoAoDono({ valor, motivo: p.motivo }), cta: "Ver a caução" });
  if (p.pedidoEm) await enviarSemFalhar(admin, { evento: "caucao_comprovante_pedido", userId: donoId, papel: "dono", contratoId: a.contrato_id, url: urlDoDono(a.contrato_id), texto: textoPedidoDoComprovante({ meio: a.meio, valor, pedidoEm: p.pedidoEm }), cta: "Anexar o comprovante" });
}
