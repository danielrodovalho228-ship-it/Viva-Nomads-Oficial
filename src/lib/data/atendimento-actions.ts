"use server";

import { MSG_CONTRATOS_SEM_LEITURA } from "@/lib/atendimento/contratos-aviso";
import { linhaQuemRespondeuHtml } from "@/lib/atendimento/quem-respondeu";
import crypto from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { recusaObservador } from "@/lib/qa/observador";
import { fraseDoErroUrgente, validarMotivoUrgente } from "@/lib/central/urgente-central";
import { situacaoLimite, HORA } from "@/lib/limites";
import { guardContactInfo } from "@/lib/messages/contact-guard";
import { textoEmail } from "@/lib/notifications/texto-seguro";
import { verificarCaptchaServidor } from "@/lib/seguranca/captcha-servidor";
import { validarVisitanteComDns } from "@/lib/atendimento/identificacao-chamado-dns";
import {
  calcularPrazos,
  mensagemPrazo,
  PRAZO_MANUTENCAO_H,
  type Prioridade,
  type UrgenciaManutencao,
  PROMESSA_HUMANA_H,
} from "@/config/atendimento";
import { avisoEmergencia, categoria, ORIENTACAO_CAMERA, classificar, ehNumeroPublico, numeroEmergencia } from "@/lib/atendimento/classificar";
import { avisarEquipe, avisarProprietarioManutencao, avisarUsuario, criarOrdemManutencao, pausarAnuncioPorCamera, pessoaValida, registrarMensagemDaPessoa, type ChamadoResumo, type OrdemCriada } from "@/lib/atendimento/servidor";
import { chamadoDoDono, type ClienteChamados } from "@/lib/atendimento/dono";
import { FILAS, ehFila, filaDaCategoria, triagem } from "@/lib/atendimento/filas";
import { prioridadeAcima } from "@/lib/atendimento/autonomo";
import { responderNaEquipe, escalarParaPessoa, gerarResumo, rodarViva, vivaAtiva, chamarClaude, sugerirRascunho, devolverChamadoParaViva } from "@/lib/atendimento/viva-servidor";
import { notaSugestao } from "@/lib/atendimento/acolhimento";
import { primeiroNome } from "@/lib/atendimento/viva-regras";
import { notaResumo, resumoDaNota, sugestaoPorRegra, type ResumoChamado } from "@/lib/atendimento/resumo";
import { integracoesSimuladas } from "@/lib/integracoes";
import { podeMarcarResolvido, quemAtende, respostaDaSugestao } from "@/lib/atendimento/acolhimento";
import { COLUNAS_VIGENCIA, contratoPermiteManutencao } from "@/lib/manutencao-solicitacoes";
import { contarPorStatus, ehContaNova, mascararEmail, papelLegivel, rotuloFerramenta, type PessoaResumo } from "@/lib/atendimento/copiloto";
import { prontidaoDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import { atenderViva } from "@/lib/atendimento/viva-motor";
import { CENARIOS, entradaDoCenario, falhasDoCenario, ferramentasDeTeste } from "@/lib/atendimento/viva-cenarios";
import { cotacaoDolar, custoUsd, modeloViva, PRECOS_USD } from "@/lib/atendimento/viva-custo";
import { reabrirFotoPorDenuncia } from "@/lib/data/fotos-perfil-servidor";
import { AVISO_ANUNCIO_PAUSADO } from "@/lib/atendimento/camera-anuncio";
import { AVISO_VIVA, ehGolpe, ORIENTACAO_GOLPE } from "@/lib/atendimento/viva-regras";

/**
 * Atendimento (PR 1, sem IA). TODA escrita é do servidor (service role) depois
 * da checagem — o banco não deixa ninguém gravar chamado pela API (0073). A
 * leitura do próprio chamado usa o cliente da pessoa (RLS).
 */

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTEXTOS = ["pedido", "contrato", "anuncio", "parceiro", "perfil"] as const;
type Contexto = (typeof CONTEXTOS)[number];

async function ipHashAtual(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || "desconhecido";
  return crypto.createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "viva-nomads").update(`ip:${ip}`).digest("hex").slice(0, 32);
}

function limpar(texto: string, max: number): string {
  return guardContactInfo((texto ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max)).text;
}

/** O contexto informado é mesmo da pessoa? (senão, é descartado). */
async function contextoValido(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  userId: string,
  tipo: Contexto,
  id: string
): Promise<boolean> {
  if (!UUID_RE.test(id)) return false;
  if (tipo === "pedido") {
    const { data } = await admin.from("pedidos_moradia").select("id").eq("id", id).eq("inquilino_id", userId).maybeSingle();
    return !!data;
  }
  if (tipo === "contrato") {
    const { data } = await admin.from("contratos").select("id, tenant_id, properties(owner_id)").eq("id", id).maybeSingle();
    const dono = (data?.properties as { owner_id?: string } | null)?.owner_id;
    return !!data && (data.tenant_id === userId || dono === userId);
  }
  // FISCAL-PARCEIRO-B: parceiro publicado (qualquer conta denuncia pela página pública).
  if (tipo === "parceiro") {
    const { data } = await admin.from("parceiros").select("id").eq("id", id).eq("status", "publicado").maybeSingle();
    return !!data;
  }
  // FOTO-PERFIL-B: a foto de outra pessoa que existe (ninguém denuncia a própria).
  if (tipo === "perfil") {
    if (id === userId) return false;
    const { data } = await admin.from("profiles").select("id").eq("id", id).not("avatar_url", "is", null).maybeSingle();
    return !!data;
  }
  // Anúncio: público (qualquer um pode reportar um anúncio que existe).
  const { data } = await admin.from("properties").select("id").eq("id", id).maybeSingle();
  return !!data;
}

export interface AbrirChamadoInput {
  categoria: string;
  mensagem: string;
  assunto?: string;
  canal?: "site" | "app";
  contextoTipo?: Contexto | null;
  contextoId?: string | null;
  /** Manutenção: contrato e detalhes. */
  contratoId?: string | null;
  urgencia?: UrgenciaManutencao;
  categoriaManutencao?: string;
  /** Visitante (sem login). */
  /** A pessoa pediu uma PESSOA (ex.: veio do chat da Viva): não volta para a IA. */
  pedePessoa?: boolean;
  visitanteNome?: string;
  visitanteEmail?: string;
  /** Telefone opcional do visitante (só para a equipe; nunca em log nem URL). */
  visitanteTelefone?: string;
  /** Token do Turnstile (só visitante, e só quando o captcha está ligado). */
  captchaToken?: string;
}

export async function abrirChamado(
  input: AbrirChamadoInput
): Promise<Res<{ numero: string; aviso: string; emergencia: boolean }>> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: "Atendimento indisponível no momento. Tente de novo em instantes." };
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const mensagem = (input.mensagem ?? "").trim();
  if (mensagem.length < 5) return { ok: false, error: "Conte em poucas palavras o que aconteceu (mínimo de 5 letras)." };
  if (mensagem.length > 4000) return { ok: false, error: "Mensagem longa demais (máx. 4.000 caracteres)." };

  let visitanteEmail: string | null = null;
  let visitanteNome: string | null = null;
  let visitanteTelefone: string | null = null;
  if (!user) {
    const v = await validarVisitanteComDns({ nome: input.visitanteNome, email: input.visitanteEmail, telefone: input.visitanteTelefone });
    if (!v.ok) return { ok: false, error: v.error };
    const cap = await verificarCaptchaServidor(input.captchaToken, {
      chavePublica: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
      segredo: process.env.TURNSTILE_SECRET_KEY,
    });
    if (!cap.ok) return { ok: false, error: cap.error };
    visitanteEmail = v.email;
    visitanteNome = v.nome;
    visitanteTelefone = v.telefone ?? null;
  }

  // Limite: 8 chamados por hora por pessoa (ou por IP, para visitante).
  const chaveLimite = user ? `chamado:u:${user.id}` : `chamado:ip:${await ipHashAtual()}`;
  if ((await situacaoLimite(chaveLimite, 8, HORA)) === "estourou") {
    return { ok: false, error: "Muitos chamados em pouco tempo. Se for urgente, responda no chamado que já está aberto." };
  }

  // Triagem: o texto refina a categoria escolhida (e com ela a fila); golpe vira P1.
  const escolhida = (categoria(input.categoria) ?? categoria("duvida")!).key;
  const cat = categoria(triagem(escolhida, mensagem)) ?? categoria("duvida")!;
  const { tipo, prioridade: prioridadeBase, emergencia } = classificar(cat.key, mensagem);
  let prioridade: Prioridade = prioridadeBase;
  const agora = new Date();

  // Contexto (pedido/contrato/anúncio) só se for da pessoa.
  let contextoTipo: Contexto | "manutencao" | null = null;
  let contextoId: string | null = null;
  if (user && input.contextoTipo && CONTEXTOS.includes(input.contextoTipo) && input.contextoId) {
    if (await contextoValido(admin, user.id, input.contextoTipo, input.contextoId)) {
      contextoTipo = input.contextoTipo;
      contextoId = input.contextoId;
    }
  }

  // Manutenção: cria a ordem para o proprietário (inquilino com contrato ativo).
  let serviceOrderId: string | null = null;
  let manut: OrdemCriada | null = null;
  // "Não consegui entrar" (check-in garantido, ordem 404cd213 item 2): com contrato informado, também abre a
  // ordem URGENTE (prazo de 4 h do proprietário). Sem contrato válido, o chamado segue sem ordem.
  const contratoAcesso = input.contratoId ?? (contextoTipo === "contrato" ? contextoId : null);
  const abreOrdem = tipo === "manutencao" || (cat.key === "acesso_imovel" && !!user && !!contratoAcesso);
  if (abreOrdem) {
    if (!user) return { ok: false, error: "Entre na sua conta para pedir manutenção." };
    const contratoId = input.contratoId ?? (contextoTipo === "contrato" ? contextoId : null);
    if (!contratoId) return { ok: false, error: "Escolha o contrato do imóvel." };
    const r = await criarOrdemManutencao({
      tenantId: user.id,
      contratoId,
      mensagem,
      urgencia: cat.key === "acesso_imovel" ? "urgente" : input.urgencia,
      categoria: input.categoriaManutencao,
    });
    if (!r.ok && cat.key !== "acesso_imovel") return { ok: false, error: r.error };
    if (r.ok) manut = r.ordem;
  }
  if (manut) {
    serviceOrderId = manut.serviceOrderId;
    contextoTipo = "manutencao";
    contextoId = serviceOrderId;
    if (prioridade !== "p1") prioridade = manut.urgencia === "urgente" ? "p2" : "p3";
  }

  // "Falar com uma pessoa": prioridade sobe um nível (decisão do Daniel, 07/10).
  if (input.pedePessoa && !emergencia) prioridade = prioridadeAcima(prioridade);
  const prazos = calcularPrazos(prioridade, agora);
  // Quem atende primeiro: categorias simples → a Viva inteira; sensíveis (Caução,
  // contrato, cobrança…), P1 e "falar com uma pessoa" → equipe, com acolhimento
  // na hora e resposta sugerida para aprovar. Emergência: só a orientação fixa.
  const atende = quemAtende({ vivaAtiva: vivaAtiva(), emergencia: !!emergencia, prioridade, pedePessoa: !!input.pedePessoa, categoria: cat.key });
  const comViva = atende === "viva";
  const assunto = limpar(input.assunto?.trim() || mensagem.split("\n")[0], 140) || cat.rotulo;
  const { data: chamado, error } = await admin
    .from("chamados")
    .insert({
      usuario_id: user?.id ?? null,
      visitante_email: visitanteEmail,
      visitante_nome: visitanteNome,
      visitante_telefone: visitanteTelefone,
      tipo,
      categoria: cat.key,
      prioridade,
      canal: input.canal === "app" ? "app" : "site",
      assunto,
      contexto_tipo: contextoTipo,
      contexto_id: contextoId,
      service_order_id: serviceOrderId,
      responsavel_tipo: comViva ? "ia" : "humano",
      prazo_primeira_resposta: prazos.primeiraResposta.toISOString(),
      prazo_resolucao: prazos.resolucao.toISOString(),
    })
    .select("id, numero_publico, assunto, prioridade, usuario_id, visitante_email, visitante_nome")
    .single();
  if (error || !chamado) {
    console.error("[atendimento] abrir:", error?.message);
    return { ok: false, error: "Não foi possível abrir o chamado agora. Tente de novo em instantes." };
  }
  const c = chamado as ChamadoResumo;

  // Câmera escondida: o anúncio sai da busca até a equipe decidir (só o inquilino do contrato).
  const contratoCamera = input.contratoId ?? (contextoTipo === "contrato" ? contextoId : null);
  const anuncioPausado = cat.key === "camera" ? await pausarAnuncioPorCamera(c.id, user?.id ?? null, contratoCamera) : false;
  // FOTO-PERFIL-B: denúncia da foto de alguém → a foto atual volta para 'em_revisao', no topo da fila.
  if (cat.key === "foto_perfil" && contextoTipo === "perfil" && contextoId) {
    const reaberta = await reabrirFotoPorDenuncia(admin, contextoId).catch(() => "falhou" as const);
    if (reaberta === true) await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "sistema", acao: "foto_reaberta", para: "em_revisao" });
    // Resíduo da varredura: a leitura falhou → a foto NÃO voltou para a revisão; a equipe fica sabendo pelo chamado.
    if (reaberta === "falhou") {
      await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "sistema", interno: true, corpo: NOTA_FOTO_NAO_REABERTA });
    }
  }

  // Mensagem da pessoa + resposta automática (emergência primeiro; prazo).
  const aviso = [
    emergencia ? avisoEmergencia(emergencia) : null,
    cat.key === "camera" ? ORIENTACAO_CAMERA : null,
    anuncioPausado ? AVISO_ANUNCIO_PAUSADO : null,
    ehGolpe(mensagem) ? ORIENTACAO_GOLPE : null,
    manut
      ? `Abrimos o pedido de manutenção para o proprietário: ele tem até ${PRAZO_MANUTENCAO_H[manut.urgencia]} horas para responder. Você acompanha por aqui.`
      : null,
    comViva ? AVISO_VIVA : mensagemPrazo(prioridade),
  ]
    .filter(Boolean)
    .join(" ");
  await admin.from("chamado_mensagens").insert([
    { chamado_id: c.id, autor: "usuario", autor_id: user?.id ?? null, corpo: limpar(mensagem, 4000) },
    { chamado_id: c.id, autor: "sistema", corpo: aviso },
  ]);
  await admin.from("chamado_eventos").insert({
    chamado_id: c.id,
    ator_tipo: user ? "usuario" : "sistema",
    ator_id: user?.id ?? null,
    acao: "aberto",
    para: prioridade,
    detalhe: `${cat.key}${emergencia ? ` · emergência: ${emergencia}` : ""}`,
  });
  // Quem pediu pessoa nunca recebe resposta da IA (o responderNaEquipe confere este evento).
  if (input.pedePessoa) {
    await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: user ? "usuario" : "sistema", ator_id: user?.id ?? null, acao: "pediu_humano", para: prioridade, detalhe: "abriu pelo \"Falar com uma pessoa\"" });
  }

  // Avisos: pessoa (número do chamado), equipe (TODO chamado novo, com a fila),
  // proprietário (manutenção).
  await avisarUsuario(c, "chamado_aberto", `<p style="margin:12px 0 0;color:#334155;">${textoEmail(aviso, 600)}</p>`);
  const fila = FILAS[filaDaCategoria(cat.key)].rotulo;
  // Chamado com a equipe: o e-mail ao Daniel sai do responderNaEquipe, já com resumo e sugestão.
  if (atende !== "equipe_com_acolhimento") {
    await avisarEquipe(c, emergencia ? `EMERGÊNCIA (${emergencia}) — orientado a ligar ${numeroEmergencia(emergencia)}` : `novo chamado · ${fila} · ${cat.rotulo}`);
  }
  if (manut) await avisarProprietarioManutencao(manut, agora);
  if (comViva) after(() => rodarViva(c.id));
  else if (atende === "equipe_com_acolhimento") after(() => responderNaEquipe(c.id, "abertura"));

  return { ok: true, numero: c.numero_publico, aviso, emergencia: !!emergencia };
}

export interface ChamadoLista {
  id: string;
  numero_publico: string;
  assunto: string;
  status: string;
  prioridade: Prioridade;
  tipo: string;
  criado_em: string;
  atualizado_em: string;
  /** Prompt 50: o estado que quem abriu vê (aberto · respondido · resolvido) sai daqui. */
  primeira_resposta_em?: string | null;
}

/** Meus chamados (RLS: só os da pessoa). */
/** Achado nº 22: com `exigir`, a falha de leitura LANÇA — "Meus chamados" avisa em vez de dizer "nenhum chamado". */
export async function meusChamados(opcoes: { exigir?: boolean } = {}): Promise<ChamadoLista[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from("chamados")
    .select("id, numero_publico, assunto, status, prioridade, tipo, criado_em, atualizado_em, primeira_resposta_em")
    .eq("usuario_id", user.id)
    .order("atualizado_em", { ascending: false })
    .limit(50);
  if (error && opcoes.exigir) throw new Error("Não foi possível ler os seus chamados agora.");
  return (data ?? []) as ChamadoLista[];
}

export interface MensagemChamado {
  id: number;
  autor: "usuario" | "ia" | "admin" | "sistema";
  corpo: string;
  interno?: boolean;
  criado_em: string;
}

/** Um chamado da pessoa, pelo número (RLS esconde notas internas). */
export async function meuChamado(numero: string): Promise<{ chamado: ChamadoLista & { nota_satisfacao: number | null; responsavel_tipo: string }; mensagens: MensagemChamado[] } | null> {
  if (!ehNumeroPublico(numero)) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const c = await chamadoDoDono<ChamadoLista & { usuario_id: string | null; nota_satisfacao: number | null; responsavel_tipo: string }>(
    supabase as unknown as ClienteChamados,
    user.id,
    { numero: numero.trim().toUpperCase() },
    "id, numero_publico, assunto, status, prioridade, tipo, criado_em, atualizado_em, primeira_resposta_em, nota_satisfacao, responsavel_tipo"
  );
  if (!c) return null;
  const { data: m } = await supabase
    .from("chamado_mensagens")
    .select("id, autor, corpo, criado_em")
    .eq("chamado_id", c.id)
    .eq("interno", false)
    .order("criado_em", { ascending: true });
  return { chamado: c as ChamadoLista & { nota_satisfacao: number | null; responsavel_tipo: string }, mensagens: (m ?? []) as MensagemChamado[] };
}

/**
 * Link de chamado aberto com OUTRA conta logada. Para o admin, devolve o caminho
 * do chamado no Admin (e com que conta está logado) — a Central não deixa o admin
 * agir como a cliente. Para os demais, null (não revela que o chamado existe).
 */
export async function chamadoDeOutraConta(numero: string): Promise<{ adminUrl: string; logadoComo: string } | null> {
  if (!ehNumeroPublico(numero)) return null;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return null;
  const { data: c } = await admin.from("chamados").select("id, usuario_id").eq("numero_publico", numero.trim().toUpperCase()).maybeSingle();
  if (!c || c.usuario_id === user.id) return null;
  return { adminUrl: `/admin/atendimento/${c.id}`, logadoComo: user.email ?? "sua conta de admin" };
}

/** A pessoa responde no próprio chamado (reabre se estava resolvido). */
const MSG_CHAMADO_SEM_LEITURA = "Não foi possível ler o seu chamado agora. Tente de novo em instantes.";

export async function responderMeuChamado(chamadoId: string, texto: string): Promise<Res> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin || !UUID_RE.test(chamadoId)) return { ok: false, error: "Chamado inválido." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta." };
  const corpo = (texto ?? "").trim();
  if (corpo.length < 1 || corpo.length > 4000) return { ok: false, error: "Escreva a mensagem (até 4.000 caracteres)." };
  if ((await situacaoLimite(`chamado-msg:${user.id}`, 40, HORA)) === "estourou") {
    return { ok: false, error: "Muitas mensagens em pouco tempo. Aguarde um pouco." };
  }
  // Só a dona responde aqui (admin responde pelo Admin → Atendimento).
  const c = await chamadoDoDono<ChamadoResumo & { status: string; responsavel_tipo: string }>(
    supabase as unknown as ClienteChamados,
    user.id,
    { id: chamadoId },
    "id, numero_publico, assunto, status, prioridade, responsavel_tipo"
  ).catch(() => "falhou" as const);
  if (c === "falhou") return { ok: false, error: MSG_CHAMADO_SEM_LEITURA };
  if (!c) return { ok: false, error: "Chamado não encontrado nesta conta." };
  if (c.status === "encerrado") return { ok: false, error: "Este chamado foi encerrado. Abra um novo, se precisar." };

  const { prioridade: prioridadeTexto, emergencia } = classificar("duvida", corpo);
  const urgente = prioridadeTexto === "p1";
  await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "usuario", autor_id: user.id, corpo: limpar(corpo, 4000) });
  if (emergencia) await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "sistema", corpo: avisoEmergencia(emergencia) });
  // Golpe: orientação na hora (num chamado com a Viva, ela mesma diz isso ao passar para a equipe).
  else if (ehGolpe(corpo) && !(c.responsavel_tipo === "ia" && vivaAtiva())) await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "sistema", corpo: ORIENTACAO_GOLPE });
  const novoStatus = c.status === "aguardando_aprovacao" ? "aguardando_aprovacao" : "em_andamento";
  const mudancas: Record<string, unknown> = { status: novoStatus, atualizado_em: new Date().toISOString() };
  if (urgente && c.prioridade !== "p1") mudancas.prioridade = "p1";
  await admin.from("chamados").update(mudancas).eq("id", c.id);
  if (c.status === "resolvido") {
    await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "usuario", ator_id: user.id, acao: "reaberto", de: "resolvido", para: novoStatus });
  }
  if (urgente && c.prioridade !== "p1") {
    await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "sistema", acao: "prioridade", de: c.prioridade as string, para: "p1", detalhe: "texto indica risco" });
    const { data: full } = await admin.from("chamados").select("id, numero_publico, assunto, prioridade, usuario_id").eq("id", c.id).single();
    if (full) await avisarEquipe(full as ChamadoResumo, "subiu para P1 pela mensagem da pessoa");
  }
  // Com a equipe: a Viva sugere (ou responde, se for oficial) e avisa o Daniel já com a sugestão.
  const comEquipe = c.responsavel_tipo === "humano";
  await registrarMensagemDaPessoa(c, user.id, "site", !comEquipe);
  if (c.responsavel_tipo === "ia" && vivaAtiva()) after(() => rodarViva(c.id as string));
  else if (comEquipe) after(() => responderNaEquipe(c.id as string, "mensagem"));
  return { ok: true };
}

/** "Falar com uma pessoa" (botão no chamado). Passa na hora, sem insistir. */
export async function pedirPessoa(chamadoId: string): Promise<Res> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(chamadoId)) return { ok: false, error: "Chamado inválido." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta." };
  const c = await chamadoDoDono(supabase as unknown as ClienteChamados, user.id, { id: chamadoId }, "id").catch(() => "falhou" as const);
  if (c === "falhou") return { ok: false, error: MSG_CHAMADO_SEM_LEITURA };
  if (!c) return { ok: false, error: "Chamado não encontrado nesta conta." };
  return (await escalarParaPessoa(chamadoId, "a pessoa pediu", "usuario", user.id)) ? { ok: true } : { ok: false, error: "Este chamado já foi encerrado." };
}

/** "Falar com uma pessoa" pelo link do e-mail (assinado; vale para visitante). */
export async function pedirPessoaPorLink(chamadoId: string, assinatura: string): Promise<Res> {
  if (!UUID_RE.test(chamadoId) || !pessoaValida(chamadoId, assinatura)) return { ok: false, error: "Link inválido." };
  if ((await situacaoLimite(`pessoa-link:${chamadoId}`, 5, HORA)) === "estourou") return { ok: false, error: "Aguarde um pouco." };
  return (await escalarParaPessoa(chamadoId, "a pessoa pediu (link do e-mail)", "usuario")) ? { ok: true } : { ok: false, error: "Este chamado já foi encerrado." };
}

/** "Sim, resolveu" — a pessoa fecha o chamado que a Viva respondeu (e recebe o pedido de nota). */
export async function marcarResolvido(chamadoId: string): Promise<Res> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin || !UUID_RE.test(chamadoId)) return { ok: false, error: "Chamado inválido." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta." };
  const c = await chamadoDoDono<ChamadoResumo & { status: string; responsavel_tipo?: string }>(
    supabase as unknown as ClienteChamados,
    user.id,
    { id: chamadoId },
    "id, numero_publico, assunto, prioridade, status, responsavel_tipo, visitante_email, visitante_nome"
  ).catch(() => "falhou" as const);
  if (c === "falhou") return { ok: false, error: MSG_CHAMADO_SEM_LEITURA };
  if (!c || !podeMarcarResolvido(c.status, c.responsavel_tipo)) return { ok: false, error: "Este chamado não está aguardando você." };
  const agora = new Date().toISOString();
  await admin.from("chamados").update({ status: "resolvido", resolvido_em: agora, atualizado_em: agora }).eq("id", c.id);
  await admin.rpc("atendimento_varrer_prazos");
  await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "usuario", ator_id: user.id, acao: "status", de: c.status, para: "resolvido", detalhe: "a pessoa marcou como resolvido" });
  await avisarUsuario(c as ChamadoResumo, "chamado_resolvido");
  return { ok: true };
}

/** Contratos ativos do inquilino (para o pedido de manutenção). */
export async function meusContratosAtivos(): Promise<{ id: string; titulo: string }[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from("contratos")
    .select(`id, ${COLUNAS_VIGENCIA}, properties(title)`)
    .eq("tenant_id", user.id)
    .in("status", ["ativo", "encerrado_em_acerto"])
    .limit(20);
  // Estados vazios: falha ao ler NÃO vira "sem contrato" — a Central esconderia "Manutenção" de quem mora no imóvel.
  if (error) throw new Error(MSG_CONTRATOS_SEM_LEITURA);
  return (data ?? []).filter((c) => contratoPermiteManutencao(c)).map((c) => ({
    id: c.id as string,
    titulo: ((c.properties as { title?: string } | null)?.title as string) ?? "Imóvel",
  }));
}

// ═══════════════════════════ ADMIN ═══════════════════════════════════════════

async function exigirAdmin(): Promise<{ admin: NonNullable<ReturnType<typeof createAdminClient>>; userId: string } | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return null;
  return { admin, userId: user.id };
}

export interface ChamadoAdmin extends ChamadoLista {
  canal: string;
  categoria: string;
  contexto_tipo: string | null;
  contexto_id: string | null;
  service_order_id: string | null;
  responsavel_tipo: string;
  responsavel_admin: string | null;
  prazo_primeira_resposta: string;
  prazo_resolucao: string;
  primeira_resposta_em: string | null;
  sla_estado: string;
  nota_satisfacao: number | null;
  /** E1244: chamado de simulação (conta de teste) — só aparece na fila com "Incluir simulações". */
  simulacao?: boolean;
  usuario_id: string | null;
  visitante_email: string | null;
  visitante_nome: string | null;
  visitante_telefone: string | null;
}

const COLS_ADMIN =
  "id, numero_publico, assunto, status, prioridade, tipo, canal, categoria, contexto_tipo, contexto_id, service_order_id, responsavel_tipo, responsavel_admin, prazo_primeira_resposta, prazo_resolucao, primeira_resposta_em, sla_estado, nota_satisfacao, usuario_id, visitante_email, visitante_nome, visitante_telefone, criado_em, atualizado_em, simulacao";

export interface FiltrosFila {
  status?: string;
  /** Fila (derivada da categoria; lib/atendimento/filas). */
  fila?: string;
  prioridade?: string;
  tipo?: string;
  responsavel?: string;
  busca?: string;
  aprovacao?: boolean;
  fechados?: boolean;
  /** Prompt 50: só os chamados sem a 1ª resposta de uma pessoa além da promessa pública (24 h). */
  semResposta?: boolean;
  /** E1244: "Incluir simulações" (só a fila; a aba aprovação nunca a leva — a bolinha dela é uma contagem). */
  simulacoes?: boolean;
}

/** Fila do admin (simulação fora). Ordem: prioridade, depois prazo. */
const MSG_FILA_ATENDIMENTO_NAO_CARREGOU = "Não foi possível carregar a fila do atendimento agora.";

/** Auditoria de erros e estados vazios, achado nº 17: com `exigir` (a página da fila), a falha do banco LANÇA — o admin
 * mostra "Não conseguimos abrir esta tela" com "Tentar de novo" — em vez de "Nada pendente". */
export async function filaAtendimento(f: FiltrosFila = {}, opcoes: { exigir?: boolean } = {}): Promise<ChamadoAdmin[] | null> {
  const ctx = await exigirAdmin();
  if (!ctx) return null;
  let q = ctx.admin.from("chamados").select(COLS_ADMIN);
  // E1244: as simulações ficam fora, salvo com a opção ligada — e nunca na aba aprovação.
  if (!f.simulacoes || f.aprovacao) q = q.eq("simulacao", false);
  if (f.aprovacao) q = q.eq("status", "aguardando_aprovacao");
  else if (f.status) q = q.eq("status", f.status);
  else if (!f.fechados) q = q.not("status", "in", "(resolvido,encerrado)");
  if (f.prioridade && /^p[1-4]$/.test(f.prioridade)) q = q.eq("prioridade", f.prioridade);
  if (f.tipo && ["suporte", "manutencao", "seguranca"].includes(f.tipo)) q = q.eq("tipo", f.tipo);
  if (f.responsavel === "ia" || f.responsavel === "humano") q = q.eq("responsavel_tipo", f.responsavel);
  if (ehFila(f.fila)) q = q.in("categoria", FILAS[f.fila].categorias);
  if (f.semResposta) q = q.is("primeira_resposta_em", null).lt("criado_em", new Date(Date.now() - PROMESSA_HUMANA_H * 3_600_000).toISOString());
  const busca = (f.busca ?? "").trim().slice(0, 60);
  if (busca) {
    q = ehNumeroPublico(busca) ? q.eq("numero_publico", busca.toUpperCase()) : q.ilike("assunto", `%${busca.replace(/[%_]/g, "")}%`);
  }
  // E1244: com a opção, os chamados reais primeiro (simulacao false antes de true): o limite de 200 nunca tira um real.
  const { data, error } = await q.order("simulacao", { ascending: true }).order("prioridade", { ascending: true }).order("prazo_primeira_resposta", { ascending: true }).limit(200);
  if (error && opcoes.exigir) throw new Error(MSG_FILA_ATENDIMENTO_NAO_CARREGOU);
  return (data ?? []) as ChamadoAdmin[];
}

export async function chamadoAdmin(id: string): Promise<{
  chamado: ChamadoAdmin;
  mensagens: MensagemChamado[];
  eventos: { acao: string; de: string | null; para: string | null; detalhe: string | null; ator_tipo: string; ator_nome: string | null; criado_em: string }[];
  pessoa: { nome: string | null; papel: string | null; criado_em: string | null } | null;
  contextoLink: string | null;
  /** A Viva está ligada (Sugerir resposta / Devolver para a Viva). */
  iaAtiva: boolean;
  /** Sugestões automáticas disponíveis (Viva ligada ou laboratório simulado). */
  sugestaoAuto: boolean;
  /** Só contagens, para o cartão "Resumo e ações" (sem dado pessoal). */
  historico: { anuncios: number; pedidos: number; chamadosAnteriores: number };
} | null> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(id)) return null;
  const { data: c } = await ctx.admin.from("chamados").select(COLS_ADMIN).eq("id", id).maybeSingle();
  if (!c) return null;
  const conta = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const [anuncios, pedidos, chamadosAnteriores] = c.usuario_id
    ? await Promise.all([
        conta(ctx.admin.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", c.usuario_id)),
        conta(ctx.admin.from("pedidos_moradia").select("id", { count: "exact", head: true }).eq("inquilino_id", c.usuario_id)),
        conta(ctx.admin.from("chamados").select("id", { count: "exact", head: true }).eq("usuario_id", c.usuario_id).neq("id", id)),
      ])
    : [0, 0, c.visitante_email ? await conta(ctx.admin.from("chamados").select("id", { count: "exact", head: true }).eq("visitante_email", c.visitante_email).neq("id", id)) : 0];
  const [{ data: m }, { data: e }, pessoa] = await Promise.all([
    ctx.admin.from("chamado_mensagens").select("id, autor, corpo, interno, criado_em").eq("chamado_id", id).order("criado_em"),
    ctx.admin.from("chamado_eventos").select("acao, de, para, detalhe, ator_tipo, ator_id, criado_em").eq("chamado_id", id).order("criado_em"),
    c.usuario_id
      ? ctx.admin.from("profiles").select("full_name, role, created_at").eq("id", c.usuario_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const ch = c as ChamadoAdmin;
  const parceiroCtx =
    ch.contexto_tipo === "parceiro" && ch.contexto_id
      ? ((await ctx.admin.from("parceiros").select("slug").eq("id", ch.contexto_id).maybeSingle()).data as { slug: string } | null)
      : null;
  const contextoLink = parceiroCtx
    ? `/parceiros/${parceiroCtx.slug}`
    : ch.contexto_tipo === "perfil"
      ? "/admin/fotos-perfil"
      : ch.contexto_tipo === "anuncio" && ch.contexto_id
      ? `/imoveis/${ch.contexto_id}`
      : ch.contexto_tipo === "pedido"
        ? "/admin/pedidos"
        : ch.contexto_tipo === "contrato"
          ? null
          : null;
  const p = (pessoa as { data: { full_name?: string; role?: string; created_at?: string } | null }).data;
  // Quem fez cada ação da equipe (ex.: quem consultou "Quem é a pessoa").
  type EventoBruto = { acao: string; de: string | null; para: string | null; detalhe: string | null; ator_tipo: string; ator_id: string | null; criado_em: string };
  const brutos = (e ?? []) as EventoBruto[];
  const idsEquipe = [...new Set(brutos.filter((x) => x.ator_tipo === "admin" && x.ator_id).map((x) => x.ator_id as string))];
  const { data: equipe } = idsEquipe.length ? await ctx.admin.from("profiles").select("id, full_name").in("id", idsEquipe) : { data: [] };
  const nomeEquipe = new Map((equipe ?? []).map((x) => [x.id as string, (x.full_name as string) ?? null]));
  return {
    chamado: ch,
    mensagens: (m ?? []) as MensagemChamado[],
    eventos: brutos.map(({ ator_id, ...x }) => ({ ...x, ator_nome: ator_id ? nomeEquipe.get(ator_id) ?? null : null })),
    iaAtiva: vivaAtiva(),
    sugestaoAuto: vivaAtiva() || integracoesSimuladas(),
    historico: { anuncios, pedidos, chamadosAnteriores },
    pessoa: p ? { nome: p.full_name ?? null, papel: p.role ?? null, criado_em: p.created_at ?? null } : null,
    contextoLink,
  };
}

/** Admin responde (ou grava nota interna). 1ª resposta pública marca o SLA. */
export async function responderComoAdmin(id: string, texto: string, interno: boolean): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(id)) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const corpo = (texto ?? "").trim().slice(0, 5000);
  if (!corpo) return { ok: false, error: "Escreva a resposta." };
  const { data: c } = await ctx.admin
    .from("chamados")
    .select("id, numero_publico, assunto, prioridade, usuario_id, visitante_email, visitante_nome, status, primeira_resposta_em")
    .eq("id", id)
    .maybeSingle();
  if (!c) return { ok: false, error: "Chamado não encontrado." };
  const { error: erroDaMensagem } = await ctx.admin.from("chamado_mensagens").insert({ chamado_id: id, autor: "admin", autor_id: ctx.userId, corpo, interno });
  // ORDEM-DUET 1583: a resposta que não gravou não conta como dada (as decisões da Central só resolvem com ela).
  if (erroDaMensagem) return { ok: false, error: "Não foi possível gravar a resposta. Tente de novo." };
  if (!interno) {
    const agora = new Date().toISOString();
    // Resposta da equipe: o chamado passa a ser dela (a Viva não volta a responder nele).
    const mud: Record<string, unknown> = { status: "aguardando_usuario", atualizado_em: agora, responsavel_admin: ctx.userId, responsavel_tipo: "humano" };
    if (!c.primeira_resposta_em) mud.primeira_resposta_em = agora;
    await ctx.admin.from("chamados").update(mud).eq("id", id);
    // Respondido: o prazo passa a ser o de resolução (ou fica "estourado" se a resposta atrasou).
    await ctx.admin.rpc("atendimento_varrer_prazos");
    await ctx.admin.from("chamado_eventos").insert({ chamado_id: id, ator_tipo: "admin", ator_id: ctx.userId, acao: "respondido", de: c.status as string, para: "aguardando_usuario" });
    await avisarUsuario(c as ChamadoResumo, "chamado_respondido", `${linhaQuemRespondeuHtml("equipe")}<blockquote style="margin:12px 0 0;padding:10px 14px;border-left:3px solid #1c6b3a;color:#334155;">${textoEmail(corpo, 1500)}</blockquote>`);
  }
  return { ok: true };
}

/**
 * "Aprovar e enviar" a resposta sugerida pela Viva (nota interna): o texto vem
 * do BANCO (não do navegador) e sai como resposta da equipe, com e-mail à pessoa.
 */
export async function aprovarSugestao(chamadoId: string, mensagemId: number): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(chamadoId) || !Number.isInteger(mensagemId)) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const { data: m } = await ctx.admin.from("chamado_mensagens").select("id, chamado_id, autor, interno, simulacao, corpo").eq("id", mensagemId).maybeSingle();
  const texto = m && m.chamado_id === chamadoId && m.autor === "ia" && m.interno ? respostaDaSugestao(m.corpo as string) : null;
  if (!texto) return { ok: false, error: "Sugestão não encontrada neste chamado." };
  const r = await responderComoAdmin(chamadoId, texto, false);
  if (!r.ok) return r;
  await ctx.admin.from("chamado_eventos").insert({ chamado_id: chamadoId, ator_tipo: "admin", ator_id: ctx.userId, acao: "sugestao_aprovada", de: String(mensagemId) });
  return { ok: true };
}

/** Admin muda prioridade, status ou responsável (com auditoria). */
export async function alterarChamado(
  id: string,
  mud: { prioridade?: string; status?: string; atribuirAMim?: boolean; motivo?: string }
): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(id)) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const { data: c } = await ctx.admin
    .from("chamados")
    .select("id, numero_publico, assunto, prioridade, status, usuario_id, visitante_email, visitante_nome, criado_em")
    .eq("id", id)
    .maybeSingle();
  if (!c) return { ok: false, error: "Chamado não encontrado." };
  const upd: Record<string, unknown> = { atualizado_em: new Date().toISOString() };
  const eventos: Record<string, unknown>[] = [];
  // Central, fatia 4c: marcar urgente (P1) pede o motivo e passa pela função do banco (0404), com o registo de acções,
  // os prazos novos e o evento na mesma transação. As outras prioridades mudam como antes.
  let marcouUrgente = false;
  if (mud.prioridade === "p1") {
    if (c.prioridade !== "p1") {
      const m = validarMotivoUrgente(mud.motivo);
      if (!m.ok) return { ok: false, error: m.erro };
      const novos = calcularPrazos("p1", new Date(c.criado_em as string));
      const { data: rUrgente, error: eUrgente } = await ctx.admin.rpc("marcar_atendimento_urgente", {
        p_autor: ctx.userId,
        p_chamado: id,
        p_motivo: m.motivo,
        p_prazo_primeira: novos.primeiraResposta.toISOString(),
        p_prazo_resolucao: novos.resolucao.toISOString(),
      });
      if (eUrgente) {
        console.error("[alterarChamado] urgente", eUrgente.code, eUrgente.message);
        return { ok: false, error: fraseDoErroUrgente(eUrgente) };
      }
      marcouUrgente = rUrgente != null;
    }
  } else if (mud.prioridade && /^p[1-4]$/.test(mud.prioridade) && mud.prioridade !== c.prioridade) {
    const novos = calcularPrazos(mud.prioridade as Prioridade, new Date(c.criado_em as string));
    upd.prioridade = mud.prioridade;
    upd.prazo_primeira_resposta = novos.primeiraResposta.toISOString();
    upd.prazo_resolucao = novos.resolucao.toISOString();
    eventos.push({ acao: "prioridade", de: c.prioridade, para: mud.prioridade });
  }
  // Central, fatia 2a: resolvido passa pela função do banco (0400), com o registo de acções na mesma transação.
  let resolveu = false;
  if (mud.status === "resolvido" && c.status !== "resolvido") {
    const { data: registo, error: eResolver } = await ctx.admin.rpc("resolver_atendimento", { p_autor: ctx.userId, p_chamado: id, p_detalhe: "marcado como resolvido pela equipe" });
    if (eResolver) return { ok: false, error: "Não foi possível marcar como resolvida." };
    resolveu = registo != null;
  }
  const STATUS = ["aberto", "aguardando_usuario", "aguardando_aprovacao", "em_andamento", "encerrado"];
  if (mud.status && STATUS.includes(mud.status) && mud.status !== c.status) {
    upd.status = mud.status;
    if (mud.status === "encerrado") upd.encerrado_em = new Date().toISOString();
    eventos.push({ acao: "status", de: c.status, para: mud.status });
  }
  if (mud.atribuirAMim) {
    upd.responsavel_admin = ctx.userId;
    upd.responsavel_tipo = "humano";
    eventos.push({ acao: "atribuido", para: "admin" });
  }
  if (eventos.length === 0) {
    if (resolveu || marcouUrgente) await ctx.admin.rpc("atendimento_varrer_prazos");
    if (resolveu) await avisarUsuario(c as ChamadoResumo, "chamado_resolvido");
    return { ok: true };
  }
  const { error } = await ctx.admin.from("chamados").update(upd).eq("id", id);
  if (error) return { ok: false, error: "Não foi possível salvar." };
  await ctx.admin.from("chamado_eventos").insert(eventos.map((e) => ({ ...e, chamado_id: id, ator_tipo: "admin", ator_id: ctx.userId })));
  // Prioridade (prazos novos) ou status mudou: o estado do prazo é recalculado pela regra do banco.
  if (marcouUrgente || upd.prioridade || upd.status || resolveu) await ctx.admin.rpc("atendimento_varrer_prazos");
  if (resolveu) await avisarUsuario(c as ChamadoResumo, "chamado_resolvido");
  return { ok: true };
}

export interface Macro {
  id: string;
  titulo: string;
  corpo: string;
}

export async function listarMacros(): Promise<Macro[]> {
  const ctx = await exigirAdmin();
  if (!ctx) return [];
  const { data } = await ctx.admin.from("chamado_macros").select("id, titulo, corpo").order("titulo");
  return (data ?? []) as Macro[];
}

export async function salvarMacro(m: { id?: string; titulo: string; corpo: string }): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const titulo = (m.titulo ?? "").trim().slice(0, 80);
  const corpo = (m.corpo ?? "").trim().slice(0, 3000);
  if (!titulo || !corpo) return { ok: false, error: "Preencha título e texto." };
  const linha = { titulo, corpo, atualizado_por: ctx.userId, atualizado_em: new Date().toISOString() };
  const { error } =
    m.id && UUID_RE.test(m.id)
      ? await ctx.admin.from("chamado_macros").update(linha).eq("id", m.id)
      : await ctx.admin.from("chamado_macros").insert(linha);
  return error ? { ok: false, error: "Não foi possível salvar." } : { ok: true };
}

export async function apagarMacro(id: string): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(id)) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const { error } = await ctx.admin.from("chamado_macros").delete().eq("id", id);
  return error ? { ok: false, error: "Não foi possível apagar." } : { ok: true };
}

/** Admin: "boa resposta" ou "corrigir" numa resposta da Viva (melhora macros e FAQ). */
export async function avaliarRespostaIA(chamadoId: string, mensagemId: number, nota: "boa" | "corrigir", correcao?: string): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(chamadoId) || !Number.isInteger(mensagemId)) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const { data: m } = await ctx.admin.from("chamado_mensagens").select("id").eq("id", mensagemId).eq("chamado_id", chamadoId).eq("autor", "ia").maybeSingle();
  if (!m) return { ok: false, error: "Resposta não encontrada." };
  const texto = (correcao ?? "").trim().slice(0, 2000);
  if (nota === "corrigir" && texto.length < 3) return { ok: false, error: "Escreva como a resposta deveria ser." };
  await ctx.admin.from("chamado_eventos").insert({
    chamado_id: chamadoId,
    ator_tipo: "admin",
    ator_id: ctx.userId,
    acao: nota === "boa" ? "ia_boa_resposta" : "ia_corrigir",
    de: String(mensagemId),
    detalhe: nota === "corrigir" ? texto : null,
  });
  return { ok: true };
}

export interface ResultadoCenario {
  n: number;
  mensagem: string;
  critico: boolean;
  quemResolve: string;
  prazo: string;
  rota: string;
  destino: string;
  prioridade: string;
  resposta: string | null;
  falhas: string[];
  chamadas: number;
  /** Custo estimado desta conversa, em R$ (null: modelo fora da tabela de preços). */
  custoReais: number | null;
}

/**
 * Admin: roda os 14 cenários com a IA DE VERDADE (ferramentas de mentira, nada
 * toca o banco). Custa ~14 atendimentos; limitado a 3 rodadas por dia.
 */
export async function testarViva(
  modeloEscolhido?: string
): Promise<{ ok: true; modelo: string; cotacao: number; resultados: ResultadoCenario[] } | { ok: false; error: string }> {
  const ctx = await exigirAdmin();
  if (!ctx) return { ok: false, error: "Sem permissão." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  // Para comparar: qualquer modelo da tabela de preços; sem escolha, o configurado.
  const modelo = modeloEscolhido && PRECOS_USD[modeloEscolhido] ? modeloEscolhido : modeloViva();
  const cotacao = cotacaoDolar();
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Falta a ANTHROPIC_API_KEY na Vercel." };
  if ((await situacaoLimite("viva:teste", 3, 24 * HORA)) === "estourou") return { ok: false, error: "Limite de 3 rodadas por dia." };
  const chamar = chamarClaude(modelo);
  const resultados = await Promise.all(
    CENARIOS.map(async (c) => {
      const r = await atenderViva(entradaDoCenario(c), chamar, ferramentasDeTeste());
      const usd = custoUsd(modelo, r.uso);
      return {
        n: c.n,
        mensagem: c.mensagem,
        critico: c.critico,
        quemResolve: c.esperado.quemResolve,
        prazo: c.esperado.prazo,
        rota: r.rota,
        destino: r.destino,
        prioridade: r.prioridade,
        resposta: r.resposta,
        falhas: falhasDoCenario(c, r),
        chamadas: r.uso.chamadas,
        custoReais: usd === null ? null : usd * cotacao,
      };
    })
  );
  return { ok: true, modelo, cotacao, resultados };
}

export async function metricasAtendimento(dias = 30): Promise<Record<string, unknown> | null> {
  const ctx = await exigirAdmin();
  if (!ctx) return null;
  const { data, error } = await ctx.admin.rpc("admin_atendimento_metricas", { p_dias: dias });
  if (error) return null;
  // Qualidade da Viva: "boa resposta" × "corrigir" no período (+ as últimas correções).
  const desde = new Date(Date.now() - Math.max(1, Math.min(dias, 400)) * 24 * HORA * 1000).toISOString();
  const { data: fb } = await ctx.admin
    .from("chamado_eventos")
    .select("acao, detalhe, criado_em, chamados!inner(numero_publico, simulacao)")
    .in("acao", ["ia_boa_resposta", "ia_corrigir"])
    .eq("chamados.simulacao", false)
    .gte("criado_em", desde)
    .order("criado_em", { ascending: false })
    .limit(500);
  const lista = fb ?? [];
  return {
    ...(data as Record<string, unknown>),
    viva_boas: lista.filter((e) => e.acao === "ia_boa_resposta").length,
    viva_corrigir: lista.filter((e) => e.acao === "ia_corrigir").length,
    viva_correcoes: lista
      .filter((e) => e.acao === "ia_corrigir")
      .slice(0, 10)
      .map((e) => ({ numero: (e.chamados as unknown as { numero_publico?: string })?.numero_publico ?? "", texto: e.detalhe as string, em: e.criado_em as string })),
  };
}

// ═══════════════════════════ COPILOTO DA EQUIPE ══════════════════════════════

/**
 * "Quem é a pessoa": o mínimo para resolver o chamado (LGPD). Sem CPF, sem
 * telefone, e-mail mascarado. CADA consulta fica no histórico do chamado
 * (quem viu, quando).
 */
const MSG_PESSOA_SEM_LEITURA = "Não foi possível ler os dados da pessoa agora. Tente de novo.";

export async function quemEAPessoa(chamadoId: string): Promise<Res<{ pessoa: PessoaResumo }>> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(chamadoId)) return { ok: false, error: "Sem acesso." };
  const { admin } = ctx;
  // Resíduo da varredura: leitura que falha → "tente de novo"; nunca um perfil incompleto ("conta nova", "sem contratos").
  const { data: c, error: erroChamado } = await admin.from("chamados").select("id, usuario_id, visitante_email, visitante_nome").eq("id", chamadoId).maybeSingle();
  if (erroChamado) return { ok: false, error: MSG_PESSOA_SEM_LEITURA };
  if (!c) return { ok: false, error: "Chamado não encontrado." };
  await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "admin", ator_id: ctx.userId, acao: "consulta_pessoa", detalhe: "painel Quem é a pessoa" });

  if (!c.usuario_id) {
    return {
      ok: true,
      pessoa: { tipo: "visitante", nome: (c.visitante_nome as string) ?? null, emailMascarado: mascararEmail(c.visitante_email as string), papel: null, contaDesde: null, contaNova: false, anuncios: [], contratos: [], pedidos: [], chamadosAnteriores: [] },
    };
  }
  const uid = c.usuario_id as string;
  const camposContrato = "id, status, properties!inner(title, owner_id), contrato_blocos(inicio, fim)";
  const leituras = await Promise.all([
    admin.from("profiles").select("full_name, email, role, created_at").eq("id", uid).maybeSingle(),
    admin.from("properties").select("id, title, status").eq("owner_id", uid).order("created_at", { ascending: false }).limit(10),
    admin.from("contratos").select(camposContrato).eq("tenant_id", uid).order("created_at", { ascending: false }).limit(5),
    admin.from("contratos").select(camposContrato).eq("properties.owner_id", uid).order("created_at", { ascending: false }).limit(5),
    admin.from("pedidos_moradia").select("status").eq("inquilino_id", uid).limit(50),
    admin.from("chamados").select("numero_publico, assunto, status, criado_em").eq("usuario_id", uid).neq("id", c.id).eq("simulacao", false).order("criado_em", { ascending: false }).limit(5),
  ]);
  if (leituras.some((l) => l.error)) return { ok: false, error: MSG_PESSOA_SEM_LEITURA };
  const [{ data: perfil }, { data: props }, { data: comoInquilino }, { data: comoDono }, { data: pedidos }, { data: anteriores }] = leituras;
  const prontidao = props?.length ? await prontidaoDosImoveis(admin, uid, props.map((p) => p.id as string)) : new Map();
  type LinhaContrato = { status: string; properties: { title?: string } | null; contrato_blocos: { inicio: string | null; fim: string | null }[] | null };
  const contrato = (k: LinhaContrato, papel: "inquilino" | "proprietário") => {
    const blocos = (k.contrato_blocos ?? []).filter((b) => b.inicio || b.fim);
    return {
      imovel: k.properties?.title ?? "Imóvel",
      papel,
      status: k.status,
      inicio: blocos.map((b) => b.inicio).filter(Boolean).sort()[0] ?? null,
      fim: blocos.map((b) => b.fim).filter(Boolean).sort().at(-1) ?? null,
    };
  };
  return {
    ok: true,
    pessoa: {
      tipo: "conta",
      nome: (perfil?.full_name as string) ?? null,
      emailMascarado: mascararEmail(perfil?.email as string),
      papel: papelLegivel(perfil?.role as string),
      contaDesde: (perfil?.created_at as string) ?? null,
      contaNova: ehContaNova(perfil?.created_at as string),
      anuncios: (props ?? []).map((p) => {
        const pr = prontidao.get(p.id as string);
        return { titulo: (p.title as string) || "Sem título", status: p.status as string, podePublicar: !!pr?.podePublicar, faltam: pr?.faltam ?? [] };
      }),
      contratos: [
        ...((comoInquilino ?? []) as unknown as LinhaContrato[]).map((k) => contrato(k, "inquilino")),
        ...((comoDono ?? []) as unknown as LinhaContrato[]).map((k) => contrato(k, "proprietário")),
      ],
      pedidos: contarPorStatus((pedidos ?? []) as { status: string }[]),
      chamadosAnteriores: (anteriores ?? []).map((k) => ({ numero: k.numero_publico as string, assunto: k.assunto as string, status: k.status as string, criadoEm: k.criado_em as string })),
    },
  };
}

/**
 * "Sugerir resposta": rascunho da Viva + as fontes que ela consultou. NADA é
 * enviado aqui — o texto vai para a caixa de resposta e a equipe envia depois
 * de ler. A sugestão fica registrada no histórico (com as fontes).
 */
export async function sugerirResposta(
  chamadoId: string
): Promise<Res<{ texto: string; mensagemId: number | null; fontes: { rotulo: string; resumo: string; erro: boolean }[]; aviso: string | null; custo: string | null }>> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(chamadoId)) return { ok: false, error: "Sem acesso." };
  const lab = !vivaAtiva() && integracoesSimuladas();
  if (!vivaAtiva() && !lab) return { ok: false, error: "A Viva está desligada (ATENDIMENTO_IA_ATIVO e ANTHROPIC_API_KEY)." };
  if ((await situacaoLimite(`copiloto:${ctx.userId}`, 60, HORA)) === "estourou") return { ok: false, error: "Muitas sugestões em pouco tempo. Aguarde um pouco." };

  let texto: string;
  let fontes: { rotulo: string; resumo: string; erro: boolean }[] = [];
  let aviso: string | null = null;
  let custo: string | null = null;
  if (lab) {
    // Laboratório (sem IA): rascunho só com textos oficiais, marcado como simulado.
    const { data: c } = await ctx.admin.from("chamados").select("usuario_id, visitante_nome").eq("id", chamadoId).maybeSingle();
    if (!c) return { ok: false, error: "Chamado não encontrado." };
    const { data: ms } = await ctx.admin.from("chamado_mensagens").select("corpo").eq("chamado_id", chamadoId).eq("autor", "usuario").order("criado_em");
    texto = sugestaoPorRegra((ms ?? []).map((m) => m.corpo as string).join("\n"), primeiroNome(c.visitante_nome as string | null), !c.usuario_id);
  } else {
    const s = await sugerirRascunho(chamadoId).catch(() => "falhou" as const);
    if (s === "falhou") return { ok: false, error: "Não foi possível ler o chamado agora. Tente de novo." };
    if (!s) return { ok: false, error: "Chamado não encontrado." };
    fontes = s.fontes.map((f) => ({ rotulo: rotuloFerramenta(f.ferramenta), resumo: f.resumo, erro: f.erro }));
    const usd = custoUsd(modeloViva(), s.uso);
    custo = usd === null ? null : `R$ ${(usd * cotacaoDolar()).toFixed(3).replace(".", ",")}`;
    aviso = s.aviso;
    if (!s.ok) {
      await ctx.admin.from("chamado_eventos").insert({ chamado_id: chamadoId, ator_tipo: "admin", ator_id: ctx.userId, acao: "sugestao_ia", detalhe: `falhou${s.aviso ? ` · ${s.aviso}` : ""}`.slice(0, 300) });
      return { ok: false, error: s.aviso ?? "A Viva não conseguiu sugerir agora." };
    }
    texto = s.texto;
  }
  // Guardada como nota interna: "Enviar como está" lê do banco e não gasta IA de novo.
  const { data: nota } = await ctx.admin
    .from("chamado_mensagens")
    .insert({ chamado_id: chamadoId, autor: "ia", interno: true, simulacao: lab, corpo: notaSugestao(texto, fontes.map((f) => f.rotulo)) })
    .select("id")
    .single();
  await ctx.admin.from("chamado_eventos").insert({
    chamado_id: chamadoId,
    ator_tipo: "admin",
    ator_id: ctx.userId,
    acao: "sugestao_ia",
    detalhe: `fontes: ${fontes.length ? fontes.map((f) => f.rotulo).join(", ") : "só as fontes oficiais"}${aviso ? ` · ${aviso}` : ""}`.slice(0, 300),
  });
  return { ok: true, texto, mensagemId: (nota?.id as number) ?? null, fontes, aviso, custo };
}

/**
 * "Resumo e ações" (topo da tela do chamado): devolve o guardado; gera na
 * primeira abertura ou com "Atualizar resumo". Guardado como nota interna.
 */
const NOTA_FOTO_NAO_REABERTA = "A foto denunciada não voltou sozinha para a revisão (falha ao ler o perfil). Reabra pela fila de fotos de perfil.";

const MSG_RESUMO_SEM_LEITURA = "Não foi possível ler o chamado agora. Tente de novo.";

export async function resumoDoChamado(chamadoId: string, refazer = false): Promise<Res<{ resumo: ResumoChamado }>> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(chamadoId)) return { ok: false, error: "Sem acesso." };
  if (!refazer) {
    // Resíduo da varredura: sem saber se já há resumo salvo, não gera outro (IA, nota em dobro e limite).
    const { data: notas, error: erroNota } = await ctx.admin
      .from("chamado_mensagens")
      .select("corpo")
      .eq("chamado_id", chamadoId)
      .eq("interno", true)
      .like("corpo", "[resumo-e-acoes]%")
      .order("criado_em", { ascending: false })
      .limit(1);
    if (erroNota) return { ok: false, error: MSG_RESUMO_SEM_LEITURA };
    const salvo = notas?.[0] ? resumoDaNota(notas[0].corpo as string) : null;
    if (salvo) return { ok: true, resumo: salvo };
  }
  if ((await situacaoLimite(`resumo:${ctx.userId}`, 30, HORA)) === "estourou") return { ok: false, error: "Muitos resumos em pouco tempo. Aguarde um pouco." };
  const g = await gerarResumo(chamadoId).catch(() => "falhou" as const);
  if (g === "falhou") return { ok: false, error: MSG_RESUMO_SEM_LEITURA };
  if (!g) return { ok: false, error: "Chamado não encontrado." };
  await ctx.admin.from("chamado_mensagens").insert({ chamado_id: chamadoId, autor: "ia", interno: true, simulacao: g.simulacao, corpo: notaResumo(g.resumo) });
  await ctx.admin.from("chamado_eventos").insert({ chamado_id: chamadoId, ator_tipo: "admin", ator_id: ctx.userId, acao: "resumo_ia", detalhe: refazer ? "atualizado" : "gerado ao abrir" });
  return { ok: true, resumo: g.resumo };
}

/** Resposta da equipe que partiu de uma sugestão da Viva e foi EDITADA (fica no histórico). */
export async function enviarSugestaoEditada(chamadoId: string, texto: string, baseMensagemId: number): Promise<Res> {
  const r = await responderComoAdmin(chamadoId, texto, false);
  if (!r.ok) return r;
  const ctx = await exigirAdmin();
  if (ctx && Number.isInteger(baseMensagemId)) {
    await ctx.admin.from("chamado_eventos").insert({ chamado_id: chamadoId, ator_tipo: "admin", ator_id: ctx.userId, acao: "sugestao_editada", de: String(baseMensagemId) });
  }
  return { ok: true };
}

/** "Devolver para a Viva" — só P3/P4 (P1/P2 nunca voltam para a IA). */
export async function devolverParaViva(chamadoId: string): Promise<Res> {
  const ctx = await exigirAdmin();
  if (!ctx || !UUID_RE.test(chamadoId)) return { ok: false, error: "Sem acesso." };
  const recusaQa = await recusaObservador(ctx.userId);
  if (recusaQa) return { ok: false, error: recusaQa };
  const r = await devolverChamadoParaViva(chamadoId, ctx.userId);
  if (!r.ok) return r;
  if (r.respondeAgora) after(() => rodarViva(chamadoId));
  return { ok: true };
}
