/*
  Página da estadia (Prompt 32) — leitura no servidor. Sem "use server": usada pelas páginas e pelas ações.
  Confere a sessão e o papel (morador = tenant_id; dono = properties.owner_id) e só então lê com o cliente de
  serviço: o morador nunca recebe a taxa de serviço nem as instruções antes da liberação; quem não é parte recebe null.
*/
import { codigoDoImovel } from "@/lib/imovel-pagina";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaLeitura } from "@/lib/supabase/usuario-da-leitura";
import { createAdminClient } from "@/lib/supabase/admin";
import { localDaEstadia as localDoImovel, type LocalDaEstadia } from "@/lib/data/estadia-local";
import { cabecalhoDaLinha, encerramentoDaLinha, type CabecalhoDaEstadia, type EncerramentoView } from "@/lib/estadia/cabecalho";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { primeiroPagamentoConfirmado, primeiroPagamentoRegistrado } from "@/lib/contrato-estado";
import { estadoConferencia, prazoDaJanela, type RespostaConferencia } from "@/lib/conferencia";
import { horaParaQuemVe } from "@/lib/estadia/hora-da-entrada";
import { janelaVigente } from "@/lib/data/janela-conferencia";
import { nomeCompleto } from "@/lib/perfil/perfil-publico";
import { getAvatarPath, signAvatarPath } from "@/lib/data/avatar-url";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import { estadiaEmDias } from "@/lib/pagamento-componentes";
import { conversationId } from "@/lib/messages/conversation-id";
import {
  acoesDaFolhaDaEstadia,
  checklistAntesDaEntrada,
  decisoesDaEstadia,
  mesesDoPeriodo,
  periodoDaEstadia,
  prazoDaConferencia,
  topoDaEstadia,
  valoresDaEstadia,
  type DecisaoEstadia,
  type ItemChecklist,
  type LinhaValor,
  type PapelEstadia,
  type PeriodoEstadia,
  type TopoEstadia,
} from "@/lib/estadia/estadia";
import { instrucoesEfetivas, instrucoesLiberadas, instrucoesParaEditar, instrucoesPreenchidas, normalizarInstrucoes, textoAntesDaLiberacao, type Instrucoes } from "@/lib/estadia/instrucoes";
import { blocoIniciado, linhaDoHistorico, mesesNaoIniciados, type BlocoAtual, type MudancasAditivo } from "@/lib/estadia/aditivo";
import { cartaoAChegar, type CartaoAChegar } from "@/lib/painel/estadia-a-chegar";
import { caucaoDoChecklist, estadoCaucao as estadoCaucaoUnico } from "@/lib/caucao-estado";
import { pixMoradorAtivo } from "@/lib/flags";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const COLUNAS_ESTADIA =
  "id, property_id, tenant_id, status, encerrado_em, created_at, qtd_ocupantes, capacidade_snapshot, aluguel_mensal, prazo_total_dias, tamanho_bloco_meses, garantia, comissao_percent, comissao_valor, assinado_proprietario_em, assinado_inquilino_em, properties(id, title, address, city, owner_id, max_guests), contrato_blocos(id, numero_bloco, inicio, fim, meses, valor, caucao, caucao_status, status), pagamentos_bloco(id, tipo, valor, confirmado_pelo_inquilino, anulado_em)";

export interface LinhaContratoEstadia {
  id: string;
  property_id: string;
  tenant_id: string;
  status: string;
  encerrado_em: string | null;
  created_at: string;
  qtd_ocupantes: number;
  capacidade_snapshot: number | null;
  aluguel_mensal: number | string;
  prazo_total_dias: number | string | null;
  tamanho_bloco_meses: number;
  garantia: string | null;
  comissao_percent: number | string | null;
  comissao_valor: number | string | null;
  assinado_proprietario_em: string | null;
  assinado_inquilino_em: string | null;
  properties: { id: string; title: string | null; address?: string | null; city?: string | null; owner_id: string; max_guests: number | null } | null;
  contrato_blocos: (BlocoAtual & { id: string; caucao_status: string })[] | null;
  pagamentos_bloco: { id: string; tipo: string; valor?: number | string | null; confirmado_pelo_inquilino: boolean; anulado_em: string | null }[] | null;
}

export interface Contexto {
  admin: SupabaseClient;
  userId: string;
  email: string | null;
  papel: PapelEstadia;
  c: LinhaContratoEstadia;
}

/** A sessão e o papel no contrato. Quem não é parte não descobre que o contrato existe. */
/** Achado nº 14 (erros e estados vazios): a leitura do contrato FALHOU (banco) — não é "não encontrado". */
export const MSG_ESTADIA_NAO_CARREGOU = "Não foi possível carregar a estadia agora. Tente de novo.";

export async function contextoDaEstadia(contratoId: string): Promise<Contexto | { erro: string; falhou?: true }> {
  if (!UUID_RE.test(String(contratoId))) return { erro: "Contrato não encontrado." };
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { erro: "Serviço indisponível." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Entre para continuar." };
  const { data, error } = await admin.from("contratos").select(COLUNAS_ESTADIA).eq("id", contratoId).maybeSingle();
  if (error) return { erro: MSG_ESTADIA_NAO_CARREGOU, falhou: true };
  const c = data as unknown as LinhaContratoEstadia | null;
  if (!c) return { erro: "Contrato não encontrado." };
  const papel: PapelEstadia | null = c.tenant_id === user.id ? "inquilino" : c.properties?.owner_id === user.id ? "proprietario" : null;
  if (!papel) return { erro: "Contrato não encontrado." };
  return { admin, userId: user.id, email: user.email ?? null, papel, c };
}

export function blocosOrdenados(c: Pick<LinhaContratoEstadia, "contrato_blocos">) {
  return [...(c.contrato_blocos ?? [])].sort((a, b) => a.numero_bloco - b.numero_bloco);
}

export function periodoDoContrato(c: LinhaContratoEstadia): PeriodoEstadia {
  // Renovação que caducou ("nao_aceito") não entra no período.
  return periodoDaEstadia(blocosOrdenados(c).filter((b) => b.status !== "nao_aceito"));
}

/**
 * E1238 (ORDENS-DUET 1207 e 1269): o período com o prazo de cada conferência — o gravado (congelado no momento da
 * entrada; esta leitura congela-o, se for a primeira depois da âncora), ou o cálculo vivo pela hora actual das
 * instruções de entrada do contrato (contratos_checkin.horario). Nunca a coluna do anúncio.
 */
export async function periodoComPrazos(admin: NonNullable<ReturnType<typeof createAdminClient>>, c: LinhaContratoEstadia, papel: PapelEstadia): Promise<PeriodoEstadia> {
  const periodo = periodoDoContrato(c);
  const janela = await janelaVigente(admin, c.id, blocosOrdenados(c));
  const datas = janela.datas;
  return {
    ...periodo,
    // E1230 (ORDENS-DUET 1207 e 1300): a hora de entrada é a do leitor único (a mesma da âncora); o morador só a vê
    // depois das duas assinaturas.
    checkinAfter: horaParaQuemVe({ hora: janela.hora, papel, assinadoProprietarioEm: c.assinado_proprietario_em, assinadoInquilinoEm: c.assinado_inquilino_em }),
    // E1240, fatia 2: a hora de saída das instruções do contrato, pela mesma porta (o dono sempre; o morador depois das
    // duas assinaturas).
    horaSaida: horaParaQuemVe({ hora: janela.horaSaida, papel, assinadoProprietarioEm: c.assinado_proprietario_em, assinadoInquilinoEm: c.assinado_inquilino_em }),
    prazoEntradaEm: prazoDaJanela("entrada", datas, janela.gravado.entrada)?.toISOString() ?? null,
    prazoSaidaEm: prazoDaJanela("saida", datas, janela.gravado.saida)?.toISOString() ?? null,
  };
}

export function assinadoPelasDuas(c: Pick<LinhaContratoEstadia, "assinado_proprietario_em" | "assinado_inquilino_em">): boolean {
  return !!c.assinado_proprietario_em && !!c.assinado_inquilino_em;
}

/**
 * E662: copia a instrução de saída do imóvel para o contrato na 1ª assinatura (uma vez só), para o texto não mudar no meio da
 * estadia. Mora aqui, com os demais leitores de `imovel_instrucoes_chegada` (a tabela privada só é lida por estes arquivos).
 * Melhor esforço: a assinatura NUNCA depende dela (a coluna é da migração 0320 e, sem cópia, o guia usa a do imóvel).
 */
export async function congelarInstrucaoSaida(admin: SupabaseClient, contratoId: string, propertyId: string): Promise<void> {
  try {
    const { data: im, error } = await admin.from("imovel_instrucoes_chegada").select("instrucao_saida").eq("property_id", propertyId).maybeSingle();
    const texto = ((im as { instrucao_saida?: string | null } | null)?.instrucao_saida ?? "").trim();
    if (error || !texto) return;
    await admin.from("contratos").update({ instrucao_saida: texto }).eq("id", contratoId).is("instrucao_saida", null);
  } catch {
    // sem cópia: vale a do imóvel
  }
}

/**
 * E662: o texto atual da instrução de saída, para o EDITOR do dono na edição do imóvel (sessão do dono; a RLS da tabela
 * privada só deixa o dono ler). Mora aqui, com os demais leitores de `imovel_instrucoes_chegada`. Falha de leitura = vazio
 * (o campo abre em branco; a gravação continua exigindo o dono).
 */
export async function instrucaoSaidaParaEditar(supabase: SupabaseClient, propertyId: string): Promise<string> {
  try {
    const { data } = await supabase.from("imovel_instrucoes_chegada").select("instrucao_saida").eq("property_id", propertyId).maybeSingle();
    return ((data as { instrucao_saida?: string | null } | null)?.instrucao_saida ?? "").trim();
  } catch {
    return "";
  }
}

/** Instruções do imóvel com a sobrescrita do contrato (contratos_checkin.instrucoes). */
export async function lerInstrucoes(admin: SupabaseClient, c: LinhaContratoEstadia): Promise<{ doImovel: Instrucoes | null; efetivas: Instrucoes | null; doContrato: string | null }> {
  const [{ data: im }, { data: ck }, { data: cs, error: erroSaida }] = await Promise.all([
    admin.from("imovel_instrucoes_chegada").select("*").eq("property_id", c.property_id).maybeSingle(),
    admin.from("contratos_checkin").select("instrucoes").eq("contrato_id", c.id).maybeSingle(),
    // E662: a cópia da instrução de saída congelada na 1ª assinatura. Leitura à parte e tolerante (coluna da migração 0320): sem
    // ela, vale a do imóvel.
    admin.from("contratos").select("instrucao_saida").eq("id", c.id).maybeSingle(),
  ]);
  const doImovel = im ? normalizarInstrucoes(im as Record<string, unknown>) : null;
  const doContrato = ((ck as { instrucoes?: string | null } | null)?.instrucoes ?? "").trim() || null;
  const saidaDoContrato = erroSaida ? null : ((cs as { instrucao_saida?: string | null } | null)?.instrucao_saida ?? null);
  return { doImovel, efetivas: instrucoesEfetivas(doImovel, doContrato, saidaDoContrato), doContrato };
}

export interface OcupanteView {
  id: string;
  nome: string;
  documento: string;
  relacao: string | null;
}

export interface AditivoView {
  id: string;
  numero: number;
  status: string;
  resumo: string;
  mudancas: MudancasAditivo;
  propostoPorMim: boolean;
  papelProponente: PapelEstadia;
  expiraEm: string;
  criadoEm: string;
  assinadoEm: string | null;
  historico: string;
  assinaturas: PapelEstadia[];
  /** Só na visão do dono. */
  taxa: { valor: number; base: string } | null;
}

export interface EstadiaView {
  id: string;
  numero: string;
  papel: PapelEstadia;
  status: string;
  imovel: { id: string; titulo: string; foto: string | null; cidade: string | null };
  periodo: PeriodoEstadia;
  topo: TopoEstadia;
  checklist: ItemChecklist[];
  /** Prompt 61-A: as duas partes assinaram (a tela "Estadia confirmada" só existe depois disso). */
  assinadoPorAmbos: boolean;
  /** §29, fatia 4: o local do imóvel (mapa, proximidades, endereço), só quando a página o pede (`{ local: true }`). */
  local?: LocalDaEstadia | null;
  /** Prompt 61-A: a Caução do 1º bloco — o mesmo estado do item "Caução" do checklist. */
  caucao: "pendente" | "recebida" | "dispensada";
  valores: LinhaValor[];
  morador: { nome: string; foto: string | null };
  outraParteId: string;
  /** A conversa do contrato na caixa de Mensagens (morador × dono, no imóvel). */
  conversaId: string;
  ocupantes: OcupanteView[];
  ocupantesPrevistos: number;
  capacidade: number;
  podeEditarOcupantes: boolean;
  /** campos: o que o morador vê; para o dono, o que o editor abre (o publicado, com o texto do contrato). */
  instrucoes: { liberadas: boolean; texto: string; campos: Instrucoes | null; comoEntrarDoContrato: boolean };
  nota: string;
  aditivos: AditivoView[];
  encerramento: { id: string; motivo: string; status: string; criadoEm: string; texto: string | null } | null;
  documentos: number;
  assinadoPelasDuas: boolean;
  primeiroPagamento: boolean;
  meses: number;
  valorMensal: number;
  /** Tamanho padrão do bloco do contrato (meses) — base da renovação (E222-B). */
  tamanhoBlocoMeses: number;
  blocos: { numero: number; inicio: string; fim: string; meses: number; iniciado: boolean }[];
}

async function fotoDoImovel(admin: SupabaseClient, propertyId: string): Promise<string | null> {
  const { data } = await admin.from("property_photos").select("url").eq("property_id", propertyId).order("sort_order").limit(1).maybeSingle();
  return (data as { url?: string } | null)?.url ?? null;
}

/** A página inteira, já na visão do papel de quem está olhando. */
/** A entrada da função única da caução (blocos aceitos e pagamentos do contrato). */
function entradaCaucaoDoContrato(c: LinhaContratoEstadia) {
  const blocos = blocosOrdenados(c).filter((b) => b.status !== "nao_aceito");
  return {
    garantia: c.garantia,
    blocos: blocos.map((b) => ({ caucao: b.caucao, caucaoStatus: b.caucao_status })),
    pagamentos: (c.pagamentos_bloco ?? []).map((p) => ({ tipo: p.tipo, valor: p.valor ?? 0, confirmado: p.confirmado_pelo_inquilino, anulado: !!p.anulado_em })),
  };
}

/**
 * O checklist antes da entrada de um contrato, pelo estado real do banco (L2-B item 12: a mesma função dos Contratos e
 * da Garantias decide a caução). E1467, fatia 3: uma fonte só para a página da estadia e para o Início.
 */
export function checklistDoContrato(
  c: LinhaContratoEstadia,
  papel: PapelEstadia,
  o: { conferencia: RespostaConferencia[] | null; prazoConferencia: Date | null; ocupantesPreenchidos: number; instrucoesPublicadas: boolean },
): ItemChecklist[] {
  const pagamentos = c.pagamentos_bloco ?? [];
  const entradaCaucao = entradaCaucaoDoContrato(c);
  return checklistAntesDaEntrada(
    {
      assinadoProprietario: !!c.assinado_proprietario_em,
      assinadoInquilino: !!c.assinado_inquilino_em,
      primeiroPagamento: primeiroPagamentoConfirmado(pagamentos),
      // E1068: o estado do meio (registrado pelo proprietário, à espera do morador), das mesmas fontes do confirmado.
      primeiroPagamentoRegistrado: primeiroPagamentoRegistrado(pagamentos),
      // Defeito 2 da prova ao vivo (15/12): a entrada do Pix do morador, só com a chave ligada (desligada = nada muda).
      pixHref: pixMoradorAtivo() ? `/dashboard/estadia/${c.id}/pagar` : undefined,
      caucao: caucaoDoChecklist(estadoCaucaoUnico(entradaCaucao)),
      caucaoRegistrada: estadoCaucaoUnico(entradaCaucao).chave === "aguardando_confirmacao",
      conferencia: { estado: o.conferencia ? estadoConferencia(o.conferencia) : null, prazo: o.prazoConferencia },
      ocupantes: { preenchidos: o.ocupantesPreenchidos, previstos: Math.max(1, Number(c.qtd_ocupantes) || 1) },
      instrucoesPublicadas: o.instrucoesPublicadas,
    },
    papel,
  );
}

/** O pedido de encerramento mais recente que ainda conta (aberto, em condução ou concluído): uma leitura só, a da vista
 * da Estadia e a do cabeçalho do "Encerrar contrato". */
export function pedidoDeEncerramento(admin: SupabaseClient, c: { id: string }) {
  return admin.from("contrato_encerramento_pedidos").select("id, motivo, status, criado_em, texto").eq("contrato_id", c.id).in("status", ["aberto", "em_conducao", "concluido"]).order("criado_em", { ascending: false }).limit(1).maybeSingle();
}

/**
 * §29, fatia 5: só o cabeçalho da estadia (imóvel · contrato, papel e estado) e, a pedido, o pedido de encerramento —
 * para as subtelas que não mostram mais nada. A mesma conferência de quem é parte (contextoDaEstadia), a mesma falha
 * ("Tentar de novo") e o mesmo "não encontrado" do carregarEstadia, sem o lote inteiro da página da Estadia.
 */
export async function cabecalhoDaEstadia(contratoId: string, opcoes: { encerramento?: boolean } = {}): Promise<(CabecalhoDaEstadia & { encerramento: EncerramentoView | null }) | null> {
  const ctx = await contextoDaEstadia(contratoId);
  if ("erro" in ctx && ctx.falhou) throw new Error(MSG_ESTADIA_NAO_CARREGOU);
  if ("erro" in ctx) return null;
  const enc = opcoes.encerramento ? await pedidoDeEncerramento(ctx.admin, ctx.c) : null;
  if (enc?.error) throw new Error(MSG_ESTADIA_NAO_CARREGOU);
  const linha = (enc?.data ?? null) as { id: string; motivo: string; status: string; criado_em: string; texto: string | null } | null;
  return { ...cabecalhoDaLinha(ctx.c, ctx.papel), encerramento: encerramentoDaLinha(linha) };
}

export async function carregarEstadia(contratoId: string, agora: Date = new Date(), opcoes: { local?: boolean } = {}): Promise<EstadiaView | null> {
  const ctx = await contextoDaEstadia(contratoId);
  // Falha do banco LANÇA: o painel mostra "Não conseguimos abrir esta tela" com "Tentar de novo", nunca a página 404.
  if ("erro" in ctx && ctx.falhou) throw new Error(MSG_ESTADIA_NAO_CARREGOU);
  if ("erro" in ctx) return null;
  const { admin, c, papel, userId } = ctx;
  const blocos = blocosOrdenados(c).filter((b) => b.status !== "nao_aceito");
  const pagamentos = c.pagamentos_bloco ?? [];
  const primeiro = primeiroPagamentoConfirmado(pagamentos);
  const ambos = assinadoPelasDuas(c);
  const ownerId = c.properties?.owner_id ?? "";

  // §29, fatia 3: depois do contrato, um degrau só. A janela das conferências e a foto do morador correm no mesmo lote
  // das leituras da tela (antes eram dois degraus à parte, cada um uma ida e volta ao banco).
  const [periodo, foto, lConf, lOcup, lNota, lAdit, lEnc, lDocs, instr, lPerfil, caminhoFotoMorador, local] = await Promise.all([
    periodoComPrazos(admin, c, papel),
    fotoDoImovel(admin, c.property_id),
    admin.from("conferencias").select("id, conferencia_respostas(parte, decisao, motivo)").eq("contrato_id", c.id).eq("tipo", "entrada").maybeSingle(),
    admin.from("contrato_ocupantes").select("id, nome, documento, parentesco_ou_relacao").eq("contrato_id", c.id).order("criado_em"),
    admin.from("contrato_notas").select("texto").eq("contrato_id", c.id).eq("autor_id", userId).maybeSingle(),
    admin
      .from("contrato_aditivos")
      .select("id, numero, status, resumo, mudancas, proposto_por, papel_proponente, expira_em, criado_em, assinado_em, contrato_aditivo_assinaturas(papel), contrato_aditivo_taxa(valor, base_texto)")
      .eq("contrato_id", c.id)
      .order("numero", { ascending: false }),
    pedidoDeEncerramento(admin, c),
    admin.from("documentos_fiscais").select("id", { count: "exact", head: true }).eq("contrato_id", c.id).is("anulado_em", null),
    lerInstrucoes(admin, c),
    admin.from("profiles").select("full_name").eq("id", c.tenant_id).maybeSingle(),
    // Achado 98: a foto que falha não derruba a tela (fica sem foto).
    getAvatarPath(c.tenant_id).catch(() => null),
    // §29, fatia 4: o local do imóvel no mesmo lote, só para a página que o pede (as outras telas não leem nada a mais).
    // Depois de conferir que quem pede é parte do contrato; o endereço exato só com as duas assinaturas, como na vista.
    opcoes.local ? localDoImovel(c.property_id, !!c.assinado_proprietario_em && !!c.assinado_inquilino_em) : Promise.resolve(undefined),
  ]);
  // Achado 44: uma leitura secundária que falha não pode sumir com o aditivo à espera de assinatura, o pedido de
  // encerramento ou os ocupantes, nem dizer "Nenhum recibo emitido" — lança e a tela mostra "Tentar de novo".
  if ([lConf, lOcup, lNota, lAdit, lEnc, lDocs, lPerfil].some((r) => r.error)) throw new Error(MSG_ESTADIA_NAO_CARREGOU);
  const { data: conf } = lConf;
  const { data: ocup } = lOcup;
  const { data: nota } = lNota;
  const { data: adit } = lAdit;
  const { data: enc } = lEnc;
  const { count: docs } = lDocs;
  const { data: perfil } = lPerfil;

  const respostas = ((conf as { conferencia_respostas?: RespostaConferencia[] } | null)?.conferencia_respostas ?? []) as RespostaConferencia[];
  const ocupantes = ((ocup ?? []) as { id: string; nome: string; documento: string; parentesco_ou_relacao: string | null }[]).map((o) => ({
    id: o.id,
    nome: o.nome,
    documento: o.documento,
    relacao: o.parentesco_ou_relacao,
  }));
  const previstos = Math.max(1, Number(c.qtd_ocupantes) || 1);
  // E1467, fatia 3: o checklist sai de uma função só — a mesma do cartão da estadia a chegar no Início.
  const checklist = checklistDoContrato(c, papel, {
    conferencia: conf ? respostas : null,
    prazoConferencia: prazoDaConferencia(periodo),
    ocupantesPreenchidos: ocupantes.length,
    instrucoesPublicadas: instrucoesPreenchidas(instr.efetivas),
  });
  const meses = mesesDoPeriodo(periodo) || blocos.reduce((s, b) => s + Number(b.meses), 0);
  const valorMensal = Number(c.aluguel_mensal) || 0;
  // E1067 (fusão, ORDEM-DUET-1140 decisão 3): a duração da estadia inteira pelo prazo do contrato, na fonte única.
  const prazoTotalDias = Number(c.prazo_total_dias) || 0;
  const valores = valoresDaEstadia(
    {
      valorMensal,
      meses,
      dias: estadiaEmDias(prazoTotalDias) ? prazoTotalDias : null,
      caucao: blocos.reduce((s, b) => s + Number(b.caucao), 0),
      taxa: c.comissao_percent != null ? { percentual: Number(c.comissao_percent), valor: Number(c.comissao_valor ?? 0) } : null,
    },
    papel,
  );
  const liberadas = papel === "proprietario" || instrucoesLiberadas({ inicio: periodo.inicio, assinadoPelasDuas: ambos, primeiroPagamento: primeiro }, agora);
  // E427: na estadia (depois do aceite), o nome completo do morador — o mesmo das outras telas.
  const nomeMorador = nomeCompleto((perfil as { full_name?: string | null } | null)?.full_name ?? null) ?? "Morador";
  const fotoMorador = await signAvatarPath(caminhoFotoMorador, c.tenant_id);

  type LinhaAditivo = {
    id: string;
    numero: number;
    status: string;
    resumo: string;
    mudancas: MudancasAditivo;
    proposto_por: string;
    papel_proponente: PapelEstadia;
    expira_em: string;
    criado_em: string;
    assinado_em: string | null;
    contrato_aditivo_assinaturas: { papel: PapelEstadia }[] | null;
    contrato_aditivo_taxa: { valor: number | string; base_texto: string } | { valor: number | string; base_texto: string }[] | null;
  };
  const aditivos: AditivoView[] = ((adit ?? []) as unknown as LinhaAditivo[]).map((a) => {
    const t = Array.isArray(a.contrato_aditivo_taxa) ? a.contrato_aditivo_taxa[0] : a.contrato_aditivo_taxa;
    return {
      id: a.id,
      numero: a.numero,
      status: a.status,
      resumo: a.resumo,
      mudancas: a.mudancas,
      propostoPorMim: a.proposto_por === userId,
      papelProponente: a.papel_proponente,
      expiraEm: a.expira_em,
      criadoEm: a.criado_em,
      assinadoEm: a.assinado_em,
      historico: linhaDoHistorico({ numero: a.numero, assinadoEm: a.assinado_em, criadoEm: a.criado_em, resumo: a.resumo }),
      assinaturas: (a.contrato_aditivo_assinaturas ?? []).map((x) => x.papel),
      taxa: papel === "proprietario" && t ? { valor: Number(t.valor), base: t.base_texto } : null,
    };
  });
  const e = enc as { id: string; motivo: string; status: string; criado_em: string; texto: string | null } | null;

  return {
    id: c.id,
    numero: numeroPublicoContrato(c.id),
    papel,
    status: c.status,
    imovel: { id: c.property_id, titulo: c.properties?.title ?? "Imóvel", foto, cidade: c.properties?.city ?? null },
    periodo,
    topo: topoDaEstadia(periodo, c, agora),
    checklist,
    assinadoPorAmbos: !!c.assinado_proprietario_em && !!c.assinado_inquilino_em,
    local,
    caucao: caucaoDoChecklist(estadoCaucaoUnico(entradaCaucaoDoContrato(c))),
    valores,
    morador: { nome: nomeMorador, foto: fotoMorador },
    outraParteId: papel === "inquilino" ? ownerId : c.tenant_id,
    conversaId: conversationId(c.tenant_id, ownerId, c.property_id),
    ocupantes,
    ocupantesPrevistos: previstos,
    capacidade: Math.max(previstos, Number(c.capacidade_snapshot ?? c.properties?.max_guests ?? previstos) || previstos),
    podeEditarOcupantes: papel === "inquilino" && ambos && c.status === "ativo",
    instrucoes: {
      liberadas,
      texto: liberadas ? "" : textoAntesDaLiberacao({ inicio: periodo.inicio, assinadoPelasDuas: ambos, primeiroPagamento: primeiro }),
      // Dono: o editor abre com o PUBLICADO (achado do QA, 21/10: abria só com o imóvel e ficava vazio).
      campos: liberadas ? (papel === "proprietario" ? instrucoesParaEditar(instr.doImovel, instr.doContrato) : instr.efetivas) : null,
      comoEntrarDoContrato: papel === "proprietario" && !!instr.doContrato,
    },
    nota: (nota as { texto?: string } | null)?.texto ?? "",
    aditivos,
    encerramento: encerramentoDaLinha(e),
    documentos: docs ?? 0,
    assinadoPelasDuas: ambos,
    primeiroPagamento: primeiro,
    meses,
    valorMensal,
    tamanhoBlocoMeses: Number(c.tamanho_bloco_meses) || 2,
    blocos: blocos
      .filter((b) => b.status !== "nao_aceito")
      .map((b) => ({ numero: b.numero_bloco, inicio: b.inicio, fim: b.fim, meses: Number(b.meses), iniciado: blocoIniciado(b, hojeEmBrasilia(agora)) })),
  };
}

/** Meses ainda não iniciados (base do aditivo) — exportado para as ações. */
export function mesesFuturos(c: LinhaContratoEstadia, hojeISO: string): number {
  return mesesNaoIniciados(blocosOrdenados(c), hojeISO);
}

/** Hoje (AAAA-MM-DD) em Brasília — E1115 (ORDEM-DUET-503): a fonte única (datas-brasilia). */
export { hojeEmBrasilia } from "@/lib/datas-brasilia";

/** E360: "Saraiva, Uberlândia · código VN-3F9A2C" (o bairro é o campo público `address`, nunca o endereço exato). */
export function localDaEstadia(c: { property_id?: string | null; properties?: { address?: string | null; city?: string | null } | null }): string {
  const lugar = [c.properties?.address?.trim(), c.properties?.city?.trim()].filter(Boolean).join(", ");
  const codigo = c.property_id ? `código ${codigoDoImovel(c.property_id)}` : "";
  return [lugar, codigo].filter(Boolean).join(" · ");
}

export interface EstadiaNaHome {
  contratoId: string;
  /** E680: a conta para quem esta lista foi montada. O cliente só mostra a lista se for a conta que está nele. */
  paraUsuario: string;
  papel: PapelEstadia;
  imovel: string;
  /** E360: onde é (bairro, cidade) e o código do anúncio: o título sozinho (ex.: "Carteira 3") não identifica o imóvel. */
  local: string;
  topo: string;
  decisoes: DecisaoEstadia[];
  acoes: { id: string; rotulo: string; href: string }[];
  /** E1467, fatia 3: só do morador e só antes da entrada — o cartão da estadia a chegar no Início. */
  aChegar?: CartaoAChegar | null;
}

/**
 * Card "Decisões" da home do painel (Prompt 32; cadeado do painel liberado pelo Muse para o #975): as estadias em
 * vigor da pessoa (como morador ou como dono), o topo de cada uma, o que ela precisa decidir e a lista de ações da
 * folha "Ações desta estadia". Sem sessão ou sem estadia → lista vazia (o card não aparece).
 */
export async function estadiasDaHome(agora: Date = new Date(), opcoes: { exigir?: boolean } = {}): Promise<EstadiaNaHome[]> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return [];
  const user = await usuarioDaLeitura(supabase, opcoes);
  if (!user) return [];
  const { data: meus } = await admin.from("properties").select("id").eq("owner_id", user.id).limit(500);
  const imoveis = ((meus ?? []) as { id: string }[]).map((p) => p.id);
  const filtro = imoveis.length ? `tenant_id.eq.${user.id},property_id.in.(${imoveis.join(",")})` : `tenant_id.eq.${user.id}`;
  const { data, error } = await admin.from("contratos").select(COLUNAS_ESTADIA).eq("status", "ativo").or(filtro).order("created_at", { ascending: false }).limit(20);
  // Achado nº 24: com `exigir`, a falha LANÇA — o Início avisa em vez de esconder as decisões das estadias.
  if (error && opcoes.exigir) throw new Error("Não foi possível ler as suas estadias agora.");
  const contratos = (data ?? []) as unknown as LinhaContratoEstadia[];
  if (!contratos.length) return [];
  const ids = contratos.map((c) => c.id);
  const [{ data: ocup }, { data: adit }, lConfs] = await Promise.all([
    admin.from("contrato_ocupantes").select("contrato_id").in("contrato_id", ids),
    admin.from("contrato_aditivos").select("id, contrato_id, status, proposto_por, contrato_aditivo_assinaturas(papel)").in("contrato_id", ids).in("status", ["proposto", "aceito"]),
    // E1467, fatia 3: a conferência de entrada de cada contrato (para o cartão da estadia a chegar do morador).
    admin.from("conferencias").select("contrato_id, conferencia_respostas(parte, decisao, motivo)").in("contrato_id", ids).eq("tipo", "entrada"),
  ]);
  const confs = (lConfs.data ?? []) as unknown as { contrato_id: string; conferencia_respostas: RespostaConferencia[] | null }[];
  const out: EstadiaNaHome[] = [];
  for (const c of contratos) {
    const papel: PapelEstadia = c.tenant_id === user.id ? "inquilino" : "proprietario";
    const periodo = periodoDoContrato(c);
    const topo = topoDaEstadia(periodo, c, agora);
    const a = ((adit ?? []) as unknown as { contrato_id: string; status: "proposto" | "aceito"; proposto_por: string; contrato_aditivo_assinaturas: { papel: string }[] | null }[]).find(
      (x) => x.contrato_id === c.id,
    );
    const instrucoes = papel === "proprietario" && topo.fase === "antes" ? (await lerInstrucoes(admin, c)).efetivas : null;
    const decisoes = decisoesDaEstadia({
      contratoId: c.id,
      papel,
      fase: topo.fase,
      assinadoPelasDuas: assinadoPelasDuas(c),
      ocupantes: { preenchidos: ((ocup ?? []) as { contrato_id: string }[]).filter((o) => o.contrato_id === c.id).length, previstos: Math.max(1, Number(c.qtd_ocupantes) || 1) },
      instrucoesPreenchidas: instrucoesPreenchidas(instrucoes),
      aditivo: a ? { status: a.status, propostoPorMim: a.proposto_por === user.id, euAssinei: (a.contrato_aditivo_assinaturas ?? []).some((s) => s.papel === papel) } : null,
    });
    // E1467, fatia 3: o cartão da estadia a chegar (antes da entrada, com o dia marcado). A conferência que não foi lida
    // não vira "Ainda não começou": sem ela, sem o cartão (o Início segue com a lista). Cura da ronda de produção
    // (12/12): também para o proprietário — o Início dele não tinha a estadia a chegar; o dele traz as instruções.
    let aChegar: CartaoAChegar | null = null;
    if (topo.fase === "antes" && topo.dias != null && periodo.inicio && !lConfs.error) {
      const conf = confs.find((x) => x.contrato_id === c.id);
      const pagos = (c.pagamentos_bloco ?? []).filter((p) => p.tipo === "aluguel" && !p.anulado_em);
      // Jornadas do Zeus (Z1): o prazo da vistoria de entrada vem da MESMA fonte da estadia, da confirmação e do
      // contrato — o período com os prazos do servidor (a hora das instruções de entrada, ou o prazo já gravado).
      // Antes, o período sem prazos caía na regra sem hora e o Início dizia 23:59 onde as outras diziam 14:00.
      const comPrazos = await periodoComPrazos(admin, c, papel);
      aChegar = cartaoAChegar({
        dias: topo.dias,
        inicio: periodo.inicio,
        numeroContrato: numeroPublicoContrato(c.id),
        assinadoPelasDuas: assinadoPelasDuas(c),
        valorEntrada: pagos.length ? pagos.reduce((t, p) => t + (Number(p.valor) || 0), 0) : null,
        valorCaucao: blocosOrdenados(c).filter((b) => b.status !== "nao_aceito").reduce((t, b) => t + (Number(b.caucao) || 0), 0),
        checklist: checklistDoContrato(c, papel, {
          conferencia: conf ? (conf.conferencia_respostas ?? []) : null,
          prazoConferencia: prazoDaConferencia(comPrazos),
          ocupantesPreenchidos: ((ocup ?? []) as { contrato_id: string }[]).filter((o) => o.contrato_id === c.id).length,
          instrucoesPublicadas: papel === "proprietario" ? instrucoesPreenchidas(instrucoes) : false,
        }),
        papel,
      });
    }
    out.push({ contratoId: c.id, paraUsuario: user.id, papel, imovel: c.properties?.title ?? "Imóvel", local: localDaEstadia(c), topo: topo.texto, decisoes, acoes: acoesDaFolhaDaEstadia(c.id, papel), aChegar });
  }
  return out;
}
