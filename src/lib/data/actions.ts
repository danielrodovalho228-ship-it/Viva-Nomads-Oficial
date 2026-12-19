"use server";

import { FORMA_PAGAMENTO_DONO_ATIVA } from "@/lib/flags";
import { FORMA_CAUCAO_DO_FECHAMENTO } from "@/lib/caucao";
import { DIAS_POR_MES } from "@/lib/contrato-blocos";
import { erroTituloNivel, termoDeNivelDivergente } from "@/lib/anuncio/titulo-nivel";
import { copiaDoRascunho, erroTituloDaCopia, marcaDaCopia } from "@/lib/anuncio/copiar-anuncio";
import { confortoDoImovel } from "@/lib/data/conforto-actions";
import type { NivelOuAdequacao } from "@/config/niveis";
import { diasDaCandidaturaParaContrato } from "@/lib/contrato-prazo-dias";
import { cepValido } from "@/lib/proximidades/osm";
import { camposDaCandidatura, MSG_CANDIDATURA_JA_RESPONDIDA, MSG_CANDIDATURA_NAO_ATUALIZOU } from "@/lib/candidatura/campos";
import { diasDoPeriodo, erroLimitesDoContrato, erroPrazoDoPedido } from "@/lib/estadia/prazo-do-pedido";
import { AVISO_OFENSA, termoOfensivo } from "@/lib/messages/ofensas";
import { registrarOfensa } from "@/lib/messages/ofensas-servidor";
import { moradorNoEmail } from "@/lib/notifications/morador-email-servidor";
import { idDeRascunhoValido, rascunhoDaConta, type MotivoRascunhoFechado } from "@/lib/anuncio/rascunho-nao-encontrado";
import { rascunhoCarimbado, rascunhoComHoraConhecida } from "@/lib/anuncio/salvo-fantasma";
import { verificarLinkVideo } from "@/lib/data/video-link";
import { gravarProximidades, proximidadesParaGravar, type EnderecoDoAnuncio } from "@/lib/data/proximidades-gravar";
import { MSG_DISPONIVEL_ATE_ANTES, erroJanelaDisponivel, periodoDisponivelValido } from "@/lib/anuncio/periodo-disponivel";
import { erroPrazoDoAnuncio } from "@/lib/anuncio/prazo-anuncio";
import { gravarMarca } from "@/lib/marcas/servidor";
import { perfilDonoCompleto, MSG_PERFIL_DONO_INCOMPLETO, MSG_PERFIL_SEM_LEITURA } from "@/lib/anuncio/perfil-dono";
import { atualizarRascunhoDoDono, rascunhoVazioRecente } from "@/lib/data/rascunho-dono";
import { camposDeConteudoDoRascunho } from "@/lib/data/rascunho-campos";
import { destinoPendencia } from "@/lib/anuncio/destino-pendencia";
import { TITULO_AUTOMATICO_DO_RASCUNHO } from "@/lib/anuncio/cartao-rascunho";
import { ligarMatriculaAoImovel, ligarQualificacaoAoImovel } from "@/lib/data/ligar-qualificacao";
import { colunaVideoArquivo } from "@/lib/video-anuncio";
import { caminhoDoDono, colunasDeOperacao, tipoDocParaGravar } from "@/lib/anuncio/operacao";
import { aceitaSeguroParaGravar, colunasDasRespostasDoRascunho, garantiasAceitasParaGravar, jaFoiPublicado, recusaDasRespostas } from "@/lib/anuncio/nada-nasce-decidido";
import { lerRascunhoDoDono, lerRascunhoDoDonoComErro } from "@/lib/anuncio/rascunho-do-dono";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { cookies } from "next/headers";
import { revalidarAnuncio } from "@/lib/anuncio/revalidar";
import { enviarParaRevisao } from "@/lib/central/revisao-servidor";
import { documentoPermiteEnviar } from "@/lib/central/documento-revisao";
import { createClient } from "@/lib/supabase/server";
import { dentroDoLimite, HORA, DIA as DIA_SEGUNDOS } from "@/lib/limites";
import { textoEmail, textoPlano } from "@/lib/notifications/texto-seguro";
import { corpoMensagemNova } from "@/lib/notifications/corpo-e267-restante";
import { registrarIntencaoDeAnunciar } from "@/lib/data/intencao-servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { recusaDeCoerenciaDasFotos, recusaDeCoerenciaDoAnuncio } from "@/lib/fotos/coerencia-servidor";
import { registrarAtivacao } from "@/lib/ativacao/servidor";
import type { EligibilityState, QualityState } from "@/lib/qualification";
import {
  isEligible,
  readyToLiveScore,
  tagHomeOffice,
  tagWorkLocated,
  tagCondoApproved,
} from "@/lib/qualification";
import { findNearbyWorkspaces } from "@/lib/integrations/places";
import { notify } from "@/lib/notifications";
import { ASSUNTOS } from "@/lib/notifications/assuntos";
import { escaparHtml } from "@/lib/escapar-html";
import { blocoDados } from "@/lib/notifications/modelo-email";
import { aberturaContratoPronto, contaDoContrato, contasDoContrato, linhasContrato, PROXIMO_PASSO_CONTRATO_PRONTO } from "@/lib/notifications/dados-negociacao";
import { MSG_PAUSAR_FALHOU, MSG_REATIVAR_FALHOU, donoPodeReativar, textoDaPausa, type EmAndamento } from "@/lib/anuncio/pausa";
import type { SubscriptionPlan } from "@/lib/store";
import { buildLeadNotification, LEAD_KIND_MSG, type LeadKind } from "@/lib/leads";
import { corpoDoEmailDaCandidatura } from "@/lib/data/candidatura-email";
import { linkCandidaturaDono, linkCandidaturaMorador } from "@/lib/notifications/dados-candidatura";
import { amenityRows } from "@/lib/amenities";
import { fotosDoDono, rascunhoSemFotosApagadas, urlsDoRascunho } from "@/lib/fotos-anuncio";
import { taxaDoContrato } from "@/config/planos";
import { taxaDaEstadia } from "@/lib/fechamento/proposta-do-fechamento";
import { tituloAvisoCandidatura } from "@/lib/notifications/avisos";
import { primeiroNome } from "@/lib/display-name";
import { motivoBloqueioContrato } from "@/lib/contrato-trava";
import { lerDocumento } from "@/lib/data/documento-servidor";
import { docsInquilinoCompletos } from "@/lib/data/documentos-inquilino-servidor";
import { TERMO_IA_VERSAO, validarAceiteIa } from "@/lib/anuncio/termo-ia";
import { erroBancoPT } from "@/lib/erros-banco";
import { salvarDeclaracoesConforto } from "@/lib/conforto/servidor";
import { confortoParaGravar } from "@/lib/conforto/gravacao";
import { avisarPublicacao } from "@/lib/data/avisar-publicacao";
import { INTERNET_META } from "@/lib/internet";
import { motivoDoPedido } from "@/lib/anuncio/perto-motivo";
import { getPropertyForOwner } from "@/lib/data/properties";
import { colunaAirbnb } from "@/lib/preco-justo";
import { colunasPrivacidade, type TipoAcesso } from "@/lib/anuncio/privacidade";
import { prontidaoDoImovel, fatosDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import { elegibilidadeDoRascunho } from "@/lib/anuncio/requisitos-passo10";
import { fraseDaPendencia, prontidaoAnuncio } from "@/lib/anuncio/prontidao";
import { chegadaDoRascunho, colunasChegadaEPedido, type EntradaChegadaEPedido } from "@/lib/anuncio/chegada-e-pedido";
import { atribuirLead, garantirCartao } from "@/lib/data/cartoes-servidor";
import { REF_COOKIE } from "@/lib/cartoes/compartilhar";
import type { Prontidao } from "@/lib/anuncio/prontidao";
import { guardContactInfo, DOCUMENTO_BLOQUEADO } from "@/lib/messages/contact-guard";
import { isExemplo, EXEMPLO_SEM_CONTATO } from "@/lib/demo-listing";
import { blocoConfianca, decidirPergunta, type CaminhoPergunta, type MotivoPergunta } from "@/lib/pergunta/regra";
import { confiancaDoInteressado, identidadeDoProprietario, identidadesDaPergunta, tectosDaPergunta } from "@/lib/pergunta/servidor";
import { taparContactosDaPergunta } from "@/lib/pergunta/tapar";
import { urlEntrada as urlEntrar } from "@/lib/auth/entrada";
import { conversationId as idConversa } from "@/lib/messages/conversation-id";
import { MSG_CONTATO_BLOQUEADO, temContato } from "@/lib/respostas/regras";
import { SITE_URL } from "@/lib/site";
import type { Property, Proximity } from "@/lib/types";
import { hojeBR } from "@/lib/utils";
import { validarInicioEstadia } from "@/lib/inicio-estadia";
import { HREF_CONTRATO_DA_ESTADIA } from "@/lib/estadia/estadia";
import {
  resumoContrato,
  resumoContratoEmDias,
  encadearDatas,
  MESES_POR_BLOCO_PADRAO,
  PRAZO_MIN_MESES,
  PRAZO_MAX_MESES,
  PRAZO_MAX_DIAS,
  type BlocoComDatas,
} from "@/lib/contrato-blocos";
import { diasMaxEstadiaVigente, diasValidos } from "@/lib/estadia-em-dias";
import { erroRegrasPets, normalizarRegrasPets } from "@/lib/anuncio/pets-regras";
import { normalizarFicha, type FichaDentro } from "@/lib/ficha-dentro/ficha-dentro";
import { normalizarLimpezaEstadia } from "@/lib/anuncio/limpeza-estadia";
import { fumoParaSmokingAllowed, normalizarRegrasCasa } from "@/lib/anuncio/regras-casa";
import { normalizarDetalhes } from "@/lib/anuncio/detalhes-anuncio";
import { normalizarLimites, normalizarNegociacao } from "@/lib/anuncio/negociacao";
import { mbpsValido } from "@/lib/anuncio/sugestoes-cadastro";
import { urlsDeFotosDoRascunho } from "@/lib/minimizacao/fotos-rascunho";
import { excluirRascunhoDoDono } from "@/lib/data/excluir-rascunho-servidor";
import { apagarFotosDoAnuncio, arquivosDoDono, ligarHashesAoImovel } from "@/lib/minimizacao/fotos-anuncio";
import { videoTourPermitido } from "@/lib/video-tour";
import { validarGarantia, type GarantiaContrato } from "@/lib/guarantees";
import { PROPOSTA_FORA_DO_FECHAMENTO, marcarPropostaEmContrato, preAceiteExpiradoDoLead, propostaDoFechamentoDoLead } from "@/lib/data/propostas-servidor";
import { contratoDoFechamentoDoLead } from "@/lib/data/fechamento-servidor";
import { MSG_PRE_ACEITE_EXPIRADO } from "@/lib/data/pre-aceite-fechamento";
import { AceiteSemCopia, aluguelSemProposta, tratarAceiteSemCopia } from "@/lib/contrato/valores-do-aceite-servidor";
import { MSG_VALORES_SEM_CONFERIR, taxaDoLeadDoDono } from "@/lib/data/taxa-dono-servidor";
import { conflitoNoImovel } from "@/lib/data/periodo-servidor";
import { ERRO_SOBREPOSICAO_PG } from "@/lib/contrato-periodo";
import { validarOcupantes } from "@/lib/candidaturas/ocupantes";
import { anotarInteresseDoDono, bloqueioPorCidade } from "@/lib/cidades-liberadas/servidor";
import { MUNICIPIOS } from "@/lib/municipios";
import { avisarAdminsDocumentoRecebido } from "@/lib/data/aviso-documento-recebido";
import { aplicarPontoChacara, gravarChacara } from "@/lib/anuncio/chacara-servidor";
import {
  caminhoDoDonoValido,
  documentoJaNaFila,
  documentoNoSalvar,
  hashValido,
  limparTitularDocumento,
  linhaDoEnvio,
  salvarNaMesmaLinha,
  CAMPOS_FIXOS_DA_FILA,
} from "@/lib/documento/fila-envio";
import { estadoDocumentos, linhasParaLigar } from "@/lib/documento/vigente";
import { urlDaConversa } from "@/lib/notifications/url-conversa";

type ActionResult = {
  ok: boolean;
  demo?: boolean;
  id?: string;
  error?: string;
  /** E445: termo ofensivo — a tela pede confirmação. */
  ofensa?: boolean;
  /** Central, fatia 1b: o anúncio novo foi enviado para a revisão (não está no ar). */
  emRevisao?: boolean;
};

/** Persiste o checklist de qualificação (Fase 4). */
/** Nome do titular digitado pelo dono (só texto, até 150 caracteres). */
const limparTitular = limparTitularDocumento;

export async function saveQualification(
  elig: EligibilityState,
  quality: QualityState,
  documentPath?: string | null,
  documentHash?: string | null,
  /** Imóvel qualificado (`/qualificar?imovel=<id>`). Sem ele, a qualificação
   *  fica à espera e é ligada ao PRÓXIMO imóvel criado (createProperty). */
  propertyId?: string | null
): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };

  // A qualificação é do IMÓVEL: só de um imóvel do próprio dono (o banco
  // confere de novo — 0060).
  if (propertyId) {
    if (!UUID_RE.test(propertyId)) return { ok: false, error: "Imóvel inválido." };
    const { data: prop } = await supabase
      .from("properties")
      .select("id")
      .eq("id", propertyId)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!prop) return { ok: false, error: "Imóvel não encontrado." };
  }

  // Prompt 35A, item 1: o documento já entrou na fila no ENVIO (enviarDocumentoParaConferencia)? Então esta
  // linha grava SEM documento e o banco herda o da linha anterior (0072) — sem segundo item na fila nem segundo
  // aviso. Arquivo que ainda não está na fila segue o caminho de antes (entra "em análise" e avisa).
  let ultimoQ = supabase.from("qualification_checklists").select("id, document_path, document_status").eq("owner_id", user.id);
  ultimoQ = propertyId ? ultimoQ.eq("property_id", propertyId) : ultimoQ.is("property_id", null);
  const { data: ultimo, error: erroUltimo } = documentPath
    ? await ultimoQ.order("created_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null, error: null };
  // Leitura falha não vira "arquivo novo": o mesmo documento entraria de novo na fila (e a equipe seria avisada outra vez).
  if (erroUltimo) return { ok: false, error: "Não foi possível salvar a qualificação agora. Tente de novo." };
  // E-DOC-VIGENTE (Relay 47): arquivo novo com documento aprovado entra em análise numa linha nova; o aprovado segue
  // vigente (linha própria, intocada) até o novo ser aprovado. Nada a barrar aqui.
  const doc = documentoNoSalvar((ultimo?.document_path as string | null | undefined) ?? null, documentPath ?? null);
  const docGravado = doc.gravarPath;

  const eligible = isEligible(elig);
  const ready_to_live_score = readyToLiveScore(quality);

  const linha = {
    owner_id: user.id,
    property_id: propertyId ?? null,
    furnished: elig.furnished,
    accepts_30days: elig.accepts30days,
    iptu_ok: elig.iptuOk,
    habitable: elig.habitable,
    is_owner_or_agent: elig.isOwnerOrAgent,
    condo_allows: elig.condoAllows || "unknown",
    // Caminho do documento no bucket PRIVADO (migration 0041). Só a referência
    // — a exibição usa URL assinada. null quando não enviado: aí o banco herda o
    // documento (e a revisão) da qualificação anterior do mesmo imóvel (0072).
    document_path: docGravado,
    // Impressão digital do arquivo (0044) — detecta reuso entre contas na
    // conferência. Carimbo de quando foi enviado (distinto do created_at).
    document_hash_sha256: docGravado ? (documentHash ?? null) : null,
    document_uploaded_at: docGravado ? new Date().toISOString() : null,
    // Anti-fraude (migration 0042): documento enviado entra "em análise"; um
    // admin aprova/recusa. Só aprovado libera Publicar. O banco decide (0060/0072).
    document_status: docGravado ? "pending" : "none",
    eligible,
    // Selo base + etiquetas (Atualização 11)
    ready_to_live_score,
    ready_to_live_badge: ready_to_live_score >= 70,
    tag_home_office: tagHomeOffice(quality),
    tag_work_located: tagWorkLocated(quality),
    tag_condo_approved: tagCondoApproved(elig),
    internet_tier: quality.internetTier in INTERNET_META ? quality.internetTier : null,
    status: eligible ? "approved" : "not_eligible",
  };
  // O estado completo da tela (0072) — para o /qualificar abrir preenchido.
  const formulario = { versao: 1, elig: { ...elig, titularDocumento: limparTitular(elig.titularDocumento) }, quality };

  // Prompt 36, item 3a: o envio já pôs ESTE arquivo na fila e ele ainda está em análise → atualiza a MESMA linha
  // (respostas + formulário com o titular), sem criar outra. O gatilho da 0072 não deixa o dono alterar a linha
  // gravada; por isso grava pelo cliente de serviço, preso ao id E ao dono, e sem tocar no documento nem na revisão.
  if (salvarNaMesmaLinha(ultimo, documentPath)) {
    const servico = createAdminClient();
    if (servico) {
      const respostas: Record<string, unknown> = { ...linha };
      for (const k of CAMPOS_FIXOS_DA_FILA) delete respostas[k];
      const { data: upd, error: erroUpd } = await servico
        .from("qualification_checklists")
        .update({ ...respostas, formulario })
        .eq("id", ultimo.id)
        .eq("owner_id", user.id)
        .eq("document_status", "pending")
        .select("id");
      if (!erroUpd && upd?.length) return { ok: true, id: ultimo.id };
      if (erroUpd) console.error("[saveQualification] falha ao atualizar a linha da fila:", erroUpd.message);
    }
  }

  let { data, error } = await supabase
    .from("qualification_checklists")
    .insert({ ...linha, formulario })
    .select("id")
    .single();
  // Sem a 0072 aplicada a coluna não existe: grava sem o formulário.
  if (error && (error.code === "PGRST204" || /formulario/.test(error.message))) {
    ({ data, error } = await supabase.from("qualification_checklists").insert(linha).select("id").single());
  }

  if (error) {
    // Nunca mostra a mensagem técnica do banco (em inglês) ao proprietário.
    console.error("[saveQualification] falha ao gravar:", error.message);
    return { ok: false, error: "Não foi possível salvar a qualificação agora. Tente novamente em instantes." };
  }

  // Documento NOVO entrou na fila → avisa os admins (best-effort; nunca trava nem
  // vaza dados do documento — só o fato de que há item para conferir). Só
  // admins que ligaram "receber alertas" na Conta (ordem 27cfd36a).
  if (doc.avisarAdmins) await avisarAdminsDocumentoRecebido();
  // E268-B: a qualificação antes do Passo 1 também é o começo do anúncio.
  await registrarIntencaoDeAnunciar(supabase, user.id);
  return { ok: true, id: (data as { id: string }).id };
}

/**
 * Prompt 35A, item 1 — DOCUMENTO ENFILEIRADO NO ENVIO. Chamada pelo /qualificar logo depois do
 * /api/upload/documento: grava a linha da qualificação com o documento "em análise" (document_status 'pending',
 * caminho, impressão digital e data do envio), herdando as respostas da qualificação anterior do MESMO imóvel, e
 * avisa os admins (documento_recebido). Assim o documento entra na fila de /admin/documentos mesmo que a pessoa
 * saia da tela sem concluir. Sem imóvel (`propertyId` nulo): a linha fica à espera e se liga ao próximo imóvel
 * criado (mesma regra do saveQualification); a fila mostra "Documento sem imóvel ligado".
 * Idempotente: o mesmo arquivo já na fila não cria outra linha nem outro aviso. Grava com o cliente da pessoa —
 * o banco força o 'pending' e confere o imóvel (0060/0072).
 */
export async function enviarDocumentoParaConferencia(
  propertyId: string | null,
  path: string,
  hash: string | null,
  /** Prompt 36, item 3a: o nome do titular escrito no campo NO MOMENTO do envio (vai para formulario.elig). */
  titularDocumento?: string | null
): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta para enviar o documento." };
  if (!caminhoDoDonoValido(path, user.id)) return { ok: false, error: "Documento inválido. Envie o arquivo de novo." };
  if (propertyId) {
    if (!UUID_RE.test(propertyId)) return { ok: false, error: "Imóvel inválido." };
    const { data: prop } = await supabase
      .from("properties")
      .select("id")
      .eq("id", propertyId)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!prop) return { ok: false, error: "Imóvel não encontrado." };
  }
  if (!(await dentroDoLimite(`doc-fila:${user.id}`, 30, DIA_SEGUNDOS))) {
    return { ok: false, error: "Muitos envios de documento hoje. Tente novamente amanhã." };
  }

  // Respostas da qualificação anterior do MESMO imóvel (ou da que está à espera): a linha nova só troca o documento.
  let q = supabase.from("qualification_checklists").select("*").eq("owner_id", user.id);
  q = propertyId ? q.eq("property_id", propertyId) : q.is("property_id", null);
  const { data: anterior, error: erroAnterior } = await q.order("created_at", { ascending: false }).limit(1).maybeSingle();
  // Leitura falha não vira "sem qualificação anterior": duplicaria o item na fila (e o aviso à equipe) e a linha nova
  // perderia as respostas já dadas.
  if (erroAnterior) return { ok: false, error: "Não foi possível enviar o documento agora. Tente de novo." };
  // E-DOC-VIGENTE (Relay 47): com documento aprovado, o novo entra em análise numa linha nova e o aprovado segue
  // vigente até o novo ser aprovado (a decisão do admin só mexe nas linhas pendentes do arquivo novo).
  if (anterior && documentoJaNaFila(anterior.document_path as string | null, path)) {
    return { ok: true, id: anterior.id as string };
  }

  const linha = linhaDoEnvio((anterior as Record<string, unknown> | null) ?? null, {
    ownerId: user.id,
    propertyId: propertyId ?? null,
    path,
    hash: hashValido(hash),
    agora: new Date(),
    titular: titularDocumento,
  });
  const { data, error } = await supabase.from("qualification_checklists").insert(linha).select("id").single();
  if (error || !data) {
    console.error("[enviarDocumentoParaConferencia] falha ao gravar:", error?.message ?? "sem linha");
    return { ok: false, error: "Não foi possível colocar o documento na fila de conferência agora. Tente de novo." };
  }
  await avisarAdminsDocumentoRecebido();
  return { ok: true, id: (data as { id: string }).id };
}

export type DocumentStatus = "none" | "pending" | "approved" | "rejected";

/**
 * Estado da verificação do documento do proprietário logado (última
 * qualificação). O editor usa isto para o portão de Publicar (item 1 do QA):
 * só `approved` libera. Em demo/preview (sem Supabase) devolve `approved` para
 * não travar os fluxos de demonstração.
 */
export async function getMyDocumentStatus(
  propertyId?: string | null
): Promise<{ status: DocumentStatus; reason: string | null; novo: "pending" | "rejected" | null; motivoNovo: string | null }> {
  const supabase = await createClient();
  if (!supabase) return { status: "approved", reason: null, novo: null, motivoNovo: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "none", reason: null, novo: null, motivoNovo: null };
  // Por IMÓVEL: a qualificação dele; imóvel novo: a qualificação à espera
  // (ainda sem imóvel), que será ligada a ele ao criar.
  const q = await qualificacaoDoImovel(supabase, user.id, propertyId ?? null);
  return {
    status: q.status,
    reason: q.status === "approved" ? null : (q.linha?.document_review_reason ?? null),
    // E-DOC-VIGENTE: com aprovado vigente, o envio mais novo (em análise ou recusado) aparece à parte.
    novo: q.emAnalise ? "pending" : q.novoRecusado ? "rejected" : null,
    motivoNovo: q.novoRecusado?.document_review_reason ?? null,
  };
}

/**
 * Qualificação já salva deste imóvel (ou a que está à espera), para o
 * /qualificar abrir PREENCHIDO. Usa o formulário completo (0072); em linhas
 * antigas, refaz os requisitos pelas colunas. `temDocumento`: já há documento
 * enviado — a tela não pede de novo (salvar sem documento novo o mantém).
 */
export async function carregarQualificacao(
  propertyId?: string | null
): Promise<{ elig: EligibilityState; quality: Partial<QualityState> | null; temDocumento: boolean } | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (propertyId && !UUID_RE.test(propertyId)) return null;
  let q = supabase.from("qualification_checklists").select("*").eq("owner_id", user.id);
  q = propertyId ? q.eq("property_id", propertyId) : q.is("property_id", null);
  const { data } = await q.order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return propertyId ? qualificacaoDoRascunhoSalvo(supabase, user.id, propertyId) : null;
  const temDocumento = !!data.document_path;
  const form = (data.formulario ?? null) as { elig?: Partial<EligibilityState>; quality?: Partial<QualityState> } | null;
  const condo = data.condo_allows as string | null;
  const elig: EligibilityState = {
    furnished: form?.elig?.furnished ?? !!data.furnished,
    accepts30days: form?.elig?.accepts30days ?? !!data.accepts_30days,
    iptuOk: form?.elig?.iptuOk ?? !!data.iptu_ok,
    habitable: form?.elig?.habitable ?? !!data.habitable,
    isOwnerOrAgent: form?.elig?.isOwnerOrAgent ?? !!data.is_owner_or_agent,
    hasDocument: temDocumento,
    titularDocumento: typeof form?.elig?.titularDocumento === "string" ? form.elig.titularDocumento : undefined,
    condoAllows: (form?.elig?.condoAllows ??
      (condo === "yes" || condo === "no" || condo === "unknown" ? condo : "")) as EligibilityState["condoAllows"],
  };
  const quality: Partial<QualityState> | null =
    form?.quality ?? (data.internet_tier ? { internetTier: data.internet_tier as QualityState["internetTier"] } : null);
  return { elig, quality, temDocumento };
}

/**
 * E506: o rascunho ainda não tem linha em qualification_checklists (ela é gravada ao publicar) — a qualificação dele está
 * nas declarações do Passo 10 (draft_data). Sem isto, /qualificar abria "0/6 requisitos" num rascunho "100% pronto".
 * Mesma regra do assistente e do Início (elegibilidadeDoRascunho). Só rascunho do PRÓPRIO dono; falha → null (vazio).
 */
async function qualificacaoDoRascunhoSalvo(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  ownerId: string,
  propertyId: string
): Promise<{ elig: EligibilityState; quality: Partial<QualityState> | null; temDocumento: boolean } | null> {
  const { data: prop } = await supabase.from("properties").select("id").eq("id", propertyId).eq("owner_id", ownerId).eq("status", "draft").maybeSingle();
  if (!prop) return null;
  const [{ data: priv }, fatosMapa] = await Promise.all([
    supabase.rpc("property_private_details", { prop_id: propertyId }),
    fatosDosImoveis(supabase, ownerId, [propertyId]).catch(() => null),
  ]);
  const fatos = fatosMapa?.get(propertyId);
  const linha = Array.isArray(priv) ? priv[0] : priv;
  const elig = fatos ? elegibilidadeDoRascunho((linha as { draft_data?: unknown } | null)?.draft_data, fatos) : null;
  if (!elig || !fatos) return null;
  return { elig, quality: null, temDocumento: fatos.documento !== "none" };
}

/** Título e endereço de um imóvel do PRÓPRIO dono (cabeçalho do /qualificar). */
export async function resumoImovelDoDono(
  id: string
): Promise<{ id: string; titulo: string; local: string; rascunho: boolean } | null> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(id)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("properties")
    .select("id, title, address, city, status")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id as string,
    titulo: (data.title as string) || "Imóvel sem título",
    // E429: o bairro como gravado ("Minas Gerais" é bairro de Uberlândia).
    local: [((data.address as string | null) ?? "").trim(), data.city].filter(Boolean).join(", "),
    rascunho: data.status === "draft",
  };
}

type LinhaQualificacaoDoc = { id: string; document_status: string | null; document_review_reason: string | null };

/**
 * Documento que vale para um imóvel (qualificações LIGADAS a ele; imóvel ainda não criado: as do dono ainda sem
 * imóvel). Nunca a de outro imóvel. E-DOC-VIGENTE (Relay 47): vale a APROVADA mais recente (vigente); um envio
 * mais novo fica em análise (ou recusado) sem rebaixar o vigente. Sem aprovada, vale a mais recente.
 */
async function qualificacaoDoImovel(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  ownerId: string,
  propertyId: string | null
) {
  let q = supabase
    .from("qualification_checklists")
    .select("id, document_status, document_review_reason")
    .eq("owner_id", ownerId);
  q = propertyId ? q.eq("property_id", propertyId) : q.is("property_id", null);
  const { data } = await q.order("created_at", { ascending: false }).limit(200);
  return estadoDocumentos((data ?? []) as LinhaQualificacaoDoc[]);
}

/**
 * E593: o CEP válido do rascunho (draft_data.cep), lido antes de publicar; null se não houver. ORDEM-DUET-1894: pelo
 * leitor único do rascunho (lerRascunhoDoDono — a RPC que só entrega o draft_data ao dono).
 */
async function cepDoRascunhoDoImovel(supabase: Parameters<typeof lerRascunhoDoDono>[0], id: string): Promise<string | null> {
  const d = (await lerRascunhoDoDono(supabase, id)) ?? {};
  return cepValido(typeof d.cep === "string" ? d.cep : null);
}

/** Cria um imóvel (Fase 5), exigindo um checklist aprovado. */
export interface PropertyInput {
  title: string;
  description: string;
  propertyType: string;
  city: string;
  neighborhood: string;
  bedrooms: number;
  bathrooms: number;
  areaM2: number;
  minPeriodDays: number;
  monthlyPrice: number;
  /** Preço mensal equivalente no Airbnb (opcional) — base do selo "Preço justo" (0130). */
  airbnbMonthlyPrice?: number;
  readyToLiveScore: number;
  tagHomeOffice?: boolean;
  tagWorkLocated?: boolean;
  tagCondoApproved?: boolean;
  /** E1322: null = o dono ainda não respondeu quem opera (a resposta vive no rascunho; publicar exige a resposta). */
  ownershipType?: "own" | "subleased" | "managed" | null;
  subleaseAuthorized?: boolean;
  subleaseDocUrl?: string;
  /** Administrado: "contrato_gestao" ou "procuracao" (0234). */
  subleaseDocTipo?: string;
  /** Privacidade e acesso (ordem f92bc582). Ausente = não mexe no que já está gravado. */
  semCamerasInterior?: boolean;
  camerasExternas?: string;
  tipoAcesso?: string | null;
  senhaTrocadaEstadia?: boolean;
  utilitiesMode?: "fixed" | "real";
  utilitiesEstimate?: number;
  issuesInvoice?: boolean;
  acceptsInsurance?: boolean;
  /** Faixas de prazo aceitas (temporada, media_estadia, longa). */
  faixasAceitas?: string[];
  /** Garantias que o proprietário aceita (caucao_avista, caucao_parcelada, titulo, seguro_fianca). */
  garantiasAceitas?: string[];
  prepFee?: number;
  lat?: number;
  lng?: number;
  photoUrls?: string[];
  videoUrl?: string;
  /** Vídeo enviado (ordem 8681ae95): caminho "<uid>/<arquivo>" no bucket anuncio-videos. Ausente = não mexe; "" = remove. */
  videoArquivo?: string;
  /**
   * Salvar como rascunho (não publicar). Padrão: false = publica direto.
   * Publicar grava status "active" — é o que torna o imóvel visível na busca
   * pública (que filtra status='active'). Rascunho fica "draft" e só aparece
   * no painel do dono.
   */
  asDraft?: boolean;
  /** Aceite do termo de IA (obrigatório ao publicar; validado e gravado no servidor). */
  aceiteIa?: unknown;
  /**
   * Prompt 59: chaves do padrão mínimo de conforto que o dono marcou (gravadas no servidor antes do portão).
   * 59-C1: só vale com `confortoMexido: true` (o dono mexeu no checklist nesta sessão, depois de carregar o que já
   * estava salvo). Ausente = não mexe; nunca desmarca por omissão.
   */
  confortoConfirmados?: string[];
  confortoMexido?: boolean;
  // ── Enriquecimento (FASE 1/2) — gravados best-effort (requer migrações 0018/0019) ──
  parkingSpots?: number;
  condoFee?: number;
  descricaoGeradaPorIa?: boolean;
  availableFrom?: string;
  availableUntil?: string;
  maxPeriodDays?: number;
  furnished?: boolean;
  petsAllowed?: boolean;
  /** Regras de pets do proprietário (validadas no servidor; requer migração 0119). */
  petsRegras?: unknown;
  /** E660: ficha do que tem dentro (camas/ar por quarto, enxoval, cozinha); normalizada no servidor (0316). */
  fichaDentro?: unknown;
  /** Pacote de limpeza durante a estadia; validado no servidor (0144). */
  limpezaEstadia?: unknown;
  /** CAMPOS-1: regras da casa estruturadas (silêncio, fumo, festas, visitas); validadas no servidor (0233). */
  regrasCasa?: unknown;
  /** CAMPOS-2: detalhes opcionais do anúncio (só os grupos ligados); validados no servidor (0235). */
  detalhesAnuncio?: unknown;
  /**
   * Rua, número e complemento (complemento do prompt 23): vão para a coluna RESTRITA exact_address (nunca pública;
   * lida só pelo dono, admin, inquilino aceito e o morador de visita presencial confirmada). Vazio = não mexe.
   */
  enderecoExato?: string;
  /** PERTO-B: o endereço do anúncio para calcular a distância dos lugares (CEP, rua, número, cidade, UF). */
  enderecoProximidades?: EnderecoDoAnuncio;
  /** TIPO-CHACARA-B: acesso, tipo de internet e o ponto marcado pelo dono (só para o tipo chácara/sítio). */
  chacara?: { acesso?: string; internet?: string; ponto?: { lat: number; lng: number } | null } | null;
  /** Negociação pública do anúncio (0152), validada em lib/anuncio/negociacao. */
  negociacao?: unknown;
  /** Limites PRIVADOS da negociação (0152): só o dono lê; nunca vão ao anúncio. */
  limitesNegociacao?: unknown;
  /** Velocidade da internet informada (Mbps), opcional (0152). */
  internetMbps?: unknown;
  smokingAllowed?: boolean;
  childrenAllowed?: boolean;
  /** 61-B (0225): tipo de entrada (público), mensagem a quem vai pedir e "o que considerar antes de pedir". */
  tipoEntrada?: string | null;
  mensagemParaPedido?: string | null;
  considerarAntes?: string[];
  considerarAntesTexto?: string | null;
  maxGuests?: number;
  /** Chaves de comodidade selecionadas (catálogo único). */
  amenityKeys?: string[];
  /** Proximidades Google curadas (só place_id + categoria + rótulo). */
  googlePlaces?: { placeId: string; categoria: string; rotulo?: string }[];
  /** Proximidades manuais (nome + distância digitados). */
  /** PERTO-B: lugares do OSM (origem "osm", conferidos no servidor pela busca do CEP) e manuais (com o endereço do lugar). */
  proximities?: Proximity[];
}

/** E660: grava a ficha do que tem dentro. Sem ficha no envio (edição antiga) = não mexe na que já existe. */
async function gravarFichaDentro(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>, ownerId: string, propertyId: string, bruto: unknown) {
  if (bruto === undefined) return;
  const ficha = normalizarFicha(bruto);
  const { error } = await supabase.from("properties").update({ ficha_dentro: ficha }).eq("id", propertyId).eq("owner_id", ownerId);
  if (error) console.error("[ficha-dentro] gravar falhou:", error.message);
}

/**
 * Grava a declaração de privacidade/acesso (0116) em UPDATE à parte, como os
 * demais campos extras: sem a migração o erro é só logado (e a prontidão não
 * barra, pois a coluna não existe). Valida a forma no servidor.
 */
async function gravarPrivacidade(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  ownerId: string,
  id: string,
  input: PropertyInput
): Promise<void> {
  if (input.semCamerasInterior === undefined) return;
  try {
    const { error } = await supabase
      .from("properties")
      .update(
        colunasPrivacidade({
          semCamerasInterior: input.semCamerasInterior,
          camerasExternas: input.camerasExternas,
          tipoAcesso: input.tipoAcesso as TipoAcesso | null | undefined,
          senhaTrocadaEstadia: input.senhaTrocadaEstadia,
        })
      )
      .eq("id", id)
      .eq("owner_id", ownerId);
    if (error) console.error("[gravarPrivacidade]", error.code, error.message);
  } catch (e) {
    console.error("[gravarPrivacidade] erro:", e);
  }
}

/**
 * 61-B: tipo de entrada, mensagem a quem vai pedir e "o que considerar" em UPDATE à parte (como a privacidade): sem a
 * 0225 o erro é só logado. A forma já foi validada por colunasChegadaEPedido antes de gravar o resto.
 */
async function gravarChegadaEPedido(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  ownerId: string,
  id: string,
  entrada: EntradaChegadaEPedido
): Promise<void> {
  const r = colunasChegadaEPedido(entrada);
  if (!r.ok || Object.keys(r.colunas).length === 0) return;
  try {
    const { error } = await supabase.from("properties").update(r.colunas).eq("id", id).eq("owner_id", ownerId);
    if (error) console.error("[gravarChegadaEPedido]", error.code, error.message);
  } catch (e) {
    console.error("[gravarChegadaEPedido] erro:", e);
  }
}

/**
 * Trava de cidades liberadas (ordem 335b4064): publicar só em cidade liberada. Vale no servidor; rascunho não passa
 * por aqui. Em cidade fechada, grava o interesse do dono e devolve o convite.
 */
async function cidadeFechada(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  userId: string,
  cidade: string,
): Promise<string | null> {
  const msg = await bloqueioPorCidade(supabase, cidade);
  if (msg) await anotarInteresseDoDono(supabase, userId, cidade, MUNICIPIOS);
  return msg;
}

/**
 * Portão final do Publicar: a MESMA prontidão de Meus imóveis, Visão geral, FAQ
 * e Viva (lib/anuncio/prontidao), lida do banco depois de salvar. Só os itens
 * obrigatórios barram; selo, vídeo e demais opcionais nunca.
 */
async function faltaParaPublicar(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  ownerId: string,
  id: string
): Promise<string | null> {
  const pr = await prontidaoDoImovel(supabase, ownerId, id);
  if (!pr) return "Imóvel não encontrado.";
  if (pr.podePublicar) return null;
  return `Ainda falta para publicar: ${pr.faltam.join("; ")}.`;
}

/**
 * Publicar exige o termo de IA aceito (ordem 04e2fe5e, item 5): valida a forma e
 * grava o aceite do PRÓPRIO dono (a RLS confere o dono do imóvel). Devolve o
 * texto do erro, ou null quando está tudo certo.
 */
async function exigirAceiteIa(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  propertyId: string,
  aceiteIa: unknown,
  ownerId: string,
): Promise<string | null> {
  const v = validarAceiteIa(aceiteIa);
  // L2-B item 23: quem já aceitou a versão atual (termo_ia_aceites) não marca de novo; o servidor confere aqui, nunca
  // pela palavra do navegador.
  const jaAceitou = v.ok ? false : await termoIaAceitoNoServidor(supabase, ownerId);
  if (!v.ok && !jaAceitou) return "Marque a confirmação de que você revisou o anúncio para publicar.";
  const aceite = v.ok ? v.aceite : { versao: TERMO_IA_VERSAO, camposGeradosIa: [], camposEditados: [] };
  const { error } = await supabase.from("anuncio_aceites_ia").insert({
    property_id: propertyId,
    versao_termo: aceite.versao,
    campos_gerados_ia: aceite.camposGeradosIa,
    campos_editados: aceite.camposEditados,
  });
  if (error) return "Não foi possível registrar a sua confirmação. Tente novamente.";
  if (v.ok) await gravarAceiteTermoIa(supabase, ownerId);
  return null;
}

/** O dono já aceitou a versão ATUAL do termo (L2-B item 23)? Sem a 0241 aplicada: não (pede a caixa, como antes). */
async function termoIaAceitoNoServidor(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>, ownerId: string): Promise<boolean> {
  const { data, error } = await supabase.from("termo_ia_aceites").select("versao").eq("user_id", ownerId).eq("versao", TERMO_IA_VERSAO).maybeSingle();
  return !error && !!data;
}

/** Grava o aceite do dono para a versão atual (uma linha por versão; repetir não é erro). Best-effort. */
async function gravarAceiteTermoIa(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>, ownerId: string): Promise<void> {
  try {
    if (await termoIaAceitoNoServidor(supabase, ownerId)) return;
    await supabase.from("termo_ia_aceites").insert({ user_id: ownerId, versao: TERMO_IA_VERSAO });
  } catch {
    /* 0241 ausente: o aceite por anúncio continua valendo */
  }
}

/**
 * Negociação (pública), limites privados e velocidade da internet (0152) — prompt 10 + prompt 17 §8. Best-effort:
 * sem a migração aplicada o cadastro segue igual. Os limites ficam numa tabela só do dono (RLS) e nunca vão ao anúncio.
 */
async function gravarNegociacao(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  ownerId: string,
  id: string,
  input: PropertyInput,
): Promise<void> {
  if ("negociacao" in input || "internetMbps" in input) {
    try {
      const campos: Record<string, unknown> = {};
      if ("negociacao" in input) campos.negociacao = normalizarNegociacao(input.negociacao);
      if ("internetMbps" in input) campos.internet_mbps = mbpsValido(input.internetMbps);
      await supabase.from("properties").update(campos).eq("id", id).eq("owner_id", ownerId);
    } catch {
      /* migração 0152 ausente */
    }
  }
  if ("limitesNegociacao" in input) {
    try {
      const l = normalizarLimites(input.limitesNegociacao);
      if (l.valorMinimo === null && l.limpezasMax === null) {
        await supabase.from("property_negociacao_limites").delete().eq("property_id", id).eq("owner_id", ownerId);
      } else {
        await supabase.from("property_negociacao_limites").upsert({
          property_id: id,
          owner_id: ownerId,
          valor_minimo: l.valorMinimo,
          limpezas_max: l.limpezasMax,
          atualizado_em: new Date().toISOString(),
        });
      }
    } catch {
      /* migração 0152 ausente */
    }
  }
}

/**
 * Grava só os limites PRIVADOS da negociação de um rascunho do próprio dono (o autosave não os põe no JSON do
 * rascunho, para nunca irem a uma coluna legível por outros).
 */
export async function salvarLimitesNegociacao(id: string, limites: unknown): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Imóvel inválido." };
  await gravarNegociacao(supabase, user.id, id, { limitesNegociacao: limites } as PropertyInput);
  return { ok: true };
}

/** Limites privados da negociação de um imóvel do PRÓPRIO dono (para o cadastro abrir preenchido). */
export async function carregarLimitesNegociacao(id: string): Promise<{ valorMinimo: number | null; limpezasMax: number | null }> {
  const vazio = { valorMinimo: null, limpezasMax: null };
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(id)) return vazio;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return vazio;
  try {
    const { data } = await supabase
      .from("property_negociacao_limites")
      .select("valor_minimo, limpezas_max")
      .eq("property_id", id)
      .eq("owner_id", user.id)
      .maybeSingle();
    return normalizarLimites({ valorMinimo: data?.valor_minimo, limpezasMax: data?.limpezas_max });
  } catch {
    return vazio;
  }
}

export async function createProperty(entrada: PropertyInput): Promise<ActionResult> {
  // TIPO-CHACARA-B: o ponto marcado pelo dono vale no lugar da geocodificação do endereço.
  const input = aplicarPontoChacara(entrada);
  // E429: o nome do bairro não é recusado no servidor ("Minas Gerais" é bairro oficial de Uberlândia).
  // E137: janela de datas menor que a duração mínima = imóvel impossível de alugar.
  // E2408: a estadia do anúncio fica nos 30 a 180 dias da plataforma (a máxima vazia = sem limite escrito).
  const erroPrazo = erroPrazoDoAnuncio(input.minPeriodDays, input.maxPeriodDays);
  if (erroPrazo) return { ok: false, error: erroPrazo };
  const janelaCurta = erroJanelaDisponivel(input.availableFrom, input.availableUntil, input.minPeriodDays);
  if (janelaCurta) return { ok: false, error: janelaCurta };
  // E263-A: as condições de pets (todas opcionais) são validadas aqui; a tela só repete os limites.
  const erroPets = input.petsAllowed ? erroRegrasPets(input.petsRegras) : null;
  if (erroPets) return { ok: false, error: erroPets };
  // Tour em vídeo (ordem 6f964617): só YouTube/Vimeo em https, validado no servidor.
  if (input.videoUrl?.trim() && !videoTourPermitido(input.videoUrl)) {
    return { ok: false, error: "O vídeo precisa ser um link do YouTube ou do Vimeo." };
  }
  const chegada = colunasChegadaEPedido(input);
  if (!chegada.ok) return { ok: false, error: chegada.erro };
  // E814: anúncio novo ainda não tem nível calculado — nenhum termo de nível ("premium", "conforto") no título.
  const erroNivelNovo = erroTituloNivel(input.title ?? "", null);
  if (erroNivelNovo) return { ok: false, error: erroNivelNovo };
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };

  // F45: publicar exige perfil de proprietário completo (nome e telefone) — checado
  // aqui no servidor; a conta pode ser dona e inquilina, então a tela só avisa.
  if (!input.asDraft) {
    // Estados vazios: falha ao ler o perfil não vira "complete seu perfil" (o dono com perfil completo ia procurar o que falta).
    const { data: perfil, error: ePerfil } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
    if (ePerfil) return { ok: false, error: MSG_PERFIL_SEM_LEITURA };
    if (!perfilDonoCompleto(perfil as { full_name: string | null; phone: string | null } | null)) {
      return { ok: false, error: MSG_PERFIL_DONO_INCOMPLETO };
    }
    const fechada = await cidadeFechada(supabase, user.id, input.city);
    if (fechada) return { ok: false, error: `${fechada} Você pode salvar como rascunho.` };
    // E1322: o anúncio novo publica só com as respostas explícitas (quem opera, quando fica livre, consumo).
    const semRespostas = recusaDasRespostas({
      jaPublicado: false,
      propertyType: input.propertyType,
      ownershipType: input.ownershipType,
      availableFrom: input.availableFrom,
      utilitiesMode: input.utilitiesMode,
      utilitiesEstimate: input.utilitiesEstimate,
    });
    if (semRespostas) return { ok: false, error: `${semRespostas} Você pode salvar como rascunho.` };
  }

  // Portão anti-fraude NO SERVIDOR (item 1): publicar (status active) exige a
  // última qualificação com documento APROVADO. Rascunho passa. Enforcement real
  // — o gate do cliente é só UX. A3: vale sempre que NÃO for rascunho (antes só
  // com asDraft === false, e omitir o campo publicava sem aprovação). O banco
  // reforça a mesma regra (0056).
  // Qualificação POR IMÓVEL: a que está à espera (sem imóvel) é ligada a este
  // imóvel novo. Publicar exige que ELA tenha o documento aprovado.
  const qualificacao = await qualificacaoDoImovel(supabase, user.id, null);
  // Central, fatia 1c: o anúncio novo vai à revisão com o documento aprovado ou em análise; a Central só o põe no ar
  // com o documento aprovado (decidir_revisao_anuncio confere no banco).
  if (!input.asDraft && !documentoPermiteEnviar(qualificacao.status)) {
    return {
      ok: false,
      error: "Documentação do imóvel ainda não aprovada. Salve como rascunho — a publicação libera após a verificação.",
    };
  }

  // E233-A: sem limite de anúncios por plano — publicar depende só dos requisitos reais (portões acima e o banco).

  // E133 (d): link de vídeo só da plataforma, existente e incorporável (oEmbed). Fica pendente da equipe para aparecer.
  const linkVideo = input.videoUrl?.trim() || null;
  if (linkVideo) {
    const v = await verificarLinkVideo(linkVideo);
    if (!v.ok) return { ok: false, error: v.erro };
  }

  const { data, error } = await supabase
    .from("properties")
    .insert({
      owner_id: user.id,
      title: input.title,
      description: input.description,
      property_type: input.propertyType,
      city: input.city,
      address: input.neighborhood,
      ...colunaEnderecoExato(input.enderecoExato),
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      area_m2: input.areaM2,
      min_period_days: input.minPeriodDays,
      monthly_price: input.monthlyPrice,
      ...colunaAirbnb(input.airbnbMonthlyPrice),
      // Nasce rascunho: a qualificação é ligada logo abaixo e só então o
      // imóvel é publicado (o banco confere o documento DESTE imóvel — 0060).
      status: "draft",
      ready_to_live_score: input.readyToLiveScore,
      ready_to_live_badge: input.readyToLiveScore >= 70,
      tag_home_office: input.tagHomeOffice ?? false,
      tag_work_located: input.tagWorkLocated ?? false,
      tag_condo_approved: input.tagCondoApproved ?? false,
      ...colunasDeOperacao(input.ownershipType, input.subleaseAuthorized),
      // Só um arquivo da PASTA DO DONO no bucket privado (nunca link externo/preview local).
      sublease_doc_url: caminhoDoDono(input.subleaseDocUrl, user.id) ? input.subleaseDocUrl! : null,
      sublease_doc_tipo: tipoDocParaGravar(input.ownershipType, input.subleaseDocTipo),
      utilities_mode: input.utilitiesMode ?? "fixed",
      utilities_estimate: input.utilitiesEstimate ?? 0,
      issues_invoice: input.issuesInvoice ?? false,
      // E1322: a caução é a regra (caucao_avista sempre, pelo servidor); o seguro-fiança só com a flag do garantidor.
      accepts_insurance: aceitaSeguroParaGravar(input.acceptsInsurance),
      garantias_aceitas: garantiasAceitasParaGravar(input.garantiasAceitas),
      prep_fee: input.prepFee ?? 0,
      video_url: linkVideo,
      ...colunaVideoArquivo(input.videoArquivo, user.id),
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: erroBancoPT(error) };
  // E268-B: o anúncio criado direto (sem rascunho antes) também declara a intenção de anunciar.
  await registrarIntencaoDeAnunciar(supabase, user.id);

  // Enriquecimento (campos das migrações 0018/0019). Best-effort: se a migração
  // ainda não rodou, o update falha em silêncio mas o imóvel já foi criado.
  try {
    await supabase
      .from("properties")
      .update({
        parking_spots: input.parkingSpots ?? 0,
        condo_fee: input.condoFee ?? 0,
        descricao_gerada_por_ia: input.descricaoGeradaPorIa ?? false,
        available_from: input.availableFrom ?? null,
        available_until: input.availableUntil ?? null,
        max_period_days: input.maxPeriodDays ?? null,
        furnished: input.furnished ?? true,
        pets_allowed: input.petsAllowed ?? null,
        smoking_allowed: input.smokingAllowed ?? false,
        children_allowed: input.childrenAllowed ?? null,
        max_guests: input.maxGuests ?? null,
        faixas_aceitas: input.faixasAceitas ?? [],
        google_places: (input.googlePlaces ?? []).map((g) => ({
          place_id: g.placeId,
          categoria: g.categoria,
          rotulo: g.rotulo,
        })),
      })
      .eq("id", data.id);
  } catch {
    /* migração 0018/0019/0020 ausente — segue sem os campos extras */
  }
  await gravarPrivacidade(supabase, user.id, data.id as string, input);
  await gravarChegadaEPedido(supabase, user.id, data.id as string, input);
  await gravarFichaDentro(supabase, user.id, data.id as string, input.fichaDentro);
  // E263-A: o anúncio criado já leva as condições de pets (antes, só a edição gravava).
  try {
    const regras = input.petsAllowed ? normalizarRegrasPets(input.petsRegras) : null;
    if (regras) await supabase.from("properties").update({ pets_regras: regras }).eq("id", data.id).eq("owner_id", user.id);
  } catch {
    /* migração 0119 ausente — segue com o aceite geral */
  }
  // Conformidade (mockup cadastro-imovel-06): o anúncio criado já leva as regras da casa do Passo 6 (antes, só a edição
  // gravava). Nada definido = não grava; o fumo definido acerta o smoking_allowed antigo, como na edição.
  if ("regrasCasa" in input) {
    try {
      const regras = normalizarRegrasCasa(input.regrasCasa);
      const fumante = fumoParaSmokingAllowed(regras);
      if (regras) {
        await supabase
          .from("properties")
          .update({ regras_casa: regras, ...(fumante !== undefined ? { smoking_allowed: fumante } : {}) })
          .eq("id", data.id)
          .eq("owner_id", user.id);
      }
    } catch {
      /* migração 0233 ausente — segue com os fatos antigos */
    }
  }

  // Comodidades por categoria (catálogo único). Best-effort.
  if (input.amenityKeys && input.amenityKeys.length > 0) {
    const rows = amenityRows(input.amenityKeys);
    if (rows.length > 0) {
      try {
        await supabase.from("property_amenities").insert(
          rows.map((r, i) => ({
            property_id: data.id,
            category: r.category,
            label: r.label,
            sort_order: i,
          }))
        );
      } catch {
        /* tabela ausente — segue sem comodidades */
      }
    }
  }

  // PERTO-B: proximidades com distância/tempo CALCULADOS no servidor (OSM do CEP + endereço do lugar manual). Best-effort.
  // Sempre passa por aqui (mesmo sem lugar): o CEP fica guardado para a busca da edição.
  try {
    const admin = createAdminClient();
    await gravarProximidades(supabase, data.id, await proximidadesParaGravar(admin, data.id, input.proximities ?? [], input.enderecoProximidades), admin, input.enderecoProximidades?.cep);
  } catch {
    /* tabela ausente — segue sem proximidades */
  }

  // Persiste as fotos enviadas ao Storage (a primeira é a capa). Ignora URLs
  // não persistentes (blob: do modo demo, ou upload que falhou) para não gravar
  // imagem quebrada. Best-effort: uma falha aqui não derruba o cadastro base.
  const persistableUrls = fotosDoDono(input.photoUrls ?? [], user.id);
  if (persistableUrls.length > 0) {
    try {
      const { error } = await supabase.from("property_photos").insert(
        persistableUrls.map((url, i) => ({
          property_id: data.id,
          url,
          sort_order: i,
        }))
      );
      if (error) console.error("[createProperty] falha ao gravar fotos:", error.message);
      else await ligarHashesAoImovel(createAdminClient(), data.id, persistableUrls);
    } catch (e) {
      console.error("[createProperty] erro ao gravar fotos:", e);
    }
  }

  // Mapeia espaços de trabalho próximos (Google Places) — sustenta o selo de trabalho.
  if (typeof input.lat === "number" && typeof input.lng === "number") {
    const spaces = await findNearbyWorkspaces({ lat: input.lat, lng: input.lng });
    if (spaces.length > 0) {
      await supabase.from("property_workspaces").insert(
        spaces.map((w) => ({
          property_id: data.id,
          name: w.name,
          type: w.type,
          distance_m: w.distanceM,
        }))
      );
    }
  }

  // Liga a qualificação à espera a ESTE imóvel e aplica o status pedido (o
  // trigger copia selos/etiquetas dela e confere o documento ao publicar).
  // E-DOC-VIGENTE: liga também o documento APROVADO vigente (se não for a mais recente), senão o imóvel novo
  // nasceria só com o envio em análise e o portão (0285) não acharia o aprovado.
  const ligar = linhasParaLigar(qualificacao);
  if (ligar.length) {
    await supabase
      .from("qualification_checklists")
      .update({ property_id: data.id })
      .in("id", ligar)
      .eq("owner_id", user.id)
      .is("property_id", null);
  }
  await gravarChacara(supabase, user.id, data.id as string, input);
  const confortoNovo = confortoParaGravar(input.confortoConfirmados, input.confortoMexido);
  if (confortoNovo) {
    // O imóvel acabou de ser criado por este dono (a RLS conferiu): o servidor grava a confirmação.
    const adm = createAdminClient();
    if (adm) await salvarDeclaracoesConforto(adm, data.id as string, user.id, confortoNovo);
  }
  if (!input.asDraft) {
    const falta = await faltaParaPublicar(supabase, user.id, data.id as string);
    if (falta) return { ok: false, id: data.id, error: `${falta} O anúncio ficou salvo como rascunho.` };
    const semAceite = await exigirAceiteIa(supabase, data.id as string, input.aceiteIa, user.id);
    if (semAceite) return { ok: false, id: data.id, error: `${semAceite} O anúncio ficou salvo como rascunho.` };
  }
  // Central, fatia 1b: o anúncio novo não vai ao ar pelo Publicar — fica rascunho (fora da busca) e vai para a revisão.
  // Os avisos de anúncio no ar (pedidos, buscas) correm na aprovação (revisao-anuncio-actions).
  if (!input.asDraft) {
    const envio = await enviarParaRevisao(createAdminClient(), data.id as string, user.id);
    if (!envio.ok) return { ok: false, id: data.id, error: `${envio.erro} O anúncio ficou salvo como rascunho.` };
  }
  revalidarAnuncio(data.id as string, revalidatePath);

  await gravarNegociacao(supabase, user.id, data.id, input);
  if (!input.asDraft) return { ok: true, id: data.id, emRevisao: true };
  return { ok: true, id: data.id };
}

/** Carrega um imóvel do dono para edição (prefill do wizard). Serializável. */
export async function loadPropertyForEdit(id: string): Promise<Property | null> {
  const p = await getPropertyForOwner(id);
  return p ?? null;
}

/**
 * Atualiza um imóvel existente (edição). Espelha os campos de createProperty,
 * mas em UPDATE (escopo do dono via RLS) e re-sincroniza as tabelas filhas
 * (comodidades, proximidades, fotos) apagando e regravando. Best-effort nas
 * tabelas de enriquecimento — migração ausente não derruba a edição base.
 */
/** #4572: a recusa de coerência num anúncio ativo chega antes de qualquer gravação. */
const MSG_COERENCIA_NADA_GRAVADO = "Nada foi alterado: o anúncio continua com as fotos de antes.";

export async function updateProperty(id: string, entrada: PropertyInput): Promise<ActionResult> {
  // TIPO-CHACARA-B: o ponto marcado pelo dono vale no lugar da geocodificação do endereço.
  const input = aplicarPontoChacara(entrada);
  if (!periodoDisponivelValido(input.availableFrom, input.availableUntil)) {
    return { ok: false, error: MSG_DISPONIVEL_ATE_ANTES };
  }
  // E429: o nome do bairro não é recusado no servidor ("Minas Gerais" é bairro oficial de Uberlândia).
  // E137: janela de datas menor que a duração mínima = imóvel impossível de alugar.
  // E2408: a estadia do anúncio fica nos 30 a 180 dias da plataforma (a máxima vazia = sem limite escrito).
  const erroPrazo = erroPrazoDoAnuncio(input.minPeriodDays, input.maxPeriodDays);
  if (erroPrazo) return { ok: false, error: erroPrazo };
  const janelaCurta = erroJanelaDisponivel(input.availableFrom, input.availableUntil, input.minPeriodDays);
  if (janelaCurta) return { ok: false, error: janelaCurta };
  // E263-A: as condições de pets (todas opcionais) são validadas aqui; a tela só repete os limites.
  const erroPets = input.petsAllowed ? erroRegrasPets(input.petsRegras) : null;
  if (erroPets) return { ok: false, error: erroPets };
  // Tour em vídeo (ordem 6f964617): só YouTube/Vimeo em https, validado no servidor.
  if (input.videoUrl?.trim() && !videoTourPermitido(input.videoUrl)) {
    return { ok: false, error: "O vídeo precisa ser um link do YouTube ou do Vimeo." };
  }
  const chegada = colunasChegadaEPedido(input);
  if (!chegada.ok) return { ok: false, error: chegada.erro };
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Imóvel inválido para edição." };
  // E814: o título não usa termo de nível diferente do nível CALCULADO deste anúncio (o editor já avisa; aqui trava).
  if (termoDeNivelDivergente(input.title ?? "", null)) {
    const { data: nv } = await supabase.from("imovel_nivel").select("nivel").eq("property_id", id).maybeSingle();
    const erroNivel = erroTituloNivel(input.title ?? "", ((nv as { nivel?: NivelOuAdequacao | null } | null)?.nivel ?? null));
    if (erroNivel) return { ok: false, error: erroNivel };
  }

  // F45: publicar exige perfil de proprietário completo (nome e telefone) — checado
  // aqui no servidor; a conta pode ser dona e inquilina, então a tela só avisa.
  if (input.asDraft === false) {
    // Estados vazios: falha ao ler o perfil não vira "complete seu perfil" (o dono com perfil completo ia procurar o que falta).
    const { data: perfil, error: ePerfil } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
    if (ePerfil) return { ok: false, error: MSG_PERFIL_SEM_LEITURA };
    if (!perfilDonoCompleto(perfil as { full_name: string | null; phone: string | null } | null)) {
      return { ok: false, error: MSG_PERFIL_DONO_INCOMPLETO };
    }
  }

  // A3: (re)publicar exige o documento APROVADO — o mesmo portão do createProperty
  // (antes a edição publicava sem checar). O banco reforça (0056).
  let docDoImovel: DocumentStatus | null = null;
  if (input.asDraft === false) {
    // Documento DESTE imóvel (não o último do dono).
    const q = await qualificacaoDoImovel(supabase, user.id, id);
    // Central, fatia 1c: em análise basta para o anúncio novo (vai à revisão); o já publicado é conferido abaixo.
    if (!documentoPermiteEnviar(q.status)) {
      return {
        ok: false,
        error: "Documentação do imóvel ainda não aprovada. Salve como rascunho — a publicação libera após a verificação.",
      };
    }
    docDoImovel = q.status;
  }

  // Status ANTES da edição: só a PUBLICAÇÃO (rascunho/pausado → ativo) avisa
  // os pedidos compatíveis — editar um anúncio já ativo não reenvia avisos.
  const { data: antes, error: erroAntes } = await supabase.from("properties").select("status, owner_id, video_url").eq("id", id).maybeSingle();
  // Sem o estado anterior, a edição não sabe se é publicação (avisaria os pedidos de novo) nem grava o conforto:
  // para antes de qualquer gravação.
  if (erroAntes) return { ok: false, error: "Não foi possível salvar o anúncio agora. Tente de novo em instantes." };
  // Central, fatia 1c: o documento em análise só basta para o anúncio NOVO (que vai à revisão); reativar o que já foi
  // publicado continua a exigir o documento aprovado.
  if (docDoImovel !== null && docDoImovel !== "approved" && antes?.status !== "draft") {
    return {
      ok: false,
      error: "Documentação do imóvel ainda não aprovada. Salve como rascunho — a publicação libera após a verificação.",
    };
  }

  // E133 (d): link de vídeo NOVO (ou trocado) só da plataforma, existente e incorporável; o já gravado não é refeito.
  const linkVideo = input.videoUrl?.trim() || null;
  if (linkVideo && linkVideo !== (antes as { video_url?: string | null } | null)?.video_url) {
    const v = await verificarLinkVideo(linkVideo);
    if (!v.ok) return { ok: false, error: v.erro };
  }

  // E1436 (#4572, mordida da Pista 3): num anúncio ATIVO as fotos gravadas em property_photos ficam públicas na hora —
  // no "Publicar" e no "Salvar sem publicar" (que não despublica). A trava de coerência julga as fotos PEDIDAS antes de
  // qualquer gravação: recusou, nada muda e o anúncio continua com as fotos de antes.
  if (antes?.status === "active") {
    const misturadasAoVivo = await recusaDeCoerenciaDasFotos(createAdminClient(), id, user.id, input.photoUrls ?? []);
    if (misturadasAoVivo) return { ok: false, id, error: `${misturadasAoVivo} ${MSG_COERENCIA_NADA_GRAVADO}` };
  }

  // Fotos ANTES do status: o banco só deixa publicar com 8 fotos gravadas em
  // property_photos (0009). Antes elas eram regravadas DEPOIS da mudança para
  // 'active', e o rascunho (fotos só no draft_data) nunca publicava.
  await sincronizarFotos(supabase, id, user.id, input.photoUrls ?? []);

  const { error } = await supabase
    .from("properties")
    .update({
      title: input.title,
      description: input.description,
      property_type: input.propertyType,
      city: input.city,
      address: input.neighborhood,
      ...colunaEnderecoExato(input.enderecoExato),
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      area_m2: input.areaM2,
      min_period_days: input.minPeriodDays,
      monthly_price: input.monthlyPrice,
      ...colunaAirbnb(input.airbnbMonthlyPrice),
      ready_to_live_score: input.readyToLiveScore,
      ready_to_live_badge: input.readyToLiveScore >= 70,
      tag_home_office: input.tagHomeOffice ?? false,
      tag_work_located: input.tagWorkLocated ?? false,
      tag_condo_approved: input.tagCondoApproved ?? false,
      ...colunasDeOperacao(input.ownershipType, input.subleaseAuthorized),
      // Só grava o documento da operação quando o dono enviou um nesta edição.
      // A edição não recarrega esse campo — mandar null por ausência APAGAVA o
      // documento a cada edição (mesmo padrão do risco do endereço).
      ...(caminhoDoDono(input.subleaseDocUrl, user.id) ? { sublease_doc_url: input.subleaseDocUrl } : {}),
      // O tipo acompanha a operação (próprio zera; sublocação é "autorizacao"). Administrado sem tipo enviado nesta
      // edição não mexe no que já está gravado (a edição não recarrega o campo, como o documento).
      ...(input.ownershipType === "managed" && !input.subleaseDocTipo ? {} : { sublease_doc_tipo: tipoDocParaGravar(input.ownershipType, input.subleaseDocTipo) }),
      utilities_mode: input.utilitiesMode ?? "fixed",
      utilities_estimate: input.utilitiesEstimate ?? 0,
      issues_invoice: input.issuesInvoice ?? false,
      // E1322: a caução é a regra (caucao_avista sempre, pelo servidor); o seguro-fiança só com a flag do garantidor.
      accepts_insurance: aceitaSeguroParaGravar(input.acceptsInsurance),
      garantias_aceitas: garantiasAceitasParaGravar(input.garantiasAceitas),
      prep_fee: input.prepFee ?? 0,
      video_url: linkVideo,
      ...colunaVideoArquivo(input.videoArquivo, user.id),
    })
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error) return { ok: false, error: erroBancoPT(error) };
  // Editou preço/fotos/dados: a página pública refaz já, mesmo se a publicação abaixo falhar.
  revalidarAnuncio(id, revalidatePath);

  // Enriquecimento (best-effort — requer migrações 0018/0019/0020).
  try {
    await supabase
      .from("properties")
      .update({
        parking_spots: input.parkingSpots ?? 0,
        condo_fee: input.condoFee ?? 0,
        descricao_gerada_por_ia: input.descricaoGeradaPorIa ?? false,
        available_from: input.availableFrom ?? null,
        available_until: input.availableUntil ?? null,
        max_period_days: input.maxPeriodDays ?? null,
        furnished: input.furnished ?? true,
        pets_allowed: input.petsAllowed ?? null,
        smoking_allowed: input.smokingAllowed ?? false,
        children_allowed: input.childrenAllowed ?? null,
        max_guests: input.maxGuests ?? null,
        faixas_aceitas: input.faixasAceitas ?? [],
        google_places: (input.googlePlaces ?? []).map((g) => ({
          place_id: g.placeId,
          categoria: g.categoria,
          rotulo: g.rotulo,
        })),
      })
      .eq("id", id)
      .eq("owner_id", user.id);
  } catch {
    /* migração ausente — segue sem os campos extras */
  }
  await gravarPrivacidade(supabase, user.id, id, input);
  await gravarChegadaEPedido(supabase, user.id, id, input);

  await gravarFichaDentro(supabase, user.id, id, input.fichaDentro);

  // Regras de pets (0119): validadas aqui; só vale com "aceita pets" marcado.
  try {
    const regras = input.petsAllowed ? normalizarRegrasPets(input.petsRegras) : null;
    await supabase.from("properties").update({ pets_regras: regras }).eq("id", id).eq("owner_id", user.id);
  } catch {
    /* migração 0119 ausente — segue com o aceite geral */
  }

  // Pacote de limpeza durante a estadia (0144): validado aqui; sem pacote válido grava null.
  if ("limpezaEstadia" in input) {
    try {
      const pacote = normalizarLimpezaEstadia(input.limpezaEstadia);
      await supabase.from("properties").update({ limpeza_estadia: pacote }).eq("id", id).eq("owner_id", user.id);
    } catch {
      /* migração 0144 ausente — segue sem o pacote */
    }
  }

  // Regras da casa estruturadas (0233): validadas aqui; nada definido grava null. O fumo definido
  // também acerta o smoking_allowed antigo (só "permitido" é fumar no imóvel), que outras telas leem.
  if ("regrasCasa" in input) {
    try {
      const regras = normalizarRegrasCasa(input.regrasCasa);
      const fumante = fumoParaSmokingAllowed(regras);
      await supabase
        .from("properties")
        .update({ regras_casa: regras, ...(fumante !== undefined ? { smoking_allowed: fumante } : {}) })
        .eq("id", id)
        .eq("owner_id", user.id);
    } catch {
      /* migração 0233 ausente — segue com os fatos antigos */
    }
  }

  // Detalhes opcionais (0235): validados aqui; grupo desligado não vem, nada definido grava null.
  if ("detalhesAnuncio" in input) {
    try {
      // TIPO-CHACARA-B: o grupo do tipo não vem do formulário de detalhes (não tem toggle): mantém o gravado.
      const { data: det, error: erroDet } = await supabase.from("properties").select("detalhes_anuncio").eq("id", id).eq("owner_id", user.id).maybeSingle();
      // Leitura falha: regravar a coluna apagaria o grupo da chácara (que este formulário não traz). Mantém o gravado.
      if (erroDet) throw new Error(`detalhes não lidos (${erroDet.message})`);
      const gravado = normalizarDetalhes(det?.detalhes_anuncio);
      const chacaraGravada = gravado?.chacara;
      const pagamentoGravado = gravado?.pagamento;
      // O grupo do formulário de detalhes nunca traz "chacara" (nem distância): se vier, é descartado.
      const { chacara: _ignorada, pagamento: pagamentoEnviado, ...novos } = normalizarDetalhes(input.detalhesAnuncio) ?? {};
      void _ignorada;
      // E647: a forma de pagamento só muda com a chave ligada; desligada, o que já estava gravado fica como está.
      const pagamento = FORMA_PAGAMENTO_DONO_ATIVA ? (pagamentoEnviado ?? pagamentoGravado) : pagamentoGravado;
      await supabase
        .from("properties")
        .update({ detalhes_anuncio: normalizarDetalhes({ ...novos, ...(chacaraGravada ? { chacara: chacaraGravada } : {}), ...(pagamento ? { pagamento } : {}) }) })
        .eq("id", id)
        .eq("owner_id", user.id);
    } catch (e) {
      /* migração 0235 ausente (ou leitura falha) — segue sem regravar os detalhes */
      if (e instanceof Error) console.error("[updateProperty] detalhes:", e.message);
    }
  }
  await gravarChacara(supabase, user.id, id, input);

  await gravarNegociacao(supabase, user.id, id, input);

  // Re-sincroniza tabelas filhas: apaga as atuais e regrava as do formulário.
  const resync = async (table: string, rows: Record<string, unknown>[]) => {
    try {
      await supabase.from(table).delete().eq("property_id", id);
      if (rows.length > 0) await supabase.from(table).insert(rows);
    } catch {
      /* tabela ausente — ignora */
    }
  };
  await resync(
    "property_amenities",
    amenityRows(input.amenityKeys ?? []).map((r, i) => ({
      property_id: id,
      category: r.category,
      label: r.label,
      sort_order: i,
    }))
  );
  // PERTO-B: distância/tempo calculados no servidor; "não mostrar" guardado.
  try {
    const admin = createAdminClient();
    await gravarProximidades(supabase, id, await proximidadesParaGravar(admin, id, input.proximities ?? [], input.enderecoProximidades), admin, input.enderecoProximidades?.cep);
  } catch {
    /* tabela ausente — ignora */
  }

  // Só (re)publica se for explicitamente "Publicar"; "Salvar rascunho" não
  // despublica um anúncio já ativo. Publica DEPOIS de salvar tudo e de passar
  // pela prontidão (fonte única). Ao publicar, ZERA o draft_data (ele guarda a
  // rua exata e a linha fica pública — C4/T1).
  const confortoEditado = confortoParaGravar(input.confortoConfirmados, input.confortoMexido);
  if (confortoEditado && antes?.owner_id === user.id) {
    // Só o dono do imóvel: o servidor grava a confirmação do padrão mínimo (Prompt 59).
    const adm = createAdminClient();
    if (adm) await salvarDeclaracoesConforto(adm, id, user.id, confortoEditado);
  }
  if (input.asDraft === false) {
    if (antes?.status !== "active") {
      const fechada = await cidadeFechada(supabase, user.id, input.city);
      if (fechada) return { ok: false, id, error: `${fechada} Suas alterações foram salvas como rascunho.` };
    }
    // E1322: o anúncio que nunca foi publicado só publica com as respostas explícitas; o publicado (ativo ou pausado)
    // conta as colunas como resposta. ORDEM-DUET-1881: no rascunho, as respostas do draft_data contam (o passo a passo
    // só as grava ali, e o editor e a prontidão leem-nas de lá) — ecrã e servidor julgam os mesmos dados.
    // ORDEM-DUET-1894: o rascunho lê-se UMA vez, pelo leitor único (o mesmo do editor); a barreira julga com ele e a
    // publicação escreve nas colunas as respostas que aceitou dele (colunasDasRespostasDoRascunho).
    // ORDEM-DUET-1907: a leitura que falha não publica às cegas (julgando só pelo pedido) — a barreira recusa.
    const leitura = antes?.status === "draft" ? await lerRascunhoDoDonoComErro(supabase, id) : { rascunho: null, erro: null };
    const rascunho = leitura.rascunho;
    const semRespostas = recusaDasRespostas({
      jaPublicado: jaFoiPublicado(antes),
      propertyType: input.propertyType,
      ownershipType: input.ownershipType,
      availableFrom: input.availableFrom,
      utilitiesMode: input.utilitiesMode,
      utilitiesEstimate: input.utilitiesEstimate,
      rascunho,
      rascunhoIlegivel: !!leitura.erro,
    });
    if (semRespostas) return { ok: false, id, error: `${semRespostas} Suas alterações foram salvas.` };
    // A1: a cópia de um anúncio só publica com um título diferente do original (a marca mora no rascunho já lido).
    const erroCopia = erroTituloDaCopia(input.title ?? "", copiaDoRascunho(rascunho));
    if (erroCopia) return { ok: false, id, error: `${erroCopia} Suas alterações foram salvas.` };
    const falta = await faltaParaPublicar(supabase, user.id, id);
    if (falta) return { ok: false, id, error: `${falta} Suas alterações foram salvas.` };
    // E1436: o conjunto de fotos julgado misturado (fotos_coerencia) só publica com a confirmação do dono de que são do
    // mesmo imóvel; a recusa nomeia as fotos e diz o que fazer. Sem veredito, coerente ou confirmado: segue.
    const misturadas = await recusaDeCoerenciaDoAnuncio(createAdminClient(), id, user.id);
    if (misturadas) return { ok: false, id, error: `${misturadas} Suas alterações foram salvas.` };
    if (antes?.status !== "active") {
      const semAceite = await exigirAceiteIa(supabase, id, input.aceiteIa, user.id);
      if (semAceite) return { ok: false, id, error: `${semAceite} Suas alterações foram salvas.` };
    }
    // E593: o CEP do rascunho mora no draft_data, que é zerado aqui — ele vai para cep_proximidades (coluna privada da
    // 0238), senão o editor do anúncio publicado chama as proximidades sem CEP.
    const cepDoRascunho = await cepDoRascunhoDoImovel(supabase, id);
    // Central, fatia 1b: o anúncio NOVO (rascunho) grava as respostas e vai para a revisão — fica fora da busca até a
    // Central aprovar (o banco recusa rascunho → active pela sessão do dono). O já publicado (pausado) volta ao ar direto.
    const anuncioNovo = antes?.status === "draft";
    const { error: pubErr } = await supabase
      .from("properties")
      .update({
        ...(anuncioNovo ? {} : { status: "active", draft_data: null }),
        ...(cepDoRascunho ? { cep_proximidades: cepDoRascunho } : {}),
        ...colunasDasRespostasDoRascunho({ jaPublicado: jaFoiPublicado(antes), pedido: input, rascunho }),
      })
      .eq("id", id)
      .eq("owner_id", user.id);
    if (pubErr) return { ok: false, id, error: erroBancoPT(pubErr) };
    if (anuncioNovo) {
      const envio = await enviarParaRevisao(createAdminClient(), id, user.id);
      if (!envio.ok) return { ok: false, id, error: `${envio.erro} Suas alterações foram salvas.` };
      revalidarAnuncio(id, revalidatePath);
      return { ok: true, id, emRevisao: true };
    }
    // Prompt 50: o 1º anúncio publicado ativa o proprietário (1× por papel). O anúncio novo ativa-o na aprovação.
    await registrarAtivacao(user.id, "proprietario");
  }

  // Página pública do anúncio não pode ficar presa em cache (F9).
  revalidarAnuncio(id, revalidatePath);

  // Voltou ao ar agora (pausado → ativo). O anúncio novo corre estes avisos na aprovação da Central.
  if (input.asDraft === false && antes?.status === "paused") {
    await avisarPublicacao(id);
    // Cartão do anúncio (cartões compartilháveis, T2): nasce ao publicar e fica em Meus imóveis → Cartão.
    const adm = createAdminClient();
    if (adm) await garantirCartao(adm, { tipo: "ownercard", usuarioId: user.id, propertyId: id }).catch(() => null);
  }

  return { ok: true, id };
}

/** exact_address só quando o formulário mandou a rua (vazio nunca apaga o que já estava gravado). */
function colunaEnderecoExato(v: string | undefined): { exact_address?: string } {
  const t = typeof v === "string" ? v.trim().slice(0, 300) : "";
  return t ? { exact_address: t } : {};
}

/** Adiciona ou remove um imóvel dos favoritos do inquilino. */
export async function toggleFavorite(
  propertyId: string,
  favorite: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };
  // Anúncio de exemplo: favorito fica só no aparelho (property_id é uuid).
  if (isExemplo(propertyId)) return { ok: true, demo: true };

  if (favorite) {
    const { error } = await supabase
      .from("favorites")
      .insert({ tenant_id: user.id, property_id: propertyId });
    if (error && error.code !== "23505") return { ok: false, error: erroBancoPT(error) };
  } else {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("tenant_id", user.id)
      .eq("property_id", propertyId);
    if (error) return { ok: false, error: erroBancoPT(error) };
  }
  return { ok: true };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ── Contrato fracionado em blocos (v2) ───────────────────────────────────────

export interface ContratoInput {
  /** Candidatura ACEITA de onde o contrato nasce (inquilino, imóvel, aluguel e taxa vêm dela). */
  leadId: string;
  /** E1141: a estadia (proposta) escolhida no Fechamento; o servidor valida-a. Sem ela, a proposta acordada mais recente. */
  propostaId?: string | null;
  faixa: string; // temporada | media_estadia | longa
  prazoTotalMeses: number; // prazo total pretendido (contrato-mãe)
  /** E655: sem proposta, os dias EXATOS da janela da candidatura (o servidor confere contra a candidatura). */
  prazoTotalDias?: number;
  tamanhoBlocoMeses?: number; // padrão 2 (≤ 3 = 90 dias)
  qtdOcupantes: number;
  capacidadeSnapshot?: number | null;
  inicioISO: string; // data de início do 1º bloco (yyyy-mm-dd)
  caucaoForma?: "avista";
  /** Garantia ÚNICA escolhida (art. 37). Padrão: caução. Seguro-fiança → blocos sem caução. */
  garantia?: GarantiaContrato;
}

const FAIXAS_CONTRATO = new Set(["temporada", "media_estadia", "longa"]);

/**
 * Registra o CONTRATO-MÃE + seus BLOCOS no fechamento. A comissão (taxa congelada ×
 * valor total do contrato = aluguel × meses, UMA vez) fica no contrato-mãe; a renovação é outro fechamento.
 * Cada bloco carrega a caução (50% do valor do bloco); a plataforma só calcula e
 * documenta, NUNCA captura o dinheiro (regra de ouro).
 *
 * A6: o contrato nasce da candidatura ACEITA do dono logado — inquilino
 * (tenant_id = o do lead; antes gravava o DONO como inquilino), imóvel, aluguel
 * (do anúncio) e taxa (congelada no aceite) vêm do banco, nunca da tela. Um
 * contrato por candidatura. Gravado pelo servidor (0057 tirou a escrita do
 * usuário em contratos/blocos).
 */
export async function registrarContrato(
  input: ContratoInput,
  /** E1141 (guarda 3, ORDEM-DUET-933): `soConferir` faz TODAS as checagens (incluindo o período cruzado, 0176) e para
   *  antes de gravar — o assistente pergunta isto antes de gerar o documento e de cobrar a taxa. */
  opcoes?: { soConferir?: boolean },
): Promise<ActionResult & { blocos?: number; existente?: boolean; conferido?: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Faça login para registrar o contrato." };
  if (!UUID_RE.test(input.leadId)) return { ok: true, demo: true };

  const { data: lead } = await supabase
    .from("leads")
    .select("id, owner_id, tenant_id, property_id")
    .eq("id", input.leadId)
    .eq("owner_id", user.id)
    .eq("status", "accepted")
    .maybeSingle();
  if (!lead) return { ok: false, error: "Candidatura aceita não encontrada." };

  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Serviço indisponível." };

  // E968: pré-aceitação expirada = a candidatura voltou ao dono; o contrato não nasce com o preço do anúncio.
  const preAceiteExpirado = await preAceiteExpiradoDoLead(admin, lead.id as string).catch(() => "falhou" as const);
  if (preAceiteExpirado === "falhou") return { ok: false, error: MSG_VALORES_SEM_CONFERIR };
  if (preAceiteExpirado) return { ok: false, error: MSG_PRE_ACEITE_EXPIRADO };
  // Prompt 17: com proposta aceita, o contrato usa o valor mensal e os meses ACORDADOS (não os do anúncio/tela).
  // E1141: a proposta DESTE fecho — a pedida (desta candidatura e acordada) ou, sem ela, a de sempre.
  const acordada = await propostaDoFechamentoDoLead(admin, lead.id as string, input.propostaId ?? null).catch(() => "falhou" as const);
  if (acordada === "falhou") return { ok: false, error: MSG_VALORES_SEM_CONFERIR };
  if (acordada === PROPOSTA_FORA_DO_FECHAMENTO) return { ok: false, error: "Não encontramos esse fechamento." };
  // E1086: "já existe" é o contrato DESTA proposta. O contrato de outra proposta da mesma candidatura é de outra
  // estadia: a proposta nova gera o dela (antes, a estadia nova caía no contrato já assinado da anterior).
  const existente = await contratoDoFechamentoDoLead(admin, lead.id as string, acordada ? acordada.id : null).catch(() => "falhou" as const);
  if (existente === "falhou") return { ok: false, error: MSG_VALORES_SEM_CONFERIR };
  // Prompt 28: avisa que o contrato JÁ existia (o Resumo mostra "gerado em" e o estado real dele).
  if (existente) return { ok: true, id: existente.id, blocos: 0, existente: true };

  // F32: o contrato nasce só com o documento das DUAS partes e os documentos do
  // inquilino — a trava vale aqui no servidor, não só na tela do fechamento.
  const bloqueio = motivoBloqueioContrato({
    dono: await lerDocumento(admin, lead.owner_id as string),
    inquilino: await lerDocumento(admin, lead.tenant_id as string),
    docsInquilinoCompletos: await docsInquilinoCompletos(admin, lead.id as string),
  });
  if (bloqueio) return { ok: false, error: bloqueio.erro };

  const { data: imovel } = await admin
    .from("properties")
    .select("monthly_price, owner_id, min_period_days, max_period_days")
    .eq("id", lead.property_id)
    .maybeSingle();
  // ORDEM-2403, adendo: sem proposta, o aluguel é o da cópia guardada no aceite da candidatura (0390); sem cópia
  // (candidatura aceite antes da regra), o do anúncio, como antes. Sem conseguir ler a cópia, nada se grava.
  // #4563, ponto 8: aceite DEPOIS da 0390 sem a cópia → nenhum contrato; pede-se o aceite outra vez e alerta-se o admin.
  let aluguel: number;
  try {
    aluguel = acordada ? acordada.valorMensal : await aluguelSemProposta(admin, lead.id as string, Number(imovel?.monthly_price));
  } catch (e) {
    if (e instanceof AceiteSemCopia) return { ok: false, error: await tratarAceiteSemCopia(admin, lead.id as string, e) };
    return { ok: false, error: MSG_VALORES_SEM_CONFERIR };
  }
  if (!imovel || imovel.owner_id !== user.id || !(aluguel > 0)) {
    return { ok: false, error: "Imóvel sem valor de aluguel." };
  }

  // E655: sem proposta, a janela EXATA da candidatura (confirmada aqui, não pelo navegador) vale em dias.
  let diasCandidatura: number | null = null;
  if (!acordada && input.prazoTotalDias != null) {
    const { data: janela, error: erroJanela } = await admin.from("leads").select("inicio_desejado, fim_desejado").eq("id", lead.id).maybeSingle();
    if (erroJanela) return { ok: false, error: MSG_VALORES_SEM_CONFERIR };
    diasCandidatura = diasDaCandidaturaParaContrato({ inicio: janela?.inicio_desejado as string | null, fim: janela?.fim_desejado as string | null, diasPedidos: input.prazoTotalDias, valido: (d) => diasValidos(d) });
  }
  const diasExatos = acordada ? acordada.dias : diasCandidatura;
  const prazo = acordada ? acordada.meses : Math.round(Number(input.prazoTotalMeses));
  // E562: com proposta aceita, o prazo são os DIAS exatos dela (30 a 180); sem proposta, os meses do Fechamento.
  // TRAVA FAIXA_91_180: desligada, o contrato novo vai até 90 dias (3 meses); ligada (padrão), até 180.
  const tetoDias = diasMaxEstadiaVigente();
  const tetoMeses = Math.min(PRAZO_MAX_MESES, Math.floor(tetoDias / DIAS_POR_MES));
  if (diasExatos != null ? !diasValidos(diasExatos) : !(prazo >= PRAZO_MIN_MESES && prazo <= tetoMeses))
    return { ok: false, error: `Prazo inválido (${PRAZO_MIN_MESES} a ${tetoMeses} meses, até ${Math.min(PRAZO_MAX_DIAS, tetoDias)} dias).` };
  if (!FAIXAS_CONTRATO.has(input.faixa)) return { ok: false, error: "Faixa de prazo inválida." };
  const ocupantes = Math.round(Number(input.qtdOcupantes));
  if (!(ocupantes >= 1 && ocupantes <= 20)) return { ok: false, error: "Número de ocupantes inválido." };
  // F37: data de início obrigatória, hoje ou futura (os blocos e os prazos partem dela).
  const inicio = validarInicioEstadia(input.inicioISO, hojeBR());
  if (!inicio.ok) return { ok: false, error: inicio.error };

  // Plano e taxa do aceite pelo servidor (a sessão não lê mais essas colunas — 0177); o dono já foi conferido acima.
  const taxaLead = await taxaDoLeadDoDono(admin, user.id, lead.id as string).catch(() => "falhou" as const);
  if (taxaLead === "falhou") return { ok: false, error: MSG_VALORES_SEM_CONFERIR };
  const plano = taxaLead?.acceptedPlan ?? "free";
  // NULL cai para a taxa do plano no aceite (antes Number(null) = 0 = Gestor).
  // E1141 (guarda 2): a taxa CONGELADA da proposta desta estadia; a do aceite (a da última aceita) só sem ela.
  const rate = taxaDoContrato(taxaDaEstadia(acordada?.taxa, taxaLead?.acceptedCommissionRate), taxaLead?.acceptedPlan ?? null);
  const tamanho = Math.min(3, Math.max(1, Math.round(Number(input.tamanhoBlocoMeses ?? MESES_POR_BLOCO_PADRAO))));
  // E562: pela proposta, blocos de até 90 dias contados em dias (valor, caução e taxa proporcionais aos dias).
  const resumo = diasExatos != null ? resumoContratoEmDias(diasExatos, aluguel, rate, tamanho) : resumoContrato(prazo, aluguel, rate, tamanho);
  // E1453: o contrato também respeita a estadia mínima e a máxima PRÓPRIAS do imóvel (os 30 ao teto já se conferiram acima).
  const foraDoImovel = erroLimitesDoContrato(resumo.prazoTotalDias, imovel.min_period_days, imovel.max_period_days);
  if (foraDoImovel) return { ok: false, error: foraDoImovel };
  // Garantia única: o servidor confere a escolha (fiança só ligada e na faixa de prazo).
  const garantia: GarantiaContrato = input.garantia === "seguro_fianca" ? "seguro_fianca" : "caucao";
  const okGarantia = validarGarantia(garantia, resumo.prazoTotalDias);
  if (!okGarantia.ok) return { ok: false, error: okGarantia.error };

  // Disponibilidade por datas (0176): o período inteiro (1º início ao último fim) não pode cruzar outro contrato ativo.
  const comDatas = encadearDatas(input.inicioISO, resumo.blocos);
  const periodo = { inicio: comDatas[0]?.inicio ?? input.inicioISO, fim: comDatas[comDatas.length - 1]?.fim ?? input.inicioISO };
  const conflito = await conflitoNoImovel(admin, lead.property_id as string, periodo);
  if (conflito) return { ok: false, error: conflito };
  // E1141 (guarda 3): a conferência prévia para aqui — nada se grava, nada se gera, nada se cobra.
  if (opcoes?.soConferir) return { ok: true, conferido: true };

  const { data: contrato, error: cErr } = await admin
    .from("contratos")
    .insert({
      lead_id: lead.id,
      property_id: lead.property_id,
      tenant_id: lead.tenant_id,
      owner_plan: plano,
      faixa: input.faixa,
      prazo_total_dias: resumo.prazoTotalDias,
      aluguel_mensal: aluguel,
      tamanho_bloco_meses: resumo.tamanhoBlocoMeses,
      comissao_percent: resumo.comissaoPercent,
      comissao_valor: resumo.comissaoValor,
      qtd_ocupantes: ocupantes,
      capacidade_snapshot: input.capacidadeSnapshot ?? null,
      garantia,
      // O período já nasce no contrato: o banco recusa a sobreposição antes dos blocos (o gatilho o mantém depois).
      periodo: `[${periodo.inicio},${periodo.fim}]`,
      // E440: o contrato carrega o orçamento de origem (pedido VN-PD → orçamento ORC → contrato VN-CT).
      proposta_id: acordada ? acordada.id : null,
    })
    .select("id")
    .single();
  if (cErr) {
    // Corrida com outro contrato gravado entre a checagem e o insert: o EXCLUDE da 0176 recusa.
    if (cErr.code === ERRO_SOBREPOSICAO_PG)
      return { ok: false, error: (await conflitoNoImovel(admin, lead.property_id as string, periodo)) ?? "Este imóvel já tem contrato nessas datas. Escolha outra data de entrada." };
    return { ok: false, error: "Não foi possível registrar o contrato." };
  }

  const rows = comDatas.map((b: BlocoComDatas, i) => ({
    contrato_id: contrato!.id,
    numero_bloco: b.numero,
    inicio: b.inicio,
    fim: b.fim,
    meses: b.meses,
    valor: b.valor,
    // Seguro-fiança: nenhuma caução (uma só garantia; o banco também recusa).
    caucao: garantia === "seguro_fianca" ? 0 : b.caucao,
    // E1322: a forma é sempre a do fechamento (à vista), venha o que vier do cliente.
    caucao_forma: FORMA_CAUCAO_DO_FECHAMENTO,
    // 1º bloco entra vigente; os demais ficam PENDENTES DE ACEITE das duas
    // partes (antes "agendado" — o ciclo diário os ativava sozinho).
    status: i === 0 ? "ativo" : "pendente_aceite",
  }));
  const { error: bErr } = await admin.from("contrato_blocos").insert(rows);
  // Best-effort: o contrato-mãe já existe mesmo se a inserção dos blocos falhar.
  if (acordada) await marcarPropostaEmContrato(admin, acordada.id).catch(() => {});
  // Prompt 24: o contrato aparece nos dois lados e o inquilino é avisado (na conta de teste, na caixa de teste).
  const contratoNovoId = contrato!.id as string;
  after(async () => {
    try {
      const [{ data: pessoa }, { data: im }] = await Promise.all([
        admin.auth.admin.getUserById(lead.tenant_id as string),
        admin.from("properties").select("title, address, city").eq("id", lead.property_id as string).maybeSingle(),
      ]);
      // E202: o e-mail do contrato pronto diz o imóvel, o período, o valor mensal e o total (não só "Há uma atualização").
      const i = (im ?? {}) as { title?: string | null; address?: string | null; city?: string | null };
      const imovelEmail = { id: lead.property_id as string, titulo: i.title ?? null, bairro: i.address ?? null, cidade: i.city ?? null };
      // E1066: o total pela fonte única (a conta da proposta acordada: mensal, contas e limpeza) e a caução dos blocos.
      const linhas = linhasContrato({ imovel: imovelEmail, inicio: periodo.inicio, fim: periodo.fim, meses: resumo.prazoTotalMeses, valorMensal: aluguel, dias: resumo.prazoTotalDias,
        contaTotal: contaDoContrato(acordada),
        contas: contasDoContrato(acordada),
        caucao: rows.reduce((s, r) => s + Number(r.caucao), 0),
      });
      const quadro = {
        subject: ASSUNTOS.contratoPronto,
        body: (nome?: string) => aberturaContratoPronto({ nome, imovel: imovelEmail }),
        detailsHtml: blocoDados(linhas.map((l) => ({ rotulo: escaparHtml(l.rotulo), valor: escaparHtml(l.valor) }))) + `<p>${escaparHtml(PROXIMO_PASSO_CONTRATO_PRONTO)}</p>`,
        detailsText: [...linhas.map((l) => `${l.rotulo}: ${l.valor}`), PROXIMO_PASSO_CONTRATO_PRONTO].join("\n"),
        ctaLabel: "Ler e assinar o contrato",
      };
      await notify({
        event: "contract_status",
        email: pessoa?.user?.email ?? undefined,
        userId: lead.tenant_id as string,
        pushUrl: HREF_CONTRATO_DA_ESTADIA(contratoNovoId),
        imovelId: lead.property_id as string,
        // E444: crítico (assinar), resolvido quando o morador assinar.
        refId: contratoNovoId,
        papelAviso: "morador",
        ...quadro,
      });
      // E1066: o dono também recebe o e-mail de geração (antes só o morador), com o mesmo quadro.
      const donoId = String(lead.owner_id ?? "");
      if (donoId) {
        const { data: dono } = await admin.auth.admin.getUserById(donoId);
        await notify({
          event: "contract_status",
          email: dono?.user?.email ?? undefined,
          userId: donoId,
          pushUrl: `/dashboard/contratos/${contratoNovoId}`,
          imovelId: lead.property_id as string,
          refId: contratoNovoId,
          papelAviso: "dono",
          ...quadro,
        });
      }
    } catch {
      /* aviso é best-effort: o contrato já está registrado */
    }
  });
  revalidatePath("/dashboard/contratos");
  revalidatePath("/dashboard/locacoes");
  revalidatePath("/dashboard/candidaturas");
  if (bErr) return { ok: true, id: contrato!.id, blocos: 0, error: erroBancoPT(bErr) };
  return { ok: true, id: contrato!.id, blocos: rows.length };
}

/**
 * Registra o interesse de um inquilino (dúvida, visita ou candidatura) e AVISA
 * o proprietário por e-mail/WhatsApp — o canal real do funil.
 *
 * O dono é o owner_id da linha do imóvel; grava o lead + abre a conversa.
 * Anúncio de EXEMPLO (id não-uuid) é recusado (`exemplo`): não tem dono e nada
 * é enviado a ninguém (T9). Retorna `needsAuth` se o visitante não estiver
 * logado e `selfOwned` se for o próprio dono abrindo o anúncio.
 */
// Anti-flood: teto de contatos que um inquilino dispara por hora (mesmo espírito
// do IA_LIMITE_DIA). 20 cobre o uso legítimo — o inquilino interessado contata
// vários imóveis — e corta scripts de spam de notificação ao proprietário.
const LEAD_LIMITE_HORA = 20;

const MSG_CONTATO_SEM_LEITURA = "Não foi possível enviar agora. Tente de novo em instantes.";

export async function requestLead(
  propertyId: string,
  // Ignorado: o título vem do BANCO. O que o navegador manda não entra no
  // e-mail oficial (dava para enviar um título com link de golpe).
  _tituloDoCliente: string,
  kind: LeadKind,
  note?: string,
  // F37: data de entrada que o inquilino quer (opcional). Só a candidatura guarda; o servidor valida.
  inicioDesejado?: string,
  // Motivo da estadia (chave de MOTIVOS). E1454 fatia 3: só vai com `enviarMotivo` (a marca do morador, pedido a pedido).
  motivoEstadia?: string,
  // Prompt 8: quantas pessoas vão morar (opcional). O servidor confere com a capacidade do imóvel.
  qtdOcupantes?: number,
  // E202 (candidatura): a saída escolhida (opcional; só com a entrada e depois dela). Vai a leads.fim_desejado (0258).
  fimDesejado?: string,
  // E1454 fatia 3 (adenda): a marca "Enviar o meu motivo" deste pedido. Sem ela (ou diferente de true), vai sem motivo.
  enviarMotivo?: boolean
): Promise<
  ActionResult & { needsAuth?: boolean; selfOwned?: boolean; exemplo?: boolean; pergunta?: { motivo: MotivoPergunta; caminho: CaminhoPergunta | null } }
> {
  // T9: anúncio de EXEMPLO não tem dono — nada de candidatura, contato nem e-mail
  // (antes ia o nome do inquilino para um e-mail pessoal de fallback).
  if (isExemplo(propertyId)) return { ok: false, exemplo: true, error: EXEMPLO_SEM_CONTATO };

  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    // E1455: a pergunta devolve também o caminho que a tela mostra (entrar e voltar a este anúncio). Cerca 1: com o
    // proprietário sem a CAF (ou sem leitura), não há pergunta possível — e entrar não o desbloquearia (sem needsAuth).
    if (kind === "duvida") {
      const { data: prop } = await supabase.from("properties").select("owner_id").eq("id", propertyId).maybeSingle();
      const dono = (prop?.owner_id as string | undefined) ?? null;
      const adm = dono ? createAdminClient() : null;
      const proprietario = adm && dono ? await identidadeDoProprietario(adm, dono) : null;
      const d = decidirPergunta({ logado: false, urlEntrar: urlEntrar("mensagem", `/imoveis/${propertyId}`), proprioAnuncio: false, proprietario });
      const motivo = d.motivo ?? "identidade_sem_leitura";
      return { ok: false, ...(motivo === "sem_sessao" ? { needsAuth: true } : {}), error: d.mensagem ?? undefined, pergunta: { motivo, caminho: d.caminho } };
    }
    return { ok: false, needsAuth: true, error: "Entre para falar com o proprietário." };
  }

  // Dono do imóvel: owner_id da linha; contato só pela RPC (service role).
  let ownerId: string | null = null;
  let ownerEmail: string | null = null;
  let ownerPhone: string | null = null;
  let ownerName: string | null = null;
  let propertyTitle = "seu imóvel";
  let capacidadeImovel: number | null = null;
  let minimoImovel: unknown = null;
  let maximoImovel: unknown = null;
  {
    const { data: prop } = await supabase
      .from("properties")
      .select("owner_id, title, max_guests, min_period_days, max_period_days")
      .eq("id", propertyId)
      .maybeSingle();
    ownerId = (prop?.owner_id as string | undefined) ?? null;
    minimoImovel = prop?.min_period_days ?? null;
    maximoImovel = prop?.max_period_days ?? null;
    capacidadeImovel = (prop?.max_guests as number | null | undefined) ?? null;
    propertyTitle = ((prop?.title as string | undefined) ?? "").trim() || propertyTitle;
    if (ownerId) {
      // A RLS de `profiles` ("perfil próprio") bloqueia a sessão do inquilino de
      // ler o contato do dono. A RPC SECURITY DEFINER `owner_notify_contact`
      // (migração 0023) devolve o contato do dono de um anúncio ATIVO só para a
      // notificação. Enquanto a migração não roda, o erro cai no fallback abaixo.
      // C3: RPC de contato (PII) só via service role no servidor (não mais pela sessão).
      const admin = createAdminClient();
      const { data: rpc } = admin
        ? await admin.rpc("owner_notify_contact", { prop_id: propertyId })
        : { data: null };
      const o = Array.isArray(rpc) ? rpc[0] : rpc;
      ownerEmail = o?.email ?? null;
      ownerPhone = o?.phone ?? null;
      ownerName = o?.full_name ?? null;
    }
  }
  if (!ownerId) return { ok: false, error: "Imóvel não encontrado ou indisponível." };
  // T9: sem e-mail do dono (RPC falhou/sem service role) NÃO há desvio para outro
  // endereço — o aviso segue por push (userId) e fica o registro no log.
  if (!ownerEmail) console.warn("[requestLead] sem e-mail do proprietário; aviso só por push", propertyId);

  const ocupantes = kind === "candidatura" ? validarOcupantes(qtdOcupantes, capacidadeImovel) : ({ ok: true, valor: null } as const);
  if (!ocupantes.ok) return { ok: false, error: ocupantes.erro };

  // O próprio dono abrindo seu anúncio: não gera lead para si mesmo.
  if (ownerId && ownerId === user.id) return { ok: true, selfOwned: true };

  // E1455 (regra do Daniel): a PERGUNTA só com a identidade confirmada pela CAF dos DOIS lados — decidida aqui, antes de
  // qualquer leitura de contagem e de qualquer escrita. A candidatura e a visita seguem os degraus de sempre (Prompt 49).
  let confiancaDaPergunta: { html: string; texto: string } | null = null;
  if (kind === "duvida") {
    const adm = createAdminClient();
    const identidades = adm ? await identidadesDaPergunta(adm, ownerId, user.id) : null;
    const d = decidirPergunta({
      logado: true,
      urlEntrar: urlEntrar("mensagem", `/imoveis/${propertyId}`),
      proprioAnuncio: false,
      proprietario: identidades?.proprietario ?? null,
      quemPergunta: identidades?.quemPergunta ?? null,
    });
    if (!d.pode || !adm || !identidades) {
      return { ok: false, error: d.mensagem ?? MSG_CONTATO_SEM_LEITURA, pergunta: { motivo: d.motivo ?? "identidade_sem_leitura", caminho: d.caminho } };
    }
    // Cerca 4: os tectos — só para a pergunta que a regra deixa passar (uma recusa não gasta o tecto); falha fechada.
    const tecto = await tectosDaPergunta(user.id, propertyId);
    if (tecto) return { ok: false, error: tecto.mensagem ?? MSG_CONTATO_SEM_LEITURA, pergunta: { motivo: tecto.motivo!, caminho: tecto.caminho } };
    // O estado de confiança de quem pergunta vai junto ao proprietário — só sinais, nenhum contacto.
    const confianca = await confiancaDoInteressado(adm, user, identidades.quemPergunta).catch(() => null);
    confiancaDaPergunta = confianca ? blocoConfianca(confianca) : null;
  }

  // Identidade do interessado (perfil próprio — permitido pela RLS).
  // Só o nome: o aviso ao dono mostra o PRIMEIRO nome (contato nunca sai).
  const { data: me } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();
  const tenantName = me?.full_name ?? "Interessado";

  // Anti-flood: conta os leads REAIS do inquilino na última hora. Protege o
  // proprietário de spam de notificação e o custo de e-mail/WhatsApp. Cliques
  // repetidos no MESMO imóvel já são deduplicados abaixo (não contam), então o
  // teto mira a largura — muitos imóveis distintos em pouco tempo.
  {
    const desdeUmaHora = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: erroContagem } = await supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", user.id)
      .gte("created_at", desdeUmaHora);
    // Contagem ilegível não vira "0 contatos": o teto por hora vale sempre.
    if (erroContagem) return { ok: false, error: MSG_CONTATO_SEM_LEITURA };
    if ((count ?? 0) >= LEAD_LIMITE_HORA) {
      return {
        ok: false,
        error: "Você atingiu o limite de contatos por hora. Tente novamente em instantes.",
      };
    }
  }

  // Contato novo? Só notifica o dono quando há de fato um lead novo — clique
  // repetido no mesmo imóvel não re-notifica. Exceção: candidatura sempre
  // notifica (evento de maior valor no piloto); o teto de 20/h barra a
  // repetição. Distinguir "1ª candidatura" de "candidatura repetida" exigiria
  // registrar o kind no lead (migração) — hoje o lead é único por (imóvel,
  // inquilino) e o status 'new' não codifica o kind.
  let novoContato = true;
  // E202 (candidatura): o lead deste pedido — os e-mails da candidatura leem as datas dele e apontam para o cartão dele.
  let leadId: string | null = null;

  // Imóvel real: grava lead + abre conversa. Dedup por (imóvel, interessado)
  // para que cliques repetidos não criem leads/mensagens duplicados.
  {
    const { data: existing, error: erroExistente } = await supabase
      .from("leads")
      .select("id, status")
      .eq("property_id", propertyId)
      .eq("tenant_id", user.id)
      .maybeSingle();
    // Leitura falha não vira "contato novo": sem índice único em (imóvel, interessado), seria outro lead, outra
    // mensagem e outro e-mail ao dono — e, com dois leads, o maybeSingle falharia sempre e somaria mais.
    if (erroExistente) return { ok: false, error: MSG_CONTATO_SEM_LEITURA };
    novoContato = !existing;
    leadId = (existing?.id as string | undefined) ?? null;

    // E1454 fatia 3 (adenda): o motivo só vai ao proprietário se o morador marcar "Enviar o meu motivo" NESTE pedido
    // (desmarcado por defeito). Sem a marca, a candidatura vai sem motivo — o servidor já não o tira do perfil.
    const motivoLead: string | null = kind === "candidatura" ? motivoDoPedido(motivoEstadia, enviarMotivo) : null;
    // E202/E581: entrada, saída (só com a entrada válida e depois dela — a mesma regra do resumo e do check da 0258),
    // motivo e pessoas: os MESMOS campos validados no insert e na atualização da candidatura repetida.
    const campos = camposDaCandidatura({
      inicioOk: kind === "candidatura" && validarInicioEstadia(inicioDesejado, hojeBR()).ok,
      inicio: inicioDesejado ?? "",
      fim: fimDesejado ?? "",
      motivo: motivoLead,
      ocupantes: ocupantes.valor ?? null,
    });
    // E1453: o período que se GRAVA (entrada e saída válidas) fica nos 30 ao teto e no mínimo e no máximo do imóvel — a regra da
    // tela, aqui no servidor, antes de qualquer escrita (lead, conversa, marca, aviso). Sem saída: a combinar, como antes.
    if (campos.inicio_desejado && campos.fim_desejado) {
      const erroPrazo = erroPrazoDoPedido({ dias: diasDoPeriodo(campos.inicio_desejado, campos.fim_desejado), minPeriodDays: minimoImovel, maxPeriodDays: maximoImovel });
      if (erroPrazo) return { ok: false, error: erroPrazo };
    }
    const camposDoInsert = Object.fromEntries(Object.entries(campos).filter(([, v]) => v != null));

    const conversationId = idConversa(user.id, ownerId, propertyId);
    // Mensagem do inquilino: usa o texto que ele escreveu (dúvida/horários),
    // com contato mascarado (regra de ouro — nada de telefone/e-mail no chat
    // antes do aceite); sem texto, cai na mensagem padrão da ação.
    const abrirConversa = async () => {
      // E1455, cerca 2: na PERGUNTA, também os contactos disfarçados ("arroba", "[at]", rede + nome, número por extenso).
      const corpo = note && note.trim()
        ? kind === "duvida"
          ? taparContactosDaPergunta(note.trim().slice(0, 1000))
          : guardContactInfo(note.trim().slice(0, 1000)).text
        : LEAD_KIND_MSG[kind](propertyTitle);
      const { error: msgErr } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: user.id,
        receiver_id: ownerId,
        property_id: propertyId,
        body: corpo,
      });
      if (msgErr) {
        console.error("[requestLead] falha ao abrir conversa:", msgErr.code, msgErr.message);
      }
    };

    if (existing && kind === "candidatura") {
      // E581: candidatura repetida (ou depois de uma dúvida/visita) ATUALIZA o período do lead ainda sem resposta. Antes
      // nada mudava, mas os e-mails saíam de novo com o período antigo (120 dias no lugar dos 43 escolhidos) e a proposta
      // derivava dali. Já respondida (aceita/recusada): não muda nem manda e-mail — o caminho é o chat.
      if (existing.status !== "new") return { ok: false, error: MSG_CANDIDATURA_JA_RESPONDIDA };
      const adm = createAdminClient();
      if (!adm) return { ok: false, error: MSG_CANDIDATURA_NAO_ATUALIZOU };
      const { data: atualizado, error: erroAtualiza } = await adm
        .from("leads")
        .update({ ...campos, reenviada_em: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("tenant_id", user.id)
        .eq("status", "new")
        .select("id");
      if (erroAtualiza || !atualizado?.length) return { ok: false, error: MSG_CANDIDATURA_NAO_ATUALIZOU };
      // A nova escolha também vai para a conversa: o dono vê o período novo.
      await abrirConversa();
    }

    // E1455, cerca 4: a pergunta seguinte ao mesmo anúncio (conversa já aberta) chega à conversa — antes perdia-se calada
    // (ok sem escrita nenhuma). Só com texto escrito; o tecto por anúncio já a contou. O e-mail não se repete.
    if (existing && kind === "duvida" && note && note.trim()) await abrirConversa();

    if (!existing) {
      // E1455 (#4585, porta dos leads, decisão do Gerente): o lead nasce pelo acesso de serviço — a 0413 tirou a
      // permissão de o inquilino criar lead pela sessão (com ele, o caso (a) de "enviar mensagem" deixava-o escrever ao
      // dono fora da regra da pergunta). O servidor faz aqui o que a política fazia: anúncio ATIVO, deste dono, lead
      // 'new' em nome de quem tem a sessão, sem decisão nem contacto.
      const adm = createAdminClient();
      if (!adm) return { ok: false, error: MSG_CONTATO_SEM_LEITURA };
      const { data: alvo, error: erroAlvo } = await adm.from("properties").select("owner_id, status").eq("id", propertyId).maybeSingle();
      if (erroAlvo) return { ok: false, error: MSG_CONTATO_SEM_LEITURA };
      if (alvo?.status !== "active" || alvo?.owner_id !== ownerId) return { ok: false, error: "Imóvel não encontrado ou indisponível." };
      const { data: novo, error: leadErr } = await adm
        .from("leads")
        .insert({
          property_id: propertyId,
          owner_id: ownerId,
          tenant_id: user.id,
          status: "new",
          ...camposDoInsert,
        })
        .select("id")
        .maybeSingle();
      leadId = (novo?.id as string | undefined) ?? null;
      // 23505 = duplicado (corrida): não é erro real. Demais erros: registra.
      if (leadErr && leadErr.code !== "23505") {
        console.error("[requestLead] falha ao gravar lead:", leadErr.message);
      }
      // Cartões compartilháveis: a visita veio de um QR/link assinado deste imóvel? O lead guarda a atribuição.
      if (!leadErr) {
        await atribuirLead(adm, { propertyId, tenantId: user.id, cookieValor: (await cookies()).get(REF_COOKIE)?.value }).catch(() => false);
        // Prompt 50: o 1º pedido enviado ativa o morador (1× por papel).
        await registrarAtivacao(user.id, "morador", new Date(), adm);
      }
      await abrirConversa();
    }
  }

  // Marca "Você já contatou" (ordem 8302024d): dúvida, visita ou candidatura. Best-effort.
  await gravarMarca(supabase, user.id, propertyId, "contatado_em");

  // Notifica o dono só em contato NOVO — ou sempre que for candidatura (evento
  // de maior valor; o teto de 20/h barra repetição). É isto que faz os botões
  // funcionarem de verdade: o lead chega ao e-mail/WhatsApp do proprietário.
  if (novoContato || kind === "candidatura") {
    // E202 (candidatura): imóvel, interessado, período e valores no corpo, e o link do cartão desta candidatura.
    const adm = kind === "candidatura" && leadId ? createAdminClient() : null;
    const corpo = adm && leadId ? await corpoDoEmailDaCandidatura(adm, leadId, "nova").catch(() => null) : null;
    const { detailsHtml, detailsText } = corpo ?? buildLeadNotification(kind, propertyTitle, {
      name: tenantName,
    });
    // E441: candidatura (pedido) do MORADOR ao dono — a foto (ou as iniciais) e o nome dele, clicáveis para o detalhe.
    const pessoa =
      corpo && leadId && ownerId
        ? await moradorNoEmail({ donoId: ownerId, moradorId: user.id, caminho: linkCandidaturaDono(leadId), rotuloLink: "Ver a candidatura" }).catch(() => null)
        : null;
    await notify({
      // Prompt 23: candidatura tem e-mail próprio ("Nova candidatura no seu imóvel"); dúvida/visita seguem como interessado.
      event: kind === "candidatura" ? "candidatura_nova" : "new_lead",
      email: ownerEmail ?? undefined,
      phone: ownerPhone ?? undefined,
      name: ownerName ?? undefined,
      userId: ownerId ?? undefined,
      // E570: o clique cai no cartão DESTA candidatura (mesmo sem o corpo do e-mail).
      pushUrl: kind === "candidatura" && leadId ? linkCandidaturaDono(leadId) : "/dashboard/leads",
      imovelId: propertyId,
      // E570: no sino, a candidatura nomeia o morador pelo PRIMEIRO nome (o mesmo do e-mail; sem nome, "Candidato(a)") e o
      // imóvel, e o clique cai
      // no cartão DESTA candidatura (refId = a candidatura).
      ...(kind === "candidatura" && leadId
        ? { tituloAviso: tituloAvisoCandidatura({ candidato: primeiroNome(me?.full_name), imovel: propertyTitle }), refId: leadId, papelAviso: "dono" as const }
        : {}),
      ...(corpo ? { body: corpo.body } : {}),
      detailsHtml: (pessoa ? pessoa.html + (detailsHtml ?? "") : detailsHtml) + (confiancaDaPergunta?.html ?? ""),
      detailsText: [pessoa ? [pessoa.texto, detailsText ?? ""].filter(Boolean).join("\n") : detailsText, confiancaDaPergunta?.texto]
        .filter(Boolean)
        .join("\n\n"),
    });
    // E202 (candidatura): a confirmação de envio ao morador, com os mesmos dados (antes: nenhum e-mail).
    if (adm && leadId) {
      const meu = await corpoDoEmailDaCandidatura(adm, leadId, "enviada").catch(() => null);
      if (meu && user.email) {
        await notify({
          event: "application_received",
          email: user.email,
          name: me?.full_name && !String(me.full_name).includes("@") ? String(me.full_name).trim().split(/\s+/)[0] : undefined,
          userId: user.id,
          pushUrl: linkCandidaturaMorador(leadId),
          imovelId: propertyId,
          body: meu.body,
          detailsHtml: meu.detailsHtml,
          detailsText: meu.detailsText,
        });
      }
    }
  }

  return { ok: true };
}

/** Envia uma mensagem no chat (cria/usa a conversa). Best-effort em demo. */
export async function sendMessage(input: {
  conversationId?: string;
  receiverId?: string;
  propertyId?: string;
  body: string;
  /** Prompt 55-E2: texto vindo de uma resposta rápida — com contato direto, BLOQUEIA (não mascara). */
  respostaRapida?: boolean;
  /** E445: a pessoa viu o aviso de termo ofensivo e enviou mesmo assim (vai para a fila de moderação). */
  enviarMesmoAssim?: boolean;
}): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true, id: input.conversationId };
  if (input.respostaRapida && temContato(input.body)) return { ok: false, error: MSG_CONTATO_BLOQUEADO };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !input.receiverId) return { ok: false, error: "Dados incompletos." };

  // Id SEMPRE recalculado no servidor (as duas pessoas + imóvel): o valor que
  // vem do cliente é ignorado, para não dar para "entrar" em outra conversa.
  const conversationId = idConversa(user.id, input.receiverId, input.propertyId);

  // Proteção de contato: telefones/e-mails/links de mensageria são mascarados
  // ANTES de gravar — a negociação fica registrada na plataforma e o contato
  // direto só é liberado no fluxo oficial (após o aceite do proprietário).
  const { text: safeBody, documento } = guardContactInfo(input.body);
  // Prompt 32: CPF/RG não vai pelo chat (nem mascarado) — vai no campo Ocupantes da estadia.
  if (documento) return { ok: false, error: `${DOCUMENTO_BLOQUEADO}.` };
  // E445 (item 3): termo de ódio/xingamento grave → aviso ANTES de enviar; só segue com a confirmação da pessoa.
  const ofensa = termoOfensivo(safeBody);
  if (ofensa && !input.enviarMesmoAssim) return { ok: false, ofensa: true, error: AVISO_OFENSA };

  const { data: gravada, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      receiver_id: input.receiverId,
      property_id: input.propertyId ?? null,
      body: safeBody,
    })
    .select("id, receiver_id")
    .single();
  if (error || !gravada) {
    console.error("[sendMessage] falha ao gravar:", error?.code, error?.message);
    return { ok: false, error: "Não foi possível enviar a mensagem agora. Tente de novo em instantes." };
  }
  // Destinatário pela LINHA GRAVADA (que passou na RLS), não pelo parâmetro.
  const destinatarioId = gravada.receiver_id as string;
  // E445: enviada mesmo com o aviso → fila de moderação (quem, conversa, termo); no 3º registro, a equipe é avisada.
  if (ofensa) {
    const adm = createAdminClient();
    if (adm) await registrarOfensa(adm, { autorId: user.id, conversationId, messageId: (gravada.id as string) ?? null, termo: ofensa }).catch(() => null);
  }

  // Notifica o destinatário por e-mail com o LINK para responder NO SITE
  // (nunca por e-mail — mantém o registro). Best-effort: falha de notificação
  // não derruba o envio. O contato vem da RPC escopada (migração 0024); sem a
  // migração, segue sem notificar.
  try {
    // C3: contato (PII) só no servidor, via service role. A relação entre as
    // partes já foi provada: o INSERT acima passou na RLS de messages (exige
    // lead ou resposta a pedido). A RPC antiga dependia de auth.uid(), que é
    // nulo com service role — por isso a leitura direta, escopada ao destinatário.
    const admin = createAdminClient();
    const { data: contact } = admin
      ? await admin
          .from("profiles")
          .select("full_name, email, phone")
          .eq("id", destinatarioId)
          .maybeSingle()
      : { data: null };
    // Anti-spam de e-mail: no máximo 1 e-mail por conversa a cada 30 min (o
    // resto da rajada fica só no site) e 30 e-mails/hora disparados por quem
    // escreve. A mensagem em si SEMPRE é gravada — só o e-mail é contido.
    const podeAvisar =
      !!contact?.email &&
      (await dentroDoLimite(`msg-email:${conversationId}:${destinatarioId}`, 1, 30 * 60)) &&
      (await dentroDoLimite(`msg-email-remetente:${user.id}`, 30, HORA));
    const { data: me } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();
    // Identidade pós-aceite: só o PRIMEIRO nome no e-mail (nunca o sobrenome).
    const senderName = (me?.full_name ?? "").trim().split(/\s+/)[0] || "Um usuário";
    // Prompt 44: o push da mensagem nova não depende do limite do e-mail. O notify() decide pela matriz: sem push com a
    // conversa aberta há menos de 10 min, agrupado por conversa ("3 mensagens novas de Ana") e sem o texto.
    const comEmail = !!contact?.email && podeAvisar;
    const link = `${SITE_URL}${urlDaConversa(conversationId)}`;
    if (comEmail || contact) {
      // Nome e prévia são texto do USUÁRIO: sem HTML ativo e sem links no e-mail.
      const nomeHtml = textoEmail(senderName, 40);
      const previewHtml = textoEmail(safeBody, 140);
      const previewTexto = textoPlano(safeBody, 140);
      // E267: o corpo nomeia quem escreveu e o imóvel da conversa (só lido quando há e-mail a mandar).
      const { data: imovelConversa } =
        comEmail && admin && input.propertyId ? await admin.from("properties").select("title").eq("id", input.propertyId).maybeSingle() : { data: null };
      const imovelTitulo = (imovelConversa?.title as string | null | undefined) ?? null;
      await notify({
        event: "new_message",
        body: corpoMensagemNova({ remetente: senderName, imovelTitulo }),
        email: comEmail ? (contact!.email as string) : undefined,
        name: contact?.full_name ?? undefined,
        userId: destinatarioId,
        pushUrl: urlDaConversa(conversationId),
        imovelId: input.propertyId,
        conversationId,
        // E533: o aviso do sino guarda a conversa — abrir a conversa marca esses avisos como lidos.
        refId: conversationId,
        remetenteNome: senderName,
        // E482: a prévia vira o texto do aviso no sino (limpa e com o filtro de contato no gravarAviso).
        previaAviso: safeBody,
        detailsHtml:
          `<p><strong>${nomeHtml}</strong> escreveu:</p>` +
          `<blockquote style="margin:8px 0;padding:8px 12px;border-left:3px solid #0F766E;color:#374151">${previewHtml}</blockquote>` +
          `<p><a href="${link}" style="display:inline-block;background:#0F766E;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">Responder no Viva Nomads</a></p>` +
          `<p style="color:#6b7280;font-size:12px">Responda sempre pela plataforma — assim a conversa fica registrada e protegida. Não responda este e-mail.</p>`,
        detailsText: `${textoPlano(senderName, 40)}: ${previewTexto}\n\nResponda pela plataforma (a conversa fica registrada): ${link}`,
      });
    }
  } catch {
    /* notificação é best-effort */
  }

  return { ok: true, id: conversationId };
}

/**
 * Exclui um imóvel do proprietário logado (usado para descartar RASCUNHOS).
 * Apaga as tabelas-filhas (best-effort) e a linha do imóvel — sempre escopado a
 * owner_id (a RLS reforça). Demo/preview: no-op de sucesso.
 */
export async function deleteProperty(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };

  // Prompt 58: as fotos saem do bucket com o anúncio (o hash fica, antifraude). Só as do próprio dono.
  // E953: a leitura/recusa/exclusão moram em excluirRascunhoDoDono (draft_data pela RPC do C4; só rascunho; sem a lista
  // das fotos, para antes de apagar). O cliente é o da SESSÃO do dono.
  const r = await excluirRascunhoDoDono(supabase, user.id, id);
  if (!r.ok) {
    if (r.erroBanco) console.error("[deleteProperty]", id, (r.erroBanco as { code?: string }).code);
    return { ok: false, error: r.error };
  }
  // E705 (resíduo 2): a foto que só existe no draft_data (autosave do editor) também sai do bucket; a guarda do E308 protege o que outro anúncio usa.
  if (r.urlsFotos.length) await apagarFotosDoAnuncio(createAdminClient(), r.urlsFotos);
  revalidarAnuncio(id, revalidatePath);
  return { ok: true };
}

/** Operação guardada no estado do editor (draft_data). */
function rascunhoOperacao(d: unknown): { ownershipType?: unknown; subleaseAuthorized?: unknown } {
  return d && typeof d === "object" ? (d as { ownershipType?: unknown; subleaseAuthorized?: unknown }) : {};
}

/**
 * Autosave do RASCUNHO no servidor (P0 — perda de dados). Faz upsert de uma
 * linha `properties` status='draft' guardando o estado COMPLETO do editor em
 * `draft_data` (migration 0043) + os poucos campos NOT NULL (title/city/price)
 * para o card de "Meus imóveis". Sem geocode, sem tabelas-filhas, sem checar
 * limite de plano (rascunho não consome vaga). Devolve o id do rascunho para as
 * próximas gravações atualizarem a mesma linha. Demo/preview: no-op de sucesso.
 */
export async function saveDraftData(snap: {
  id?: string | null;
  title?: string;
  city?: string;
  monthlyPrice?: number;
  neighborhood?: string;
  bedrooms?: number;
  bathrooms?: number;
  areaM2?: number;
  description?: string;
  data: unknown;
  /** P0 (30/10): "Começar outro" — o dono pediu um anúncio NOVO: nunca reaproveita o rascunho vazio recente. */
  novo?: boolean;
}): Promise<{ ok: boolean; id?: string; error?: string; demo?: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Não autenticado." };

  const op = rascunhoOperacao(snap.data);
  const fields = {
    owner_id: user.id,
    status: "draft" as const,
    title: (snap.title?.trim() || TITULO_AUTOMATICO_DO_RASCUNHO).slice(0, 200),
    city: snap.city?.trim() || "Uberlândia",
    monthly_price: Number.isFinite(snap.monthlyPrice) ? (snap.monthlyPrice as number) : 0,
    // Colunas que a prontidão lê (Visão geral, Meus imóveis): endereço e detalhes não ficam só no draft_data.
    ...camposDeConteudoDoRascunho(snap),
    // 59-C1: a operação vai junto, pela regra do updateProperty — uma linha antiga "própria com sublocação" (que a
    // restrição da 0200 recusa em qualquer update) fica no permitido já no primeiro autosave.
    ...colunasDeOperacao(op.ownershipType, op.subleaseAuthorized),
    // E614 (ORDEM-DUET-137): toda gravação sai carimbada daqui — também a que cria o rascunho ao sair da Qualificação.
    draft_data: rascunhoCarimbado(snap.data, new Date()) as object,
  };

  // Anúncio novo (sem id): continua o rascunho vazio de menos de 72 h em vez de abrir outro igual (ordem 378c07c4).
  // P0 (30/10): o "Começar outro" pede um anúncio novo de verdade — o inacabado continua no aviso e em Meus anúncios.
  const rascunhoId = snap.id || (snap.novo === true ? null : await rascunhoVazioRecente(supabase, user.id));
  if (rascunhoId) {
    const { atualizou, error } = await atualizarRascunhoDoDono(supabase, rascunhoId, user.id, fields);
    if (error) {
      // O erro do banco não some mais: o código fica no log do servidor e a causa em português vai para a tela.
      const e = error as Parameters<typeof erroBancoPT>[0];
      console.error("[saveDraftData]", rascunhoId, e?.code, e?.message);
      return { ok: false, error: erroBancoPT(e) };
    }
    // 0 linhas = rascunho de outro dono (ou já publicado): não liga foto nem qualificação.
    if (!atualizou) return { ok: true, id: rascunhoId };
    // E611: as quatro gravações não dependem umas das outras — em paralelo. O autosave roda a cada mudança e, como as
    // Server Actions vão uma por vez por aba, cada segundo dele atrasa todas as leituras da tela.
    await Promise.all([
      gravarChegadaEPedido(supabase, user.id, rascunhoId, chegadaDoRascunho(snap.data)),
      sincronizarFotos(supabase, rascunhoId, user.id, urlsDoRascunho(snap.data)),
      ligarQualificacaoAoImovel(supabase, user.id, rascunhoId),
      ligarMatriculaAoImovel(createAdminClient(), user.id, rascunhoId),
    ]);
    return { ok: true, id: rascunhoId };
  }
  const { data, error } = await supabase.from("properties").insert(fields).select("id").single();
  if (error) {
    console.error("[saveDraftData] novo", error.code, error.message);
    return { ok: false, error: erroBancoPT(error) };
  }
  // E268-B: o primeiro rascunho declara a intenção de anunciar (boas-vindas de dono, uma por conta).
  await registrarIntencaoDeAnunciar(supabase, user.id);
  await gravarChegadaEPedido(supabase, user.id, data.id as string, chegadaDoRascunho(snap.data));
  await sincronizarFotos(supabase, data.id as string, user.id, urlsDoRascunho(snap.data));
  // A qualificação enviada antes do rascunho passa a pertencer a ele (prontidão "Em análise", não "Não enviado").
  await ligarQualificacaoAoImovel(supabase, user.id, data.id as string);
  await ligarMatriculaAoImovel(createAdminClient(), user.id, data.id as string);
  return { ok: true, id: data.id };
}

/**
 * Grava as fotos do anúncio em `property_photos` (a 1ª é a capa) — é daí que
 * saem a contagem do "Meus imóveis", o photo_count e a trava de 8 fotos para
 * publicar. Só regrava quando a lista mudou (o autosave roda a cada edição).
 * Só fotos do bucket na pasta do dono. Best-effort: falha não derruba o salvar.
 */
async function sincronizarFotos(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  propertyId: string,
  ownerId: string,
  urls: readonly unknown[]
): Promise<void> {
  const novas = fotosDoDono(urls, ownerId);
  try {
    const { data: atuais } = await supabase
      .from("property_photos")
      .select("url")
      .eq("property_id", propertyId)
      .order("sort_order");
    const iguais =
      (atuais ?? []).length === novas.length && (atuais ?? []).every((r, i) => r.url === novas[i]);
    if (iguais) return;
    await supabase.from("property_photos").delete().eq("property_id", propertyId);
    if (novas.length > 0) {
      const { error } = await supabase
        .from("property_photos")
        .insert(novas.map((url, i) => ({ property_id: propertyId, url, sort_order: i })));
      if (error) console.error("[sincronizarFotos] falha ao gravar fotos:", error.message);
      else await ligarHashesAoImovel(createAdminClient(), propertyId, novas);
    }
    // Prompt 58: a foto que o dono tirou do anúncio sai do bucket (o hash fica).
    const sairam = ((atuais ?? []) as { url: string }[]).map((r) => r.url).filter((u) => !novas.includes(u));
    if (sairam.length) await apagarFotosDoAnuncio(createAdminClient(), sairam);
  } catch (e) {
    console.error("[sincronizarFotos] erro:", e);
  }
}

/**
 * E420: abre o rascunho da URL só se ele é DESTA conta. A RPC só devolve a linha ao dono: sem linha, o rascunho não
 * existe ou é de outra conta (uma resposta só — não revela o anúncio dos outros). Falha da leitura: "indisponível".
 */
export async function abrirRascunho(id: string): Promise<{ ok: true; draft: unknown } | { ok: false; motivo: MotivoRascunhoFechado }> {
  if (!idDeRascunhoValido(id)) return { ok: false, motivo: "nao_encontrado" };
  const supabase = await createClient();
  if (!supabase) return { ok: true, draft: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, motivo: "nao_encontrado" };
  // E420 (resíduo): só o dono abre. Admin e quem tem candidatura também recebem a linha privada (com draft_data nulo).
  const { data: dono, error: erroDono } = await supabase.from("properties").select("owner_id").eq("id", id).maybeSingle();
  if (erroDono) return { ok: false, motivo: "indisponivel" };
  if (!rascunhoDaConta(dono as { owner_id?: string | null } | null, user.id)) return { ok: false, motivo: "nao_encontrado" };
  const { data, error } = await supabase.rpc("property_private_details", { prop_id: id });
  if (error) return { ok: false, motivo: "indisponivel" };
  const row = (Array.isArray(data) ? data[0] : data) as { draft_data?: unknown } | null;
  if (!row) return { ok: false, motivo: "nao_encontrado" };
  // E614 (ORDEM-DUET-137/139): rascunho sem carimbo (anterior à regra) reabre com a hora que se conhece dele — a da
  // última gravação da linha (updated_at, 0346) e, enquanto não for regravada, a da criação. Só leitura: o rascunho
  // gravado não muda ao abrir (E516). Sem a coluna (deploy antes da migração), fica a hora da criação.
  const hora = await supabase.from("properties").select("updated_at, created_at").eq("id", id).eq("owner_id", user.id).maybeSingle();
  const linha = (hora.error ? (await supabase.from("properties").select("created_at").eq("id", id).eq("owner_id", user.id).maybeSingle()).data : hora.data) as { updated_at?: string | null; created_at?: string | null } | null;
  row.draft_data = rascunhoComHoraConhecida(row.draft_data ?? null, linha?.updated_at ?? null, linha?.created_at ?? null);
  return { ok: true, draft: await semFotosApagadas(row.draft_data ?? null, user.id) };
}

/**
 * E660: a ficha "o que tem dentro" já gravada na coluna do imóvel do dono (rascunho retomado sem ficha no draft_data).
 * Só o dono lê (filtro por owner_id). Sem ficha, sem coluna (migração 0316 ausente) ou erro: null.
 */
export async function fichaDentroDoImovel(id: string): Promise<FichaDentro | null> {
  const supabase = await createClient();
  if (!supabase || !idDeRascunhoValido(id)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("properties").select("ficha_dentro").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (error) return null;
  return normalizarFicha((data as { ficha_dentro?: unknown } | null)?.ficha_dentro);
}

/** E426: o draft_data sem as fotos cujo arquivo já saiu do bucket (nada de miniatura quebrada ao retomar). */
async function semFotosApagadas(draft: unknown, ownerId: string): Promise<unknown> {
  if (!draft || typeof draft !== "object" || !Array.isArray((draft as { photos?: unknown }).photos)) return draft;
  return rascunhoSemFotosApagadas(draft, await arquivosDoDono(createAdminClient(), ownerId));
}

/**
 * L1-1 (D-V3): o endereço já GRAVADO do imóvel do dono, para o "Enviar documento" do passo Onde fica não travar quando
 * a tela chega vazia ou em outro formato (rascunho retomado). Vem do rascunho (draft_data: CEP, rua, número) e, sem ele,
 * da linha exata gravada (exact_address: "Rua, número, complemento"). Só o dono lê (RPC confere). null sem nada.
 */
export async function enderecoGravadoDoImovel(id: string): Promise<{ cep: string; rua: string; numero: string } | null> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(id)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.rpc("property_private_details", { prop_id: id });
  const row = (Array.isArray(data) ? data[0] : data) as { draft_data?: Record<string, unknown> | null; exact_address?: string | null } | null;
  if (!row) return null;
  const d = row.draft_data && typeof row.draft_data === "object" ? row.draft_data : {};
  const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const rua = txt(d.street) || txt(row.exact_address);
  const r = { cep: txt(d.cep), rua, numero: txt(d.street) ? txt(d.numero) : "" };
  return r.cep || r.rua || r.numero ? r : null;
}

// ── A1: copiar um anúncio existente ─────────────────────────────────────────────────────────────────────────────────

/**
 * A1 (decisão do Daniel, cercas do coordenador): "Copiar como novo anúncio" cria um RASCUNHO novo do dono com a marca
 * da cópia (o original e o padrão mínimo confirmado lá). O conteúdo entra no editor, que carrega o original pelo mesmo
 * leitor da edição e tira o que é da casa de lá (lib/anuncio/copiar-anuncio). O original não muda.
 */
export async function copiarAnuncio(origemId: string): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, erro: "Copiar não está disponível na demonstração." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, erro: "Entre na sua conta para copiar o anúncio." };
  if (!UUID_RE.test(origemId)) return { ok: false, erro: "Anúncio inválido." };
  const { data: origem } = await supabase.from("properties").select("id, title, city").eq("id", origemId).eq("owner_id", user.id).maybeSingle();
  if (!origem) return { ok: false, erro: "Não encontramos este anúncio na sua conta." };
  const conf = await confortoDoImovel(origem.id as string).catch(() => null);
  const padrao = conf ? conf.itens.filter((i) => i.confirmado).map((i) => i.chave) : [];
  const res = await saveDraftData({
    id: null,
    novo: true,
    title: origem.title as string,
    city: (origem.city as string) || "",
    monthlyPrice: 0,
    data: marcaDaCopia({ id: origem.id, title: origem.title }, padrao),
  });
  if (!res.ok || !res.id) return { ok: false, erro: res.error ?? "Não foi possível copiar o anúncio agora. Tente de novo em instantes." };
  revalidatePath("/dashboard/imoveis");
  return { ok: true, id: res.id };
}
// ── fim A1 ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Rascunho mais recente do dono (para "Novo anúncio detecta rascunho" e o card
 * de pendência da Visão geral). Devolve o snapshot completo (`data`) para o
 * cálculo honesto de "% completo". null se não houver. */
export async function getLatestDraft(): Promise<{
  id: string;
  title: string;
  /** O dia do cadastro (created_at, ISO): o nome do rascunho sem título (nomeDoRascunho, E1425). */
  criadoEm: string | null;
  data: unknown;
  /** Prontidão real (fonte única) — o "% completo" e o "falta" de todas as telas. */
  prontidao: Prontidao | null;
} | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("properties")
    .select("id, title, created_at")
    .eq("owner_id", user.id)
    .eq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  // C4: draft_data vem pela RPC (coluna sensível fora do SELECT por coluna).
  const { data: priv } = await supabase.rpc("property_private_details", { prop_id: data.id });
  const row = Array.isArray(priv) ? priv[0] : priv;
  // E498: a qualificação do rascunho entra no cálculo (o mesmo pct da barra do assistente).
  const fatos = (await fatosDosImoveis(supabase, user.id, [data.id as string], { qualificacaoDoRascunho: true })).get(data.id as string) ?? null;
  const prontidao = fatos ? prontidaoAnuncio(fatos) : null;
  return {
    id: data.id as string,
    title: (data.title as string) || TITULO_AUTOMATICO_DO_RASCUNHO,
    criadoEm: (data.created_at as string | null) ?? null,
    data: await semFotosApagadas((row as { draft_data?: unknown } | null)?.draft_data ?? null, user.id),
    prontidao,
  };
}

// ── 64-B: pausar e reativar anúncio pelo dono ──────────────────────────────────────────────────────────────────────

export type ResultadoPausa = { ok: true; mensagem?: string } | { ok: false; erro: string; faltas?: { rotulo: string; href: string }[] };

/** O dono do anúncio (pela sessão) — ou null. */
async function anuncioDoDono(id: string) {
  const supabase = await createClient();
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("properties")
    .select("id, owner_id, status, pausa_motivo, city, descricao_gerada_por_ia")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!data) return null;
  return { supabase, userId: user.id, p: data as { id: string; owner_id: string; status: string; pausa_motivo: string | null; city: string | null; descricao_gerada_por_ia: boolean | null } };
}

function revalidarPausa(id: string) {
  revalidatePath("/dashboard/imoveis");
  revalidatePath("/dashboard");
  // E33: todas as listagens públicas (home incluída), não só /buscar e a página do anúncio.
  revalidarAnuncio(id, revalidatePath);
}

/**
 * 65-B: grava SÓ o arquivo do vídeo, na hora em que o dono envia, troca ou remove na seção Vídeo do editor. O
 * enviador já apaga o arquivo anterior do bucket; gravar na hora evita o anúncio apontar para um arquivo que não
 * existe mais se a pessoa sair sem "Salvar seção". Caminho só da pasta do próprio dono; "" remove.
 */
export async function gravarVideoArquivo(id: string, videoArquivo: string): Promise<ActionResult> {
  const a = await anuncioDoDono(id);
  if (!a) return { ok: false, error: "Anúncio não encontrado." };
  const coluna = colunaVideoArquivo(videoArquivo, a.userId);
  if (!("video_arquivo" in coluna)) return { ok: false, error: "Vídeo não encontrado." };
  const { error } = await a.supabase.from("properties").update(coluna).eq("id", id).eq("owner_id", a.userId);
  if (error) return { ok: false, error: "Não foi possível gravar o vídeo agora. Tente de novo." };
  revalidatePath(`/imoveis/${id}`);
  revalidatePath(`/dashboard/imoveis/${id}/editar`);
  return { ok: true };
}

/** O que está em andamento no anúncio e CONTINUA depois da pausa (a tela lista antes de confirmar). */
export async function emAndamentoDoAnuncio(id: string): Promise<EmAndamento | null> {
  const a = await anuncioDoDono(id);
  const adm = createAdminClient();
  if (!a || !adm) return null;
  // Achado nº 23: contagem que falha LANÇA (antes virava 0 e a tela de pausa omitia contratos, propostas e visitas).
  const contar = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const r = await q;
    if (r.error) throw new Error("Não foi possível conferir o que está em andamento.");
    return r.count ?? 0;
  };
  const [candidaturasAbertas, propostasAceitas, visitasMarcadas, contratosVigentes] = await Promise.all([
    contar(adm.from("leads").select("id", { count: "exact", head: true }).eq("property_id", id).in("status", ["new", "accepted"])),
    contar(adm.from("propostas").select("id", { count: "exact", head: true }).eq("property_id", id).in("status", ["aceita", "em_contrato"])),
    contar(adm.from("visitas_video").select("id", { count: "exact", head: true }).eq("property_id", id).eq("status", "confirmado")),
    contar(adm.from("contratos").select("id", { count: "exact", head: true }).eq("property_id", id).eq("status", "ativo")),
  ]);
  return { candidaturasAbertas, propostasAceitas, visitasMarcadas, contratosVigentes };
}

/**
 * Pausar (dono): publicado → pausado com motivo "dono". Sai da busca, do mapa e dos alertas; a página pública diz que
 * está pausado; não aceita candidatura, proposta nem visita novas. O que está em andamento continua. Nunca bloqueado.
 */
export async function pausarAnuncio(id: string): Promise<ResultadoPausa> {
  const a = await anuncioDoDono(id);
  if (!a) return { ok: false, erro: "Anúncio não encontrado." };
  if (a.p.status !== "active") return { ok: false, erro: "Só um anúncio publicado pode ser pausado." };
  // O motivo só o servidor grava (a coluna não é do dono, 0223): cliente de serviço, depois de conferir o dono acima.
  const adm = createAdminClient();
  if (!adm) return { ok: false, erro: MSG_PAUSAR_FALHOU };
  const { data, error } = await adm
    .from("properties")
    .update({ status: "paused", pausa_motivo: "dono" })
    .eq("id", id)
    .eq("owner_id", a.userId)
    .eq("status", "active")
    .select("id");
  if (error || !data?.length) return { ok: false, erro: MSG_PAUSAR_FALHOU };
  revalidarPausa(id);
  return { ok: true, mensagem: "Anúncio pausado. Ele saiu da busca; o que já estava em andamento continua." };
}

/**
 * Reativar (dono): só o que ELE pausou, e pela MESMA porta da publicação — cidade aberta, prontidão (documento, fotos,
 * padrão mínimo…) e aceite do termo de IA quando a descrição veio da IA (E233-A: sem vaga no plano). Faltando algo: a lista do que falta, cada item com o link para resolver. Os gatilhos do banco conferem de novo.
 */
export async function reativarAnuncio(id: string): Promise<ResultadoPausa> {
  const a = await anuncioDoDono(id);
  if (!a) return { ok: false, erro: "Anúncio não encontrado." };
  const { supabase, userId, p } = a;
  if (p.status !== "paused") return { ok: false, erro: "Este anúncio não está pausado." };
  if (!donoPodeReativar(p.pausa_motivo)) {
    const t = textoDaPausa(p.pausa_motivo);
    return { ok: false, erro: t.motivo, faltas: t.caminho ? [t.caminho] : [] };
  }
  const editar = `/dashboard/imoveis/${id}/editar`;
  const faltas: { rotulo: string; href: string }[] = [];
  const cidade = p.city ? await cidadeFechada(supabase, userId, p.city) : null;
  if (cidade) faltas.push({ rotulo: cidade, href: editar });
  const pr = await prontidaoDoImovel(supabase, userId, id);
  for (const i of pr?.obrigatorios ?? []) if (!i.ok) faltas.push({ rotulo: fraseDaPendencia(i), href: destinoPendencia({ id, status: p.status }, i.etapa) });
  if (p.descricao_gerada_por_ia) {
    const { count } = await supabase.from("anuncio_aceites_ia").select("id", { count: "exact", head: true }).eq("property_id", id).eq("versao_termo", TERMO_IA_VERSAO);
    if (!count) faltas.push({ rotulo: "Aceite do termo da IA (confira o texto e aceite na etapa Revisar)", href: editar });
  }
  // E1436 (#4572, mordida da Pista 3): reativar põe as fotos gravadas de volta em público — a mesma trava de coerência
  // da publicação, antes da mudança de estado.
  const misturadas = await recusaDeCoerenciaDoAnuncio(createAdminClient(), id, userId);
  if (misturadas) faltas.push({ rotulo: misturadas, href: editar });
  if (faltas.length) return { ok: false, erro: "Para reativar, falta:", faltas };
  // Pela sessão do dono: os gatilhos de publicação do banco (documento, fotos, padrão mínimo, laudo, IA) valem aqui.
  const { data, error } = await supabase.from("properties").update({ status: "active" }).eq("id", id).eq("owner_id", userId).eq("status", "paused").select("id");
  // Auditoria de erros (achado nº 2): nada de texto cru do banco na tela. As mensagens dos gatilhos de publicação
  // (em português, nossas) passam; o resto vira a frase em português (erroBancoPT).
  if (error || !data?.length) return { ok: false, erro: erroBancoPT(error, MSG_REATIVAR_FALHOU) };
  // E1450: o MESMO caminho de avisos da publicação (antes só as buscas salvas; os pedidos compatíveis ficavam de fora).
  await avisarPublicacao(id);
  revalidarPausa(id);
  return { ok: true, mensagem: "Anúncio reativado: ele voltou para a busca." };
}
