"use server";

import { resolverAvisos } from "@/lib/notifications/avisos-servidor";
import { corpoAnuncioCompartilhar, paraNotify } from "@/lib/notifications/corpo-e267-residual";
import { after } from "next/server";
import { headers } from "next/headers";
import { HREF_CONFIRMADA } from "@/lib/estadia/confirmacao";
import { HREF_CONTRATO_DA_ESTADIA } from "@/lib/estadia/estadia";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notifications";
import { sendEmail } from "@/lib/notifications/email";
import { emailCodigoAssinatura } from "@/lib/notifications/montar-email";
import { garantirCartao } from "@/lib/data/cartoes-servidor";
import { congelarInstrucaoSaida } from "@/lib/data/estadia";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site";
import { congelarFicha, normalizarFicha } from "@/lib/ficha-dentro/ficha-dentro";
import {
  assuntoAvisoOutraParte,
  avisoAssinatura,
  linhasAssinatura,
  hashResumo,
  petsRegrasDoResumo,
  totalMesAplicavel,
  limpezaDoContrato,
  outrosCustosDoContrato,
  motivoNaoPodeAssinar,
  assinaturaFechadaPelaEntrada,
  MSG_ENTRADA_PASSOU_SEM_ASSINAR,
  papelNoContrato,
  resumoContrato,
  linhasParaHash,
  type PapelContrato,
} from "@/lib/contrato-assinar";
import { qtdPetsCongelada } from "@/lib/anuncio/pets-regras";
import { normalizarLimpezaEstadia } from "@/lib/anuncio/limpeza-estadia";
import { extrasParaCongelar, type FonteDosExtras } from "@/lib/contrato/valores-do-aceite-servidor";
import type { ExtrasDoAceite } from "@/lib/contrato/valores-do-aceite";
import { motivoFaltamInstrucoes } from "@/lib/checkin";
import { instrucoesPreenchidas } from "@/lib/checkin-servidor";
import { nomeCompleto } from "@/lib/perfil/perfil-publico";
import { estadoDoContratoUnico, seloParaEquipe, type EstadoContrato } from "@/lib/contrato-estado";
import { ehAdmin } from "@/lib/data/admin-guard";
import { escaparHtml } from "@/lib/escapar-html";
import { blocoDados } from "@/lib/notifications/modelo-email";
import { aberturaAssinatura, contaDoContrato, contasDoContrato, linhasContrato, proximoPassoAssinatura } from "@/lib/notifications/dados-negociacao";
import { PROPOSTA_FORA_DO_FECHAMENTO, propostaDoFechamentoDoLead } from "@/lib/data/propostas-servidor";
import { montarLinhaDoTempo, type EtapaEstadia } from "@/lib/estadia-linha-tempo";
import { DIAS_POR_MES, periodoDosBlocos } from "@/lib/contrato-blocos";
import { prazoDaJanela } from "@/lib/conferencia";
import { horaParaQuemVe } from "@/lib/estadia/hora-da-entrada";
import { ancoraDaEntrada, datasDaJanela, horaDeEntrada, janelaVigente, type JanelaDoContrato } from "@/lib/data/janela-conferencia";
import {
  MSG_CODIGO_BLOQUEADO,
  VALIDADE_CODIGO_ASSINATURA_MS,
  conferirCodigo,
  gerarCodigoAssinatura,
  hashCodigoAssinatura,
  incrementarFalhas,
  podeReenviar,
  type LinhaCodigo,
} from "@/lib/contrato-codigo";

/*
  Assinatura eletrônica na plataforma (ordem 0fd301f0, F40). A leitura passa pelo RLS (as duas partes);
  a gravação é SÓ do servidor: valida a sessão, o papel, o status e o aceite, e registra
  quem/quando/IP/hash do resumo que a pessoa viu em contrato_assinaturas.
*/

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ContratoParaAssinar {
  id: string;
  imovel: string;
  status: string;
  papel: PapelContrato;
  resumo: string[];
  assinadoProprietarioEm: string | null;
  assinadoInquilinoEm: string | null;
  aviso: string;
  euAssinei: boolean;
  /** E1283 (lote 58): a entrada passou sem as duas assinaturas — ninguém assina mais (a tela mostra a frase). */
  assinaturaFechada: boolean;
  /** F37: data de início da estadia (1º bloco), AAAA-MM-DD; entra no resumo; se a outra parte assinou antes disso, o hash segue o texto dela (linhasParaHash). */
  inicioEstadia: string | null;
  /** Entrada, conferência e saída com dia e horário (vazio se o contrato ainda não tem blocos). */
  linhaDoTempo: EtapaEstadia[];
  /** Estado pela fonte única (o mesmo selo das listas e da carteira). */
  estado: EstadoContrato;
  /** Prazo da conferência de entrada (ISO), pela fonte única prazoConferenciaEntrada (Prompt 35B, F2). */
  prazoConferenciaEm: string | null;
  /** Prazo da conferência de saída (ISO), pela fonte única prazoConferenciaSaida (Prompt 56). */
  prazoConferenciaSaidaEm: string | null;
}

interface LinhaContrato {
  id: string;
  tenant_id: string;
  status: string;
  aluguel_mensal: number | string;
  prazo_total_dias: number | string;
  qtd_ocupantes: number | string;
  created_at: string;
  assinado_proprietario_em: string | null;
  assinado_inquilino_em: string | null;
  properties: { title?: string; address?: string | null; city?: string | null; owner_id?: string; pets_regras?: unknown } | null;
  pets_regras_congeladas?: unknown;
  property_id?: string;
  /** ORDEM-2403, adendo: a candidatura e a proposta do contrato (os valores fixam-se na aceitação). */
  lead_id?: string | null;
  proposta_id?: string | null;
  /** Pacote de limpeza do aceite (antes da 1ª assinatura; contrato anterior à regra: o do anúncio agora). */
  limpeza_viva?: unknown;
  /** Condomínio + contas fixas do aceite (antes da 1ª assinatura; contrato anterior à regra: os do anúncio agora). */
  outros_custos_vivos?: number;
  /** Pets do inquilino agora (só vale antes da 1ª assinatura; depois vale o congelado). */
  qtd_pets_vivos?: number;
  contrato_blocos?: { inicio: string; fim: string; status?: string | null }[] | null;
  pagamentos_bloco?: { tipo?: string | null; confirmado_pelo_inquilino?: boolean | null; anulado_em?: string | null }[] | null;
}

// E197: as colunas do estado (status, assinaturas e pagamentos com anulado_em) são as de COLUNAS_ESTADO_CONTRATO —
// sem anulado_em, um pagamento anulado contava como 1º pagamento no detalhe e não na lista.
const COLUNAS =
  "id, tenant_id, status, periodo, aluguel_mensal, prazo_total_dias, qtd_ocupantes, created_at, assinado_proprietario_em, assinado_inquilino_em, pets_regras_congeladas, property_id, lead_id, proposta_id, properties(title, address, city, owner_id, pets_regras), contrato_blocos(inicio, fim, status), pagamentos_bloco(tipo, confirmado_pelo_inquilino, anulado_em)";

function objetoOuVazio(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/**
 * Leitura falhou num caminho que ASSINA (congela regras ou calcula o hash): o padrão "falha = 0 / null" serve para
 * mostrar a tela, nunca para gravar no contrato. `estrito` lança isto; assinarContrato devolve "tente de novo".
 */
class LeituraDaAssinaturaFalhou extends Error {}
const MSG_ASSINATURA_SEM_LEITURA = "Não foi possível conferir o contrato agora. Tente de novo.";
/** Postgres: coluna inexistente (banco sem a 0144) — a limpeza segue como "sem pacote", como antes. */
const COLUNA_AUSENTE = "42703";

async function contarPetsDoInquilino(tenantId: string, estrito = false): Promise<number> {
  const admin = createAdminClient();
  if (!admin) {
    if (estrito) throw new LeituraDaAssinaturaFalhou("sem cliente");
    return 0;
  }
  const { count, error } = await admin.from("pets_inquilino").select("id", { count: "exact", head: true }).eq("user_id", tenantId);
  if (error && estrito) throw new LeituraDaAssinaturaFalhou(`pets: ${error.message}`);
  return count ?? 0;
}

/** Depois da 1ª assinatura vale o número congelado; antes, o da ficha do inquilino agora. */
async function completarPets(c: LinhaContrato, estrito = false): Promise<void> {
  if (!c.assinado_proprietario_em && !c.assinado_inquilino_em) {
    c.qtd_pets_vivos = await contarPetsDoInquilino(c.tenant_id, estrito);
    // ORDEM-2403, adendo: o que se lê antes da 1ª assinatura são os valores ACEITES — o que se lê é o que se assina.
    const extras = await extrasDoContrato(c, estrito);
    c.limpeza_viva = extras.limpezaEstadia;
    c.outros_custos_vivos = extras.outrosCustosMes;
  }
}

/**
 * ORDEM-2403, adendo (classe B; coordenador, 11/12/2026): os extras fixam-se na ACEITAÇÃO — os da versão aceite da
 * proposta, ou os da cópia do anúncio guardada no aceite da candidatura (0390). Sem nenhum dos dois (contrato anterior
 * à regra), os do anúncio agora, como antes. Estrito (o caminho que assina): a falha lança; na tela, falha = 0, como antes.
 */
async function extrasDoContrato(c: LinhaContrato, estrito: boolean): Promise<ExtrasDoAceite & { fonte: FonteDosExtras }> {
  const doAnuncio = async () => ({
    outrosCustosMes: await lerOutrosCustosVivos(c.property_id, estrito),
    limpezaEstadia: normalizarLimpezaEstadia(await lerLimpezaViva(c.property_id, estrito)),
  });
  const admin = createAdminClient();
  try {
    if (!admin) throw new LeituraDaAssinaturaFalhou("sem cliente");
    return await extrasParaCongelar(admin, { lead_id: c.lead_id ?? null, proposta_id: c.proposta_id ?? null }, doAnuncio);
  } catch (e) {
    if (estrito) throw e instanceof LeituraDaAssinaturaFalhou ? e : new LeituraDaAssinaturaFalhou("valores do aceite");
    return { fonte: "anuncio", outrosCustosMes: 0, limpezaEstadia: null };
  }
}

/** Condomínio + contas fixas do anúncio (R$ por mês); contas medidas não entram. Falha de leitura = 0. */
async function lerOutrosCustosVivos(propertyId: string | undefined, estrito = false): Promise<number> {
  const admin = createAdminClient();
  if (!admin || !propertyId) return 0;
  try {
    const { data, error } = await admin.from("properties").select("condo_fee, utilities_mode, utilities_estimate").eq("id", propertyId).maybeSingle();
    if (error) throw new LeituraDaAssinaturaFalhou(`custos: ${error.message}`);
    const p = data as { condo_fee?: number | null; utilities_mode?: string | null; utilities_estimate?: number | null } | null;
    if (!p) return 0;
    return outrosCustosDoContrato({
      algumaAssinatura: false,
      vivo: Number(p.condo_fee ?? 0) + (p.utilities_mode === "fixed" ? Number(p.utilities_estimate ?? 0) : 0),
      congeladas: null,
    });
  } catch (e) {
    if (estrito) throw e instanceof LeituraDaAssinaturaFalhou ? e : new LeituraDaAssinaturaFalhou("custos");
    return 0;
  }
}

/** Pacote de limpeza do anúncio (0144). Leitura à parte: sem a migração, o contrato abre igual, sem a linha. */
async function lerLimpezaViva(propertyId: string | undefined, estrito = false): Promise<unknown> {
  const admin = createAdminClient();
  if (!admin || !propertyId) return null;
  try {
    const { data, error } = await admin.from("properties").select("limpeza_estadia").eq("id", propertyId).maybeSingle();
    if (error && error.code !== COLUNA_AUSENTE) throw new LeituraDaAssinaturaFalhou(`limpeza: ${error.message}`);
    return (data as { limpeza_estadia?: unknown } | null)?.limpeza_estadia ?? null;
  } catch (e) {
    if (estrito) throw e instanceof LeituraDaAssinaturaFalhou ? e : new LeituraDaAssinaturaFalhou("limpeza");
    return null;
  }
}

/**
 * E1283 (lote 58): a entrada já passou sem as duas assinaturas? A âncora única (ORDEM-DUET 1600, ancoraDaEntrada): os
 * blocos que valem e a hora pelo leitor único das instruções (E1230). Vale para o pedido de código e para a assinatura.
 */
async function entradaJaPassou(admin: AdminAssinatura, c: LinhaContrato): Promise<boolean> {
  return assinaturaFechadaPelaEntrada(ancoraDaEntrada(c.contrato_blocos ?? [], await horaDeEntrada(admin, c.id)), Date.now());
}

function montar(c: LinhaContrato, userId: string, nomes?: { proprietario: string | null; inquilino: string | null }, janela?: JanelaDoContrato): ContratoParaAssinar | null {
  const ownerId = String(c.properties?.owner_id ?? "");
  const papel = papelNoContrato(userId, c.tenant_id, ownerId);
  if (!papel) return null;
  const imovel = c.properties?.title ?? "Imóvel";
  // E1240: a âncora da saída lê a hora de saída das instruções (a mesma da janela vigente, da estadia e da rotina).
  // ORDEM-DUET 1600: as datas pela mesma função da janela (fora os blocos "nao_aceito"), como a janela vigente e a rotina.
  const datasJanela = datasDaJanela(c.contrato_blocos ?? [], janela?.hora ?? null, janela?.horaSaida ?? null);
  // O resumo assinado e a linha do tempo continuam pelo período dos blocos (fora do âmbito da âncora).
  const { inicio, fim } = periodoDosBlocos(c.contrato_blocos ?? []);
  const prazoEntrada = prazoDaJanela("entrada", datasJanela, janela?.gravado.entrada)?.toISOString() ?? null;
  const prazoSaida = prazoDaJanela("saida", datasJanela, janela?.gravado.saida)?.toISOString() ?? null;
  const resumo = resumoContrato({
    contratoId: c.id,
    imovel,
    aluguelMensal: Number(c.aluguel_mensal),
    prazoDias: Number(c.prazo_total_dias),
    ocupantes: Number(c.qtd_ocupantes),
    // Prompt 35B (ii): o resumo mostra o dia de criação em Brasília; quem assinou o dia em UTC continua conferindo (variantesDoResumo).
    criadoEm: c.created_at,
    inicioEstadia: inicio,
    petsRegras: petsRegrasDoResumo({
      algumaAssinatura: !!(c.assinado_proprietario_em || c.assinado_inquilino_em),
      vivas: c.properties?.pets_regras,
      congeladas: c.pets_regras_congeladas,
    }),
    qtdPetsCandidatura:
      c.assinado_proprietario_em || c.assinado_inquilino_em ? qtdPetsCongelada(c.pets_regras_congeladas) : (c.qtd_pets_vivos ?? 0),
    limpezaEstadia: limpezaDoContrato({
      algumaAssinatura: !!(c.assinado_proprietario_em || c.assinado_inquilino_em),
      viva: c.limpeza_viva,
      congeladas: c.pets_regras_congeladas,
    }),
    outrosCustosMes: outrosCustosDoContrato({
      algumaAssinatura: !!(c.assinado_proprietario_em || c.assinado_inquilino_em),
      vivo: c.outros_custos_vivos,
      congeladas: c.pets_regras_congeladas,
    }),
    semTotalMes: !totalMesAplicavel({
      algumaAssinatura: !!(c.assinado_proprietario_em || c.assinado_inquilino_em),
      congeladas: c.pets_regras_congeladas,
    }),
  });
  const a = { proprietario: c.assinado_proprietario_em, inquilino: c.assinado_inquilino_em };
  return {
    id: c.id,
    imovel,
    status: c.status,
    papel,
    resumo,
    assinadoProprietarioEm: a.proprietario,
    assinadoInquilinoEm: a.inquilino,
    aviso: avisoAssinatura(papel, {
      proprietario: { nome: nomes?.proprietario ?? null, em: a.proprietario },
      inquilino: { nome: nomes?.inquilino ?? null, em: a.inquilino },
    }),
    euAssinei: !!(papel === "inquilino" ? a.inquilino : a.proprietario),
    // E1283 (lote 58): a tela troca o botão de assinar pela frase quando a entrada passou sem as duas assinaturas.
    assinaturaFechada: c.status === "ativo" && !(a.proprietario && a.inquilino) && assinaturaFechadaPelaEntrada(ancoraDaEntrada(c.contrato_blocos ?? [], janela?.hora ?? null), Date.now()),
    estado: estadoDoContratoUnico(c, papel),
    inicioEstadia: inicio,
    // E1238 (ORDENS-DUET 1207 e 1269): o prazo gravado (congelado no momento da entrada), ou o cálculo vivo pela hora
    // actual das instruções de entrada.
    prazoConferenciaEm: prazoEntrada,
    prazoConferenciaSaidaEm: prazoSaida,
    linhaDoTempo: montarLinhaDoTempo({
      inicio,
      fim,
      // E1230 (ORDENS-DUET 1207 e 1300): a hora do leitor único (a mesma da âncora); o morador só depois das duas assinaturas.
      checkinAfter: horaParaQuemVe({ hora: janela?.hora ?? null, papel, assinadoProprietarioEm: c.assinado_proprietario_em ?? null, assinadoInquilinoEm: c.assinado_inquilino_em ?? null }),
      // E1240, fatia 2: a hora de saída das instruções, pela mesma porta.
      horaSaida: horaParaQuemVe({ hora: janela?.horaSaida ?? null, papel, assinadoProprietarioEm: c.assinado_proprietario_em ?? null, assinadoInquilinoEm: c.assinado_inquilino_em ?? null }),
      prazoEntradaEm: prazoEntrada,
      prazoSaidaEm: prazoSaida,
    }),
  };
}

/** Detalhe do contrato para as duas partes. null = não existe ou a pessoa não é parte (o RLS esconde). */
export async function getContratoParaAssinar(contratoId: string): Promise<ContratoParaAssinar | null> {
  if (!UUID_RE.test(contratoId)) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("contratos").select(COLUNAS).eq("id", contratoId).maybeSingle();
  // Achado 78: falha de leitura não vira "contrato não encontrado" (404): lança, e a página mostra o erro com "Tentar de novo".
  if (error) throw new Error("Não foi possível ler o contrato agora.");
  if (!data) return null;
  // O RLS acima já provou que a pessoa é parte; o dono não lê a ficha do inquilino, então a contagem vem do servidor.
  const linha = data as unknown as LinhaContrato;
  await completarPets(linha);
  const adminJanela = createAdminClient();
  // E1238 (ORDEM-DUET 1269): a leitura congela o prazo das conferências abertas, se for a primeira depois da âncora.
  const janela = adminJanela ? await janelaVigente(adminJanela, contratoId, linha.contrato_blocos ?? []) : undefined;
  return montar(linha, user.id, await nomesDasPartes(String(linha.properties?.owner_id ?? ""), linha.tenant_id), janela);
}

export interface ContratoParaEquipe {
  visao: ContratoParaAssinar;
  /** Selo da fonte única, sem o "falta você" de quem é parte. */
  selo: string;
  ownerId: string;
  tenantId: string;
  nomes: { proprietario: string | null; inquilino: string | null };
  criadoEm: string;
}

/**
 * Admin › contrato (Prompt 35B, F5): o MESMO resumo que as partes leem e assinam, para a equipe conferir.
 * Só admin com verificação em duas etapas (ehAdmin, no servidor); a leitura pelo cliente de serviço vem DEPOIS.
 * Quem não é admin recebe null (a página responde 404).
 */
export async function getContratoParaEquipe(contratoId: string): Promise<ContratoParaEquipe | null> {
  if (!UUID_RE.test(String(contratoId))) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.from("contratos").select(COLUNAS).eq("id", contratoId).maybeSingle();
  // Achado 86: falha de leitura não vira "contrato não encontrado" (404) para a equipe — lança (admin/error.tsx).
  if (error) throw new Error("Não foi possível ler o contrato agora.");
  if (!data) return null;
  const linha = data as unknown as LinhaContrato;
  await completarPets(linha);
  const ownerId = String(linha.properties?.owner_id ?? "");
  const nomes = await nomesDasPartes(ownerId, linha.tenant_id);
  // O resumo não depende do papel: monta na visão do inquilino só para reaproveitar a mesma conta.
  const visao = montar(linha, linha.tenant_id, nomes, await janelaVigente(admin, contratoId, linha.contrato_blocos ?? []));
  if (!visao) return null;
  return { visao, selo: seloParaEquipe(linha), ownerId, tenantId: linha.tenant_id, nomes, criadoEm: linha.created_at };
}

/** Nome completo das duas partes (só o nome: nunca contato nem documento) — para "Ana Souza (proprietário) assinou em…". */
async function nomesDasPartes(ownerId: string, tenantId: string): Promise<{ proprietario: string | null; inquilino: string | null }> {
  const admin = createAdminClient();
  if (!admin) return { proprietario: null, inquilino: null };
  const { data } = await admin.from("profiles").select("id, full_name").in("id", [ownerId, tenantId].filter(Boolean));
  // E427: no contrato (depois do aceite), o nome completo das partes — o mesmo das outras telas.
  const nome = (id: string) => nomeCompleto(((data ?? []) as { id: string; full_name: string | null }[]).find((p) => p.id === id)?.full_name ?? null);
  return { proprietario: nome(ownerId), inquilino: nome(tenantId) };
}

/** Envia ao e-mail da conta um código de 6 dígitos, de uso único, que vale 15 minutos (conferido no servidor). */
export async function pedirCodigoAssinatura(contratoId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    return await pedirCodigoAssinaturaInterno(contratoId);
  } catch (e) {
    // E654: a ação nunca lança — uma exceção fazia o botão "girar e voltar" sem mensagem. A causa vai para o log.
    console.error("[assinatura] pedir código falhou:", e instanceof Error ? e.message : String(e));
    return { ok: false, error: "Não foi possível enviar o código agora. Tente de novo em instantes." };
  }
}

async function pedirCodigoAssinaturaInterno(contratoId: string): Promise<{ ok: boolean; error?: string }> {
  if (!UUID_RE.test(String(contratoId))) return { ok: false, error: "Contrato inválido." };
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: "Serviço indisponível." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "Entre para assinar." };
  const { data } = await admin.from("contratos").select(COLUNAS).eq("id", contratoId).maybeSingle();
  const c = data as unknown as LinhaContrato | null;
  if (c) await completarPets(c);
  const visao = c ? montar(c, user.id) : null;
  if (!c || !visao) return { ok: false, error: "Contrato não encontrado." };
  if (c.status !== "ativo") return { ok: false, error: "Este contrato não está mais aguardando assinatura." };
  if (visao.euAssinei) return { ok: false, error: "Você já assinou este contrato." };
  if (await entradaJaPassou(admin, c)) return { ok: false, error: MSG_ENTRADA_PASSOU_SEM_ASSINAR };
  const faltam = motivoFaltamInstrucoes({ papel: visao.papel, preenchidas: await instrucoesPreenchidas(admin, c.id) });
  if (faltam) return { ok: false, error: faltam };

  const agora = Date.now();
  const { data: atual, error: erroAtual } = await admin
    .from("contrato_assinatura_codigos")
    .select("enviado_em")
    .eq("contrato_id", c.id)
    .eq("user_id", user.id)
    .maybeSingle();
  // Leitura falha não vira "nunca enviou": o limite de 1 minuto entre códigos vale sempre.
  if (erroAtual) return { ok: false, error: "Não foi possível gerar o código. Tente de novo." };
  if (!podeReenviar(atual as { enviado_em: string } | null, agora)) {
    return { ok: false, error: "Espere 1 minuto para pedir outro código." };
  }
  const codigo = gerarCodigoAssinatura();
  const { error: errGrava } = await admin.from("contrato_assinatura_codigos").upsert(
    {
      contrato_id: c.id,
      user_id: user.id,
      codigo_hash: hashCodigoAssinatura(user.id, c.id, codigo),
      expira_em: new Date(agora + VALIDADE_CODIGO_ASSINATURA_MS).toISOString(),
      falhas: 0,
      usado_em: null,
      enviado_em: new Date(agora).toISOString(),
    },
    { onConflict: "contrato_id,user_id" },
  );
  if (errGrava) return { ok: false, error: "Não foi possível gerar o código. Tente de novo." };
  const m = emailCodigoAssinatura(SITE_URL, { imovel: visao.imovel, codigo });
  const r = await sendEmail({
    to: user.email,
    subject: m.assunto,
    text: m.text,
    // Conta de teste (is_teste): o sendEmail guarda o código na caixa da própria conta (o QA lê lá). Conta real: nada.
    evento: "contract_signature_code",
    usuarioId: user.id,
    imagem: m.imagem,
    html: m.html,
  });
  if (r.error) return { ok: false, error: "Não foi possível enviar o e-mail agora. Tente de novo." };
  return { ok: true };
}

type AdminAssinatura = NonNullable<ReturnType<typeof createAdminClient>>;

async function lerContrato(admin: AdminAssinatura, contratoId: string): Promise<LinhaContrato | null> {
  const { data, error } = await admin.from("contratos").select(COLUNAS).eq("id", contratoId).maybeSingle();
  if (error) throw new LeituraDaAssinaturaFalhou(`contrato: ${error.message}`);
  return data as unknown as LinhaContrato | null;
}

/**
 * Lê o contrato para ASSINAR: congela as regras na 1ª assinatura e completa os valores vivos — tudo estrito (lança
 * LeituraDaAssinaturaFalhou), porque o que sai daqui vai para o hash e para o contrato.
 */
async function prepararParaAssinar(admin: AdminAssinatura, contratoId: string): Promise<LinhaContrato | null> {
  let c = await lerContrato(admin, contratoId);
  // Primeira assinatura: congela as regras de pets do anúncio no contrato (uma vez só), para a outra parte
  // assinar o mesmo resumo/hash mesmo que o dono mude o anúncio depois.
  if (c && !c.assinado_proprietario_em && !c.assinado_inquilino_em && c.pets_regras_congeladas == null) {
    // ORDEM-2403, adendo: congela os extras ACEITES (proposta aceite ou cópia do aceite), não os do anúncio do dia.
    const extras = await extrasDoContrato(c, true);
    const { error: erroCongela } = await admin
      .from("contratos")
      .update({
        pets_regras_congeladas: {
          ...(objetoOuVazio(c.properties?.pets_regras)),
          qtdPetsCandidatura: await contarPetsDoInquilino(c.tenant_id, true),
          limpezaEstadia: extras.limpezaEstadia,
          outrosCustosMes: extras.outrosCustosMes,
          valoresDe: extras.fonte,
        },
      })
      .eq("id", c.id)
      .is("pets_regras_congeladas", null);
    if (erroCongela) throw new LeituraDaAssinaturaFalhou(`congelar: ${erroCongela.message}`);
    await congelarInstrucaoSaida(admin as unknown as SupabaseClient, c.id, c.property_id as string);
    c = await lerContrato(admin, contratoId);
  }
  // Pacote de limpeza (0144): congelado junto, também em contrato ainda não assinado que já tinha as regras de pets congeladas
  // antes desta regra; a chave limpezaEstadia presente (mesmo null) marca "já congelado".
  if (c && !c.assinado_proprietario_em && !c.assinado_inquilino_em && c.pets_regras_congeladas != null && !("limpezaEstadia" in objetoOuVazio(c.pets_regras_congeladas))) {
    const extras = await extrasDoContrato(c, true);
    const { error: erroPacote } = await admin
      .from("contratos")
      .update({ pets_regras_congeladas: { ...objetoOuVazio(c.pets_regras_congeladas), limpezaEstadia: extras.limpezaEstadia, outrosCustosMes: extras.outrosCustosMes, valoresDe: extras.fonte } })
      .eq("id", c.id)
      .is("assinado_proprietario_em", null)
      .is("assinado_inquilino_em", null);
    if (erroPacote) throw new LeituraDaAssinaturaFalhou(`congelar limpeza: ${erroPacote.message}`);
    c = await lerContrato(admin, contratoId);
  }
  if (c) await congelarFichaDentro(admin, c);
  if (c) await completarPets(c, true);
  return c;
}

/**
 * E660: na 1ª assinatura a ficha "o que tem dentro" do anúncio congela no contrato (uma vez só), como as regras de pets: a
 * outra parte assina a mesma ficha mesmo que o dono edite o anúncio depois, e é ela que se confere na entrada. Leitura à
 * parte (sem a 0316 a coluna não existe: segue sem a ficha). Anúncio anterior à ficha não congela nada.
 */
async function congelarFichaDentro(admin: AdminAssinatura, c: LinhaContrato): Promise<void> {
  if (c.assinado_proprietario_em || c.assinado_inquilino_em || !c.property_id) return;
  const { data: atual, error: erroLe } = await admin.from("contratos").select("ficha_dentro_congelada").eq("id", c.id).maybeSingle();
  if (erroLe) {
    console.error("[ficha-dentro] ler congelada falhou:", erroLe.message);
    return;
  }
  if ((atual as { ficha_dentro_congelada?: unknown } | null)?.ficha_dentro_congelada != null) return;
  const { data: imovel, error: erroImovel } = await admin.from("properties").select("ficha_dentro").eq("id", c.property_id).maybeSingle();
  if (erroImovel) {
    console.error("[ficha-dentro] ler ficha do anúncio falhou:", erroImovel.message);
    return;
  }
  const ficha = normalizarFicha((imovel as { ficha_dentro?: unknown } | null)?.ficha_dentro);
  if (!ficha) return;
  const { error } = await admin
    .from("contratos")
    .update({ ficha_dentro_congelada: congelarFicha(ficha, new Date()) })
    .eq("id", c.id)
    .is("ficha_dentro_congelada", null);
  if (error) throw new LeituraDaAssinaturaFalhou(`congelar ficha: ${error.message}`);
}

export async function assinarContrato(input: {
  contratoId: string;
  aceite: boolean;
  /** 6 dígitos recebidos por e-mail (pedirCodigoAssinatura). */
  codigo?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  /** Cartão de assinaturas já com a assinatura nova: a tela mostra na hora, sem esperar o recarregamento. */ aviso?: string;
  /** Prompt 61-A: esta foi a segunda assinatura — a tela leva a "Estadia confirmada". */
  ambos?: boolean;
}> {
  if (!UUID_RE.test(String(input.contratoId))) return { ok: false, error: "Contrato inválido." };
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: "Serviço indisponível." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para assinar." };

  let c: LinhaContrato | null;
  try {
    c = await prepararParaAssinar(admin, input.contratoId);
  } catch (e) {
    if (!(e instanceof LeituraDaAssinaturaFalhou)) throw e;
    console.error("[assinatura] leitura:", e.message);
    return { ok: false, error: MSG_ASSINATURA_SEM_LEITURA };
  }
  const visao = c ? montar(c, user.id) : null;
  if (!c || !visao) return { ok: false, error: "Contrato não encontrado." };

  const jaAssinou = visao.papel === "inquilino" ? c.assinado_inquilino_em : c.assinado_proprietario_em;
  // E675: quem já assinou e envia de novo (toque duplo, reenvio depois de a resposta demorar) recebe SUCESSO: a assinatura
  // existe. Antes recebia "Você já assinou" como erro, e a tela parecia ter falhado. Nada é gravado nem gasto de novo.
  if (jaAssinou && visao.papel && c.status === "ativo") {
    const nomesJa = await nomesDasPartes(String(c.properties?.owner_id ?? ""), c.tenant_id);
    const outraJa = !!(visao.papel === "inquilino" ? c.assinado_proprietario_em : c.assinado_inquilino_em);
    return {
      ok: true,
      aviso: avisoAssinatura(visao.papel, {
        proprietario: { nome: nomesJa.proprietario, em: c.assinado_proprietario_em },
        inquilino: { nome: nomesJa.inquilino, em: c.assinado_inquilino_em },
      }),
      ambos: outraJa,
    };
  }
  const motivo = motivoNaoPodeAssinar({
    status: c.status,
    papel: visao.papel,
    assinadoEm: jaAssinou,
    aceite: input.aceite === true,
  });
  if (motivo) return { ok: false, error: motivo };
  if (await entradaJaPassou(admin, c)) return { ok: false, error: MSG_ENTRADA_PASSOU_SEM_ASSINAR };
  // Check-in garantido: o proprietário só assina com as instruções de entrada preenchidas (conferido aqui, no servidor).
  const faltam = motivoFaltamInstrucoes({ papel: visao.papel, preenchidas: await instrucoesPreenchidas(admin, c.id) });
  if (faltam) return { ok: false, error: faltam };

  // Confirmação de identidade NO SERVIDOR: código de e-mail de uso único, com validade e limite de falhas.
  const { data: linhaCodigo, error: erroCodigo } = await admin
    .from("contrato_assinatura_codigos")
    .select("codigo_hash, expira_em, falhas, usado_em, enviado_em")
    .eq("contrato_id", c.id)
    .eq("user_id", user.id)
    .maybeSingle();
  // E675: leitura falha não vira "Peça o código por e-mail" (o código existe; só não deu para ler agora).
  if (erroCodigo) return { ok: false, error: "Não foi possível conferir o código agora. Tente de novo." };
  const lc = (linhaCodigo as LinhaCodigo | null) ?? null;
  const conf = conferirCodigo(lc, input.codigo, user.id, c.id, Date.now());
  if (!conf.ok) {
    if (conf.contarFalha && lc) {
      // Incremento atômico (comparação e troca): dois palpites ao mesmo tempo contam os dois.
      const chave = { contrato_id: c.id, user_id: user.id };
      await incrementarFalhas(
        async () => {
          const { data: atual } = await admin
            .from("contrato_assinatura_codigos")
            .select("falhas")
            .match(chave)
            .is("usado_em", null)
            .maybeSingle();
          return atual ? Number((atual as { falhas: number }).falhas) : null;
        },
        async (de) => {
          const { data: trocou } = await admin
            .from("contrato_assinatura_codigos")
            .update({ falhas: de + 1 })
            .match(chave)
            .eq("falhas", de)
            .is("usado_em", null)
            .select("contrato_id");
          return (trocou?.length ?? 0) > 0;
        },
      );
    }
    return { ok: false, error: conf.erro };
  }
  // O hash da outra parte entra no hash desta assinatura (a cadeia): lido ANTES de consumir o código, e leitura falha
  // nunca vira "a outra parte ainda não assinou".
  const { data: assOutra, error: erroOutra } = await admin
    .from("contrato_assinaturas")
    .select("hash_documento")
    .eq("contrato_id", c.id)
    .neq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (erroOutra) return { ok: false, error: MSG_ASSINATURA_SEM_LEITURA };
  const hashDaOutraParte = (assOutra as { hash_documento?: string | null } | null)?.hash_documento ?? null;
  // Consome o código antes de gravar: só uma assinatura por código, mesmo com dois cliques ao mesmo tempo.
  const { data: consumido } = await admin
    .from("contrato_assinatura_codigos")
    .update({ usado_em: new Date().toISOString() })
    .eq("contrato_id", c.id)
    .eq("user_id", user.id)
    .eq("codigo_hash", lc!.codigo_hash)
    .is("usado_em", null)
    .select("contrato_id");
  if (!consumido?.length) return { ok: false, error: MSG_CODIGO_BLOQUEADO };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim().slice(0, 64) || null;
  const agora = new Date().toISOString();

  const { error: errReg } = await admin.from("contrato_assinaturas").insert({
    contrato_id: c.id,
    user_id: user.id,
    papel: visao.papel,
    assinado_em: agora,
    ip,
    hash_documento: hashResumo(linhasParaHash(visao.resumo, hashDaOutraParte, c.created_at)),
  });
  if (errReg) return { ok: false, error: "Não foi possível registrar a assinatura. Tente de novo." };

  const coluna = visao.papel === "inquilino" ? "assinado_inquilino_em" : "assinado_proprietario_em";
  const { error: errCol } = await admin.from("contratos").update({ [coluna]: agora }).eq("id", c.id).is(coluna, null);
  if (errCol) return { ok: false, error: "Não foi possível registrar a assinatura. Tente de novo." };
  // A tela do contrato (dos dois lados) e as listas voltam já com o aviso novo, na mesma resposta da ação.
  revalidatePath("/dashboard/estadia/[contratoId]/contrato", "page");
  revalidatePath("/dashboard/contratos/[id]", "page");
  revalidatePath("/dashboard/contratos");
  revalidatePath("/dashboard/locacoes");

  // E444: quem assinou resolve o aviso crítico "assinar o contrato" no sino.
  after(() => resolverAvisos({ usuarioId: user.id, eventos: ["contract_status"], refId: c.id }));
  // E676: com as duas assinaturas, nenhuma das duas partes mantém o crítico "assinar o contrato" (a outra parte também sai).
  if (visao.papel && (visao.papel === "inquilino" ? c.assinado_proprietario_em : c.assinado_inquilino_em)) {
    const outro = visao.papel === "inquilino" ? String(c.properties?.owner_id ?? "") : c.tenant_id;
    if (outro) after(() => resolverAvisos({ usuarioId: outro, eventos: ["contract_status"], refId: c.id }));
  }
  // Avisa a outra parte (notificação + e-mail), depois da resposta.
  const outraJaAssinou = !!(visao.papel === "inquilino" ? c.assinado_proprietario_em : c.assinado_inquilino_em);
  const outroId = visao.papel === "inquilino" ? String(c.properties?.owner_id ?? "") : c.tenant_id;
  after(async () => {
    try {
      // Jornada de assinatura (19/10): com as duas assinaturas, o e-mail traz as mesmas linhas da página do contrato.
      const nomes = outraJaAssinou ? await nomesDasPartes(String(c.properties?.owner_id ?? ""), c.tenant_id) : null;
      const linhas = nomes
        ? linhasAssinatura(visao.papel, {
            proprietario: { nome: nomes.proprietario, em: visao.papel === "proprietario" ? agora : c.assinado_proprietario_em },
            inquilino: { nome: nomes.inquilino, em: visao.papel === "inquilino" ? agora : c.assinado_inquilino_em },
          })
        : null;
      const detalhes = linhas ? `<p>${linhas.map(escaparHtml).join("<br>")}</p>` : undefined;
      // E202: imóvel (título + bairro/cidade), período e valores no corpo, e o próximo passo de quem recebe.
      const props = (c.properties ?? {}) as { title?: string | null; address?: string | null; city?: string | null };
      const imovelEmail = { id: (c as { property_id?: string | null }).property_id ?? null, titulo: props.title ?? null, bairro: props.address ?? null, cidade: props.city ?? null };
      const { inicio, fim } = periodoDosBlocos(c.contrato_blocos ?? []);
      const mesesContrato = Math.max(1, Math.round(Number(c.prazo_total_dias ?? 0) / DIAS_POR_MES));
      // E1066: o total pela fonte única (a proposta acordada de que o contrato nasceu) e a caução dos blocos do contrato.
      // Leitura à parte e tolerante: falhou → o quadro de antes (só o aluguel, sem a linha da caução).
      const { data: doContrato } = await admin.from("contratos").select("lead_id, proposta_id, contrato_blocos(caucao)").eq("id", c.id).maybeSingle();
      const caucaoDoContrato = (((doContrato as { contrato_blocos?: { caucao?: number | null }[] | null } | null)?.contrato_blocos ?? []) as { caucao?: number | null }[]).reduce((s, b) => s + Number(b.caucao ?? 0), 0);
      const leadDoContrato = (doContrato as { lead_id?: string | null } | null)?.lead_id;
      // E1199: a proposta DESTE contrato (contratos.proposta_id), não a aceite mais recente da candidatura — o contrato de
      // uma estadia anterior (E1141) mostra o total dela. Contrato sem proposta (direto/legado): nenhuma (o quadro de antes).
      const propostaDoContrato = (doContrato as { proposta_id?: string | null } | null)?.proposta_id ?? null;
      const lida = leadDoContrato && propostaDoContrato ? await propostaDoFechamentoDoLead(admin, leadDoContrato, propostaDoContrato).catch(() => null) : null;
      const acordadaDoContrato = lida === PROPOSTA_FORA_DO_FECHAMENTO ? null : lida;
      const quadro = linhasContrato({
        imovel: imovelEmail,
        inicio: inicio ?? "",
        fim: fim ?? "",
        meses: mesesContrato,
        valorMensal: Number(c.aluguel_mensal ?? 0),
        dias: Number(c.prazo_total_dias ?? 0) || null,
        contaTotal: contaDoContrato(acordadaDoContrato),
        contas: contasDoContrato(acordadaDoContrato),
        caucao: caucaoDoContrato,
      });
      const papelDe = (id: string): "owner" | "tenant" => (id === c.tenant_id ? "tenant" : "owner");
      const quemAssinou: "owner" | "tenant" = visao.papel === "inquilino" ? "tenant" : "owner";
      const corpo = (para: string) => ({
        body: (nome?: string) => aberturaAssinatura({ nome, imovel: imovelEmail, asDuas: outraJaAssinou, quemAssinou }),
        detailsHtml:
          blocoDados(quadro.map((l) => ({ rotulo: escaparHtml(l.rotulo), valor: escaparHtml(l.valor) }))) +
          (detalhes ?? "") +
          `<p>${escaparHtml(proximoPassoAssinatura(outraJaAssinou, papelDe(para)))}</p>`,
        detailsText: [...quadro.map((l) => `${l.rotulo}: ${l.valor}`), ...(linhas ?? []), proximoPassoAssinatura(outraJaAssinou, papelDe(para))].join("\n"),
      });
      const { data: pessoa } = await admin.auth.admin.getUserById(outroId);
      await notify({
        event: "contract_status",
        email: pessoa?.user?.email ?? undefined,
        userId: outroId,
        // Quem recebe é a outra parte: o dono abre em Contratos, o inquilino em Minhas locações.
        // Prompt 61-A: com as duas assinaturas, o aviso de quem assinou antes abre a tela "Estadia confirmada".
        pushUrl: outraJaAssinou ? HREF_CONFIRMADA(c.id) : visao.papel === "inquilino" ? `/dashboard/contratos/${c.id}` : HREF_CONTRATO_DA_ESTADIA(c.id),
        subject: assuntoAvisoOutraParte(outraJaAssinou),
        imovelId: c.property_id,
        // E444: "falta você assinar" é crítico (resolvido quando a pessoa assinar); com as duas assinaturas, só informa.
        refId: c.id,
        ...(outraJaAssinou ? { prioridadeAviso: "normal" as const } : {}),
        ...corpo(outroId),
      });
      // Prompt 24: com as duas assinaturas, quem assinou por último também recebe o "contrato assinado" (os dois lados).
      if (outraJaAssinou) {
        await notify({
          event: "contract_status",
          email: user.email ?? undefined,
          userId: user.id,
          pushUrl: HREF_CONFIRMADA(c.id),
          imovelId: c.property_id,
          refId: c.id,
          prioridadeAviso: "normal",
          subject: assuntoAvisoOutraParte(true),
          body: (nome?: string) => aberturaAssinatura({ nome, imovel: imovelEmail, asDuas: true, quemAssinou }),
          detailsHtml: corpo(user.id).detailsHtml,
          detailsText: corpo(user.id).detailsText,
        });
        // Cartões compartilháveis (T2): com o contrato assinado, o dono recebe (push) o cartão do anúncio publicado.
        const ownerId = String(c.properties?.owner_id ?? "");
        const imovelId = String(c.property_id ?? "");
        const { data: imovel } = imovelId ? await admin.from("properties").select("status, title, address, city").eq("id", imovelId).maybeSingle() : { data: null };
        if (ownerId && imovel?.status === "active" && (await garantirCartao(admin, { tipo: "ownercard", usuarioId: ownerId, propertyId: imovelId }))) {
          // E267 (resíduo): o aviso diz QUAL anúncio (o dono pode ter vários).
          // L-86 (t941): sem o e-mail o aviso não saía (a matriz deixa este evento sem push). O dono é quem assinou
          // por último (user) ou a outra parte (pessoa), já lida acima.
          const emailDono = ownerId === user.id ? user.email : pessoa?.user?.email;
          await notify({
            event: "anuncio_compartilhar",
            email: emailDono ?? undefined,
            userId: ownerId,
            pushUrl: `/dashboard/imoveis/${imovelId}/cartao`,
            imovelId,
            ...paraNotify(corpoAnuncioCompartilhar({ imovel: { id: imovelId, titulo: imovel.title as string | null, bairro: imovel.address as string | null, cidade: imovel.city as string | null } })),
          });
        }
      }
    } catch {
      /* aviso é best-effort: a assinatura já está gravada */
    }
  });
  const nomesAviso = await nomesDasPartes(String(c.properties?.owner_id ?? ""), c.tenant_id);
  const aviso = avisoAssinatura(visao.papel, {
    proprietario: { nome: nomesAviso.proprietario, em: visao.papel === "proprietario" ? agora : c.assinado_proprietario_em },
    inquilino: { nome: nomesAviso.inquilino, em: visao.papel === "inquilino" ? agora : c.assinado_inquilino_em },
  });
  return { ok: true, aviso, ambos: outraJaAssinou };
}
