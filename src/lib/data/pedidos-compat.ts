/**
 * Pedido de Moradia × imóveis — avisos e dados de tela (SERVER-ONLY, sem
 * "use server": chamado pelas server actions e pela rota do resumo diário).
 *
 * A regra de compatibilidade é a função do banco `compatibilidade_pedidos`
 * (0064), chamada só pelo cliente de serviço. Aqui:
 *  • aviso SÓ para o dono com imóvel compatível (E1415: a porta de avisosDoPedido — orçamento a 100% pelo total do
 *    cartão, o dono com os avisos de pedidos desligados fora), LISTANDO todos os imóveis dele que combinam (2374);
 *  • 1 aviso por pedido por dono (único no banco). O sino (a lista de Notificações) é na hora; o e-mail entra na fila
 *    dos proativos (E264-B): cartão do pedido, no máximo 1 e-mail de sugestões por dia e 3 por semana por pessoa, e o
 *    que passar do teto sai agrupado no próximo envio (o resumo); respeita a conta pausada e a categoria desligada
 *    (o interruptor do e-mail decide-se no notify() da fila — E1161);
 *  • tudo registrado em pedido_avisos (números do admin).
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { contaPausada } from "@/lib/notifications/preferencias";
import { notify } from "@/lib/notifications";
import { avisosDoPedido, textoDoAviso, type AvisoAoDono } from "@/lib/pedidos/aviso-dono";
import { contarCompativeisAgora } from "@/lib/pedidos/lista-nova";
import { totalMesDaLinha } from "@/lib/precos";
import { categoriaDoEvento } from "@/config/matriz-notificacoes";
import { chegaAosDonos, faltaConfirmar, type ChaveSms, type SituacaoContato } from "@/lib/pedidos/confirmacao";
import { lerChaveSms } from "@/lib/data/chave-sms";
import {
  imoveisParaTela,
  sugestaoAjuste,
  type ImovelCompativel,
  type ParCompat,
} from "@/lib/pedidos/compatibilidade";
import { despacharProativos, despacharTodosProativos, enfileirarProativo } from "@/lib/notifications/proativos-servidor";
import { enfileirarAvisoDoAnuncio } from "@/lib/notifications/aviso-do-anuncio-servidor";
import { contarAvisos, MOTIVO_CONTA_PAUSADA, type LinhaDoAviso } from "@/lib/data/avisos-pedido-estado";
import { contarAlertasBusca, type LinhaDoAlertaBusca } from "@/lib/data/alertas-busca-estado";
import { todasAsPaginas } from "@/lib/admin/paginas";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

interface PedidoResumo {
  id: string;
  inquilino_id: string;
  criado_em: string;
  cidade: string;
  uf: string | null;
  data_inicio: string;
  prazo_meses: number;
  qtd_ocupantes: number;
  orcamento_mensal: number;
  motivo: string;
  pets: boolean | null;
  criancas: boolean | null;
}

/** Linhas da função do banco (números normalizados). [] em erro. */
export async function paresCompat(
  admin: Admin,
  filtro: { pedido?: string; imovel?: string; dono?: string }
): Promise<ParCompat[]> {
  const { data, error } = await admin.rpc("compatibilidade_pedidos", {
    p_pedido: filtro.pedido ?? null,
    p_imovel: filtro.imovel ?? null,
    p_dono: filtro.dono ?? null,
  });
  if (error) {
    console.error("[compatibilidade] falha:", error.message);
    return [];
  }
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    pedido_id: r.pedido_id as string,
    imovel_id: r.imovel_id as string,
    dono_id: r.dono_id as string,
    titulo: (r.titulo as string) || "Seu imóvel",
    situacao: r.situacao as ParCompat["situacao"],
    nota: Number(r.nota) || 0,
    motivo: (r.motivo as string | null) ?? null,
    total_mensal: Number(r.total_mensal) || 0,
    orcamento: Number(r.orcamento) || 0,
    vagas: r.vagas == null ? null : Number(r.vagas),
    ocupantes: Number(r.ocupantes) || 0,
    prazo_dias: Number(r.prazo_dias) || 0,
    min_dias: Number(r.min_dias) || 0,
    max_dias: Number(r.max_dias) || 0,
    entrada: String(r.entrada ?? ""),
    disponivel_desde: (r.disponivel_desde as string | null) ?? null,
  }));
}

/**
 * §30 (19/12): «N imóveis compatíveis agora» na lista dos Pedidos. Conta, na hora, os imóveis que combinam com cada
 * pedido (a mesma função do banco e a mesma regra do aviso aos donos). Só do servidor: a página passa os ids dos pedidos
 * da própria pessoa (getMeusPedidos). O pedido cuja leitura falha fica fora do mapa (a tela usa o número guardado),
 * nunca vira zero.
 */
export async function compativeisAgoraDosPedidos(ids: readonly string[]): Promise<Map<string, number>> {
  const agora = new Map<string, number>();
  const admin = createAdminClient();
  if (!admin || ids.length === 0) return agora;
  const leituras = await Promise.all(
    ids.map(async (id) => ({ id, ...(await admin.rpc("compatibilidade_pedidos", { p_pedido: id, p_imovel: null, p_dono: null })) })),
  );
  for (const { id, data, error } of leituras) {
    if (error) continue;
    agora.set(id, contarCompativeisAgora(((data ?? []) as { situacao: string }[])));
  }
  return agora;
}

async function carregarPedido(admin: Admin, pedidoId: string): Promise<PedidoResumo | null> {
  const { data } = await admin
    .from("pedidos_moradia")
    .select("id, inquilino_id, criado_em, cidade, uf, data_inicio, prazo_meses, qtd_ocupantes, orcamento_mensal, motivo, pets, criancas")
    .eq("id", pedidoId)
    .maybeSingle();
  return (data as PedidoResumo | null) ?? null;
}

/** E-mail e telefone do inquilino (servidor). Falha fechada: na dúvida, nada confirmado. */
export async function situacaoDoInquilino(admin: Admin, inquilinoId: string): Promise<SituacaoContato> {
  try {
    const [{ data: u }, { data: tv }] = await Promise.all([
      admin.auth.admin.getUserById(inquilinoId),
      admin.from("telefone_verificacao").select("verificado_em").eq("user_id", inquilinoId).maybeSingle(),
    ]);
    return {
      emailConfirmadoEm: u?.user?.email_confirmed_at,
      telefoneConfirmadoEm: u?.user?.phone_confirmed_at,
      telefoneVerificadoEm: (tv?.verificado_em as string | null) ?? null,
    };
  } catch {
    return { emailConfirmadoEm: null, telefoneConfirmadoEm: null, telefoneVerificadoEm: null };
  }
}

/** O pedido chega aos donos agora? A mesma regra do mural (pedido_visivel_para_donos, 0184), com a chave SMS_ATIVO. */
async function pedidoChegaAosDonos(admin: Admin, pedido: PedidoResumo, sms: ChaveSms): Promise<boolean> {
  return chegaAosDonos(await situacaoDoInquilino(admin, pedido.inquilino_id), sms, pedido.criado_em, new Date());
}

/**
 * Aviso ao DONO de um imóvel compatível (1 por pedido por dono): o sino na hora e o e-mail no resumo diário (ou
 * nenhum, sem e-mail ou com a conta pausada). Registra em pedido_avisos.
 */
async function avisarDono(admin: Admin, pedido: PedidoResumo, aviso: AvisoAoDono): Promise<"resumo" | "nenhum" | "ja_avisado"> {
  const par = { dono_id: aviso.dono_id, imovel_id: aviso.imoveis[0].imovel_id, nota: aviso.imoveis[0].nota };
  const { data: perfil, error: erroPerfil } = await admin
    .from("profiles")
    .select("email, full_name, pausada_em")
    .eq("id", par.dono_id)
    .maybeSingle();
  // Leitura falha não vira "sem e-mail": a linha de pedido_avisos é única por (pedido, dono) e gravaria para sempre
  // canal "nenhum". Sem gravar, o próximo aviso deste pedido ao dono ainda pode sair.
  if (erroPerfil) return "nenhum";

  let canal: "resumo" | "nenhum" = "resumo";
  let motivoNaoEnvio: string | null = null;
  if (!perfil?.email) {
    canal = "nenhum";
    motivoNaoEnvio = "sem_email";
  } else if (contaPausada(perfil as { pausada_em: string | null })) {
    // E1307 (ORDEM-DUET-1828): a pausa tem o seu motivo; "notificacoes_desligadas" é o corte do interruptor do e-mail.
    canal = "nenhum";
    motivoNaoEnvio = MOTIVO_CONTA_PAUSADA;
  } else {
    // E264-B: o e-mail vai pela fila dos proativos (teto por pessoa; o excedente sai agrupado); o sino é na hora.
    canal = "resumo";
    motivoNaoEnvio = "resumo_diario";
  }

  const { error } = await admin
    .from("pedido_avisos")
    .insert({
      pedido_id: pedido.id,
      dono_id: par.dono_id,
      imovel_id: par.imovel_id,
      nota: par.nota,
      canal,
      motivo_nao_envio: motivoNaoEnvio,
    });
  if (error) return error.code === "23505" ? "ja_avisado" : "nenhum";

  // Sino na hora: push (quando o app está instalado) e a lista de Notificações (lida de pedido_avisos).
  // E1415 (2374): o sino diz todos os imóveis do dono que combinam (até 3 e "e mais N").
  const imoveis = aviso.imoveis.map((i) => i.imovel_id);
  await notify({
    event: "pedido_compativel",
    userId: par.dono_id,
    pushUrl: "/dashboard/pedidos-cidade",
    textoAviso: textoDoAviso(aviso.imoveis.map((i) => i.titulo)),
  }).catch(() => null);
  if (canal === "resumo") {
    await enfileirarProativo(admin, { usuarioId: par.dono_id, evento: "pedido_compativel", refId: pedido.id, extra: { imovel_id: par.imovel_id, imoveis } });
    await despacharProativos(admin, par.dono_id);
  }

  return canal;
}

/**
 * E1415 — a porta do aviso, lida do banco: o total por mês do CARTÃO de cada imóvel (totalMesDaLinha, com a limpeza
 * durante a estadia) e os donos com a categoria dos avisos de pedidos desligada. Falha fechada: sem o total lido, o
 * imóvel não avisa; sem o perfil lido, o dono não é avisado agora (sem linha em pedido_avisos, um próximo disparo pode).
 */
export async function lerPortaDoAviso(admin: Admin, pares: readonly ParCompat[]): Promise<{ totalDoCartao: Map<string, number>; donosDesligados: Set<string> }> {
  const imoveis = [...new Set(pares.map((p) => p.imovel_id))];
  const donos = [...new Set(pares.map((p) => p.dono_id))];
  const totalDoCartao = new Map<string, number>();
  const donosDesligados = new Set<string>();
  if (!imoveis.length) return { totalDoCartao, donosDesligados };
  const [{ data: linhas, error: e1 }, { data: perfis, error: e2 }] = await Promise.all([
    admin.from("properties").select("id, monthly_price, condo_fee, utilities_mode, utilities_estimate, limpeza_estadia").in("id", imoveis),
    admin.from("profiles").select("id, notif_categorias_desligadas").in("id", donos),
  ]);
  if (!e1) for (const l of (linhas ?? []) as ({ id: string } & Parameters<typeof totalMesDaLinha>[0])[]) totalDoCartao.set(l.id, totalMesDaLinha(l));
  const categoria = categoriaDoEvento("pedido_compativel");
  if (e2) for (const d of donos) donosDesligados.add(d);
  else
    for (const p of (perfis ?? []) as { id: string; notif_categorias_desligadas: string[] | null }[])
      if ((p.notif_categorias_desligadas ?? []).includes(categoria)) donosDesligados.add(p.id);
  return { totalDoCartao, donosDesligados };
}

/**
 * Pedido acabou de ser publicado: avisa só os donos com imóvel compatível (E1415: TODOS os imóveis de cada um que
 * passam a porta, num aviso só) e devolve, para a tela do inquilino, quantos
 * imóveis combinam agora e — se nenhum — uma sugestão de ajuste.
 */
export async function avisarCompativeisDoPedido(pedidoId: string): Promise<{
  compativeis: number;
  sugestao: string | null;
  imoveis: ImovelCompativel[];
  chegaAosDonos: boolean;
  falta: ("e-mail" | "telefone")[];
  smsLigado: boolean;
}> {
  const vazio = { compativeis: 0, sugestao: null, imoveis: [], chegaAosDonos: false, falta: [], smsLigado: false };
  const admin = createAdminClient();
  if (!admin) return vazio;
  const pedido = await carregarPedido(admin, pedidoId);
  if (!pedido) return vazio;
  const sms = await lerChaveSms();

  const pares = await paresCompat(admin, { pedido: pedidoId });
  const compat = pares.filter((p) => p.situacao === "compativel");
  await admin.from("pedidos_moradia").update({ compativeis_ao_publicar: compat.length }).eq("id", pedidoId);

  // Sem o que a chave exige (e-mail; com SMS_ATIVO, também o telefone) o pedido fica guardado e NÃO avisa ninguém.
  const situacao = await situacaoDoInquilino(admin, pedido.inquilino_id);
  const confirmado = chegaAosDonos(situacao, sms, pedido.criado_em, new Date());
  const avisos = confirmado ? avisosDoPedido(compat, await lerPortaDoAviso(admin, compat)) : [];
  for (const aviso of avisos) {
    try {
      await avisarDono(admin, pedido, aviso);
    } catch (e) {
      console.error("[avisarCompativeisDoPedido] falha ao avisar dono:", e);
    }
  }
  return {
    compativeis: compat.length,
    sugestao: compat.length === 0 ? sugestaoAjuste(pares) : null,
    imoveis: imoveisParaTela(compat),
    chegaAosDonos: confirmado,
    falta: confirmado ? [] : faltaConfirmar(situacao, sms),
    smsLigado: sms.ligada,
  };
}

/**
 * Pedido ativo criado antes de existir o cálculo (compativeis_ao_publicar nulo) nunca avisou ninguém. Roda no
 * disparo diário: recalcula uma vez cada um (a mesma função da publicação) e, havendo compatível, grava o aviso em
 * pedido_avisos. Depois do primeiro cálculo a coluna deixa de ser nula, então não repete. Ordem cfeb4105.
 */
export async function recalcularPedidosSemCalculo(limite = 50): Promise<{ pedidos: number }> {
  const admin = createAdminClient();
  if (!admin) return { pedidos: 0 };
  const { data } = await admin
    .from("pedidos_moradia")
    .select("id")
    .eq("status", "ativo")
    .is("compativeis_ao_publicar", null)
    .order("criado_em", { ascending: true })
    .limit(limite);
  let pedidos = 0;
  for (const p of (data ?? []) as { id: string }[]) {
    try {
      await avisarCompativeisDoPedido(p.id);
      pedidos += 1;
    } catch (e) {
      console.error("[recalcularPedidosSemCalculo] falha:", e);
    }
  }
  return { pedidos };
}

/**
 * Imóvel acabou de ser PUBLICADO (ou reactivado, E1450): avisa o dono (pelos pedidos ativos que ele agora atende) e cada morador com pedido
 * compatível (um cartão por pessoa e imóvel, pela fila dos proativos). Best-effort.
 */
export async function avisarPedidosDoImovel(imovelId: string): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  const pares = (await paresCompat(admin, { imovel: imovelId })).filter((p) => p.situacao === "compativel");
  const sms = await lerChaveSms();
  for (const par of pares) {
    try {
      const pedido = await carregarPedido(admin, par.pedido_id);
      if (!pedido) continue;
      if (!(await pedidoChegaAosDonos(admin, pedido, sms))) continue;
      // E1415: a mesma porta da publicação do pedido (orçamento a 100% pelo cartão, dono desligado fora). O dono já
      // avisado deste pedido não recebe outro (pedido_avisos é único por pedido e dono).
      // A lista é a de TODOS os imóveis do dono que combinam com este pedido (2374), não só o publicado agora.
      const doDono = (await paresCompat(admin, { pedido: pedido.id, dono: par.dono_id })).filter((p) => p.situacao === "compativel");
      const [aviso] = avisosDoPedido(doDono, await lerPortaDoAviso(admin, doDono));
      if (!aviso) continue;
      await avisarDono(admin, pedido, aviso);
      // E264-B: a fila é por (pessoa, imóvel): o morador com dois pedidos que combinam com o mesmo imóvel recebe UM
      // cartão (antes eram dois e-mails iguais no mesmo minuto, 23/10). O envio respeita o teto e a categoria.
      // E1450: a guarda dos 30 dias (os dois canais): o morador avisado deste anúncio há 30 dias ou menos, pelo pedido
      // ou pela busca salva, não é avisado de novo; depois disso, é (a reactivação passa por aqui).
      if (await enfileirarAvisoDoAnuncio(admin, { usuarioId: pedido.inquilino_id, evento: "pedido_imovel_novo", imovelId, extra: { pedido_id: pedido.id } })) {
        await despacharProativos(admin, pedido.inquilino_id);
      }
    } catch (e) {
      console.error("[avisarPedidosDoImovel] falha:", e);
    }
  }
}

/**
 * Disparo diário (E264-B): os avisos de pedido compatível que ainda não saíram por e-mail entram na fila dos proativos
 * (os de antes da fila também) e a fila é despachada — um e-mail no máximo por pessoa, agrupado, dentro do teto.
 */
export async function enviarResumosDiarios(): Promise<{ donos: number; pedidos: number }> {
  const admin = createAdminClient();
  if (!admin) return { donos: 0, pedidos: 0 };
  const { data } = await admin
    .from("pedido_avisos")
    .select("pedido_id, dono_id, imovel_id")
    .eq("canal", "resumo")
    .is("enviado_em", null)
    .order("criado_em", { ascending: true })
    .limit(500);
  const avisos = (data ?? []) as { pedido_id: string; dono_id: string; imovel_id: string | null }[];
  for (const a of avisos) {
    await enfileirarProativo(admin, { usuarioId: a.dono_id, evento: "pedido_compativel", refId: a.pedido_id, extra: { imovel_id: a.imovel_id } });
  }
  const r = await despacharTodosProativos();
  return { donos: r.enviados, pedidos: avisos.length };
}

export interface MetricasPedidos {
  dias: number;
  pedidos: number;
  pedidos_com_compativel: number;
  avisos_email: number;
  avisos_resumo: number;
  avisos_respondidos: number;
  horas_media_resposta: number | null;
  /** E1307 (ORDEM-DUET-1828): os avisos por estado — o 'resumo' ainda na fila não conta como enviado. */
  avisos_enviados: number;
  avisos_na_fila: number;
  avisos_cortados: number;
  /** E1316 (ORDEM-DUET-1943): os alertas de busca salva da mesma janela; os cortados somam-se a avisos_cortados. */
  alertas_busca_enviados: number;
  alertas_busca_cortados: number;
}

/** Números do admin (últimos `dias`). null sem backend. */
export async function metricasPedidos(dias = 30): Promise<MetricasPedidos | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.rpc("admin_metricas_pedidos", { p_dias: dias });
  if (error || !data) return null;
  // E1307: os estados lêem-se das linhas (sem migração; a 0064 contava todo 'resumo' como enviado).
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
  // E281 (Pista 3, mordida do E1307): o banco devolve no máximo 1.000 linhas por consulta (max_rows); um .limit() maior
  // é cortado em silêncio e o número sai menor que o real. Lê página a página; um erro em qualquer página dá "—".
  let linhas: LinhaDoAviso[];
  try {
    linhas = await todasAsPaginas<LinhaDoAviso>(
      (de, ate) => admin.from("pedido_avisos").select("canal, enviado_em, motivo_nao_envio").gte("criado_em", desde).order("id").range(de, ate),
      undefined,
      { exigir: true },
    );
  } catch {
    return null;
  }
  const c = contarAvisos(linhas);
  // E1316: os alertas de busca salva cortados pelo interruptor contam no mesmo número dos avisos só no app (rótulo do
  // E1307). A mesma leitura página a página; um erro dá "—" em todos os números, como acima.
  // V3: o par descartado (descartado_em, 0408) fica fora das contas. Antes da 0408 aplicada, a leitura sem a coluna.
  const lerAlertas = (colunas: string) =>
    todasAsPaginas<LinhaDoAlertaBusca>(
      (de, ate) => admin.from("alertas_busca_envios").select(colunas).gte("criado_em", desde).order("criado_em").order("busca_id").order("imovel_id").range(de, ate),
      undefined,
      { exigir: true },
    );
  let alertas: LinhaDoAlertaBusca[];
  try {
    alertas = await lerAlertas("enviado_em, cortado_em, descartado_em").catch(() => lerAlertas("enviado_em, cortado_em"));
  } catch {
    return null;
  }
  const a = contarAlertasBusca(alertas);
  return {
    ...(data as MetricasPedidos),
    avisos_enviados: c.enviadas,
    avisos_na_fila: c.na_fila,
    avisos_cortados: c.cortadas + a.cortados,
    alertas_busca_enviados: a.enviados, alertas_busca_cortados: a.cortados,
  };
}
