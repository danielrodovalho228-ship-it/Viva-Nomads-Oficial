import { sendEmail, isEmailConfigured } from "./email";
import { sendWhatsapp, isWhatsappConfigured } from "./whatsapp";
import { processarPush } from "./push-servidor";
import { eventoTemCentral, textoDaDecisao, type DadosDaDecisao } from "./regra-push";
import { SITE_URL } from "@/lib/site";
import { montarNotificacao, urlInterna } from "./montar-email";
import { hrefDaPorta } from "@/lib/parceiros/portas-servicos";
import { primeiroNome } from "@/lib/display-name";
import { textoEmail, textoPlano } from "./texto-seguro";
import { TEMPLATES, type NotificationEvent } from "./eventos-email";
import { CATEGORIAS_COM_INTERRUPTOR, MATRIZ_NOTIFICACOES, emailTemInterruptor, eventoDesligadoPelaPessoa, type LinhaMatriz } from "@/config/matriz-notificacoes";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DestaqueEmail } from "./destaque-email";
import { gravarAviso } from "./avisos-servidor";
import { avisoDeMensagem, type PapelAviso, type PrioridadeAviso } from "./avisos";

const UUID_DESTAQUE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * E438: o imóvel e/ou o parceiro do e-mail, lidos do banco (a capa real do anúncio, a foto do parceiro). Best-effort:
 * sem banco, sem id válido ou com erro de leitura, nada — o e-mail sai com o banner genérico do tema.
 */
async function destaqueDoEmail(imovelId?: string | null, parceiroId?: string | null): Promise<DestaqueEmail | null> {
  const im = imovelId && UUID_DESTAQUE.test(imovelId) ? imovelId : null;
  const pc = parceiroId && UUID_DESTAQUE.test(parceiroId) ? parceiroId : null;
  if (!im && !pc) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const [prop, fotos, parc] = await Promise.all([
    im ? admin.from("properties").select("id, title, status").eq("id", im).maybeSingle() : null,
    im ? admin.from("property_photos").select("url").eq("property_id", im).order("sort_order", { ascending: true }).limit(1) : null,
    pc ? admin.from("parceiros").select("slug, nome_publico, avatar_path, status").eq("id", pc).maybeSingle() : null,
  ]);
  const p = prop && !prop.error ? (prop.data as { id: string; title: string | null; status: string | null } | null) : null;
  const f = fotos && !fotos.error ? ((fotos.data ?? []) as { url: string | null }[])[0] : undefined;
  const c = parc && !parc.error ? (parc.data as { slug: string | null; nome_publico: string | null; avatar_path: string | null; status: string | null } | null) : null;
  return {
    imovel: p ? { id: p.id, titulo: p.title ?? "", fotoCapa: f?.url ?? null, publicado: p.status === "active" } : null,
    parceiro: c ? { slug: c.slug, nome: c.nome_publico ?? "", avatarPath: c.avatar_path, publicado: c.status === "publicado" } : null,
  };
}

export { isEmailConfigured, isWhatsappConfigured };
export type { NotificationEvent };

/** Garante que a promessa do push nunca segura o notify() além de `ms`. */
function comLimite<T>(p: Promise<T>, ms = 6000): Promise<T | null> {
  return Promise.race([
    p.catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/** Eventos que só vão para a equipe: remetente de sistema e assunto sem a marca. */
const EVENTOS_INTERNOS = new Set<NotificationEvent>(["chamado_equipe", "documento_recebido", "parceria_equipe", "alerta_backup_falhou", "alerta_email_falhou", "alerta_codigo_comprimento", "alerta_ocupacao_busca", "alerta_vitrine_teste", "alerta_vigia_sem_chave", "alerta_vigia_validade"]);

/** O que o notify() lê do perfil de quem recebe — numa leitura só por chamada (E1161). */
interface PerfilDoDestinatario {
  full_name?: string | null;
  notif_email?: boolean | null;
  notif_categorias_desligadas?: string[] | null;
}

/** Aviso só da equipe (papéis só admin na matriz): o interruptor do e-mail é o do próprio admin. */
function eventoDaEquipe(event: NotificationEvent): boolean {
  const l = (MATRIZ_NOTIFICACOES as Record<string, LinhaMatriz | undefined>)[event];
  return !!l && l.papeis.length > 0 && l.papeis.every((p) => p === "admin");
}

/**
 * E1161: o perfil de quem recebe, lido UMA vez — pelo userId; sem ele, só nos avisos à equipe, pelo e-mail do admin (o
 * interruptor do próprio admin; sem sino nem push novos). Sem banco, sem perfil ou com a leitura a falhar: null — nada é
 * desligado e o e-mail segue (um aviso a mais é melhor que uma decisão perdida).
 */
async function perfilDoDestinatario(p: { userId?: string; email?: string }): Promise<PerfilDoDestinatario | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const q = admin.from("profiles").select("full_name, notif_email, notif_categorias_desligadas");
  const { data, error } = await (p.userId ? q.eq("id", p.userId) : q.eq("email", p.email ?? "")).maybeSingle();
  if (error) return null;
  return (data as PerfilDoDestinatario | null) ?? null;
}

/**
 * E267: quem chamou sem o nome (ou com um nome vazio) ainda recebe "Olá <primeiro nome>": o nome vem do perfil e, para o
 * parceiro sem nome no perfil, do nome público dele (a página pública já mostra esse nome). Sem banco, sem nome.
 */
async function nomeDoDestinatario(userId: string, perfil: PerfilDoDestinatario | null): Promise<string> {
  // E1161: o perfil já veio da leitura única do notify(); aqui só o nome público do parceiro, se o perfil não tem nome.
  const doPerfil = primeiroNome(perfil?.full_name);
  if (doPerfil) return doPerfil;
  const admin = createAdminClient();
  if (!admin) return "";
  const { data: p } = await admin.from("parceiros").select("nome_publico").eq("user_id", userId).limit(1).maybeSingle();
  return ((p as { nome_publico?: string | null } | null)?.nome_publico ?? "").replace(/\s+/g, " ").trim();
}

/** E-mails de documento, verificação e segurança: sem List-Unsubscribe (a pessoa precisa receber). */
const SEM_GERENCIAR_AVISOS = new Set<NotificationEvent>(["documento_aprovado", "documento_recusado", "checklist_aprovado", "checklist_recusado", "verification_ready"]);

export interface NotifyResult {
  email: boolean | "demo";
  whatsapp: boolean | "demo";
  /** Push nativo (app). Ausente quando não há `userId`. */
  push?: boolean | "demo";
  /** E1161: o interruptor "Avisos por e-mail" da pessoa cortou o e-mail (o sino e o push seguem a matriz). */
  emailCortado?: true;
}

/**
 * Dispara uma notificação por e-mail e/ou WhatsApp conforme os canais disponíveis.
 * Best-effort: nunca lança — apenas reporta o que foi enviado.
 */
export async function notify(params: {
  event: NotificationEvent;
  email?: string;
  phone?: string;
  name?: string;
  /** Id do perfil destinatário — habilita o push nativo (app). */
  userId?: string;
  /** Rota interna para o deep-link do push (ex.: "/dashboard/leads"). */
  pushUrl?: string;
  /** HTML extra (detalhes do lead: imóvel, interessado, contato) anexado ao e-mail. */
  detailsHtml?: string;
  /** Texto extra anexado à mensagem de WhatsApp. */
  detailsText?: string;
  /** Assunto específico (texto puro; dado do usuário é limpo aqui). */
  subject?: string;
  /** Frase de abertura específica (no lugar da do evento); recebe o primeiro nome já tratado. */
  body?: (nome?: string) => string;
  /** Rótulo específico do botão (o destino é o pushUrl). */
  ctaLabel?: string;
  /** Aviso só para a equipe (alerta de chamado, documento na fila): remetente de sistema, assunto como veio. */
  interno?: boolean;
  /**
   * Sem push nenhum, por decisão de quem chama (o e-mail sai normalmente). O silêncio 22h–7h NÃO é mais passado
   * aqui: o notify() decide pela matriz e pela regra única (Prompt 44, push-servidor.ts).
   */
  semPush?: boolean;
  /** Prazo que vence no próprio dia (ex.: manutenção urgente): o push fura o silêncio das 22h–7h. */
  prazoHoje?: boolean;
  /** Mensagem nova: a conversa (sem push se aberta há 10 min; agrupado) e o primeiro nome de quem escreveu. */
  conversationId?: string;
  remetenteNome?: string | null;
  /** Texto da decisão no push ("Nova proposta de R$ 3.200 para o Apto Santa Mônica: responda até amanhã"). */
  decisao?: DadosDaDecisao;
  /** E264-B: e-mail proativo — URL assinada do descadastro de um clique (List-Unsubscribe-Post). */
  descadastroUmCliqueUrl?: string;
  /** E438: o imóvel do e-mail — a capa real do anúncio no topo, clicável para a página dele. */
  imovelId?: string | null;
  /** E438: o parceiro do e-mail — a foto real dele (no topo, ou junto aos dados quando há imóvel), clicável. */
  parceiroId?: string | null;
  /** E444: papel de quem recebe (a prioridade do aviso no sino pode mudar por papel). */
  papelAviso?: PapelAviso | null;
  /** E444: o objeto do aviso (proposta, contrato, visita…) — permite marcar "resolvido" quando a ação for feita. */
  refId?: string | null;
  /** E570: título específico do aviso no sino (montado por função pura de avisos.ts); sem ele, o assunto do catálogo. */
  tituloAviso?: string | null;
  /** E482: a prévia da mensagem nova — vira o texto do aviso no sino (nunca vai no push nem no título). */
  previaAviso?: string | null;
  /** E444: prioridade explícita quando o mesmo evento é só informativo (ex.: "contrato assinado pelas duas partes"). */
  prioridadeAviso?: PrioridadeAviso | null;
  /** E1247: a linha de texto do aviso no sino (ex.: "Contrato VN-CT-…"). Passa pelo filtro de contato. */
  textoAviso?: string | null;
}): Promise<NotifyResult> {
  const base = TEMPLATES[params.event];
  const tpl = {
    ...base,
    ...(params.subject ? { subject: textoPlano(params.subject, 120) } : {}),
    ...(params.body ? { body: params.body } : {}),
    ...(params.ctaLabel ? { cta: params.ctaLabel } : {}),
  };
  const result: NotifyResult = { email: false, whatsapp: false };
  const { event } = params;
  const daPessoa = !!params.userId && !params.interno && !EVENTOS_INTERNOS.has(params.event);
  // Saudação SEMPRE pela fonte única (item 3): primeiro nome, e nunca o e-mail
  // cru — se `name` vier como e-mail (fallback comum), vira saudação neutra.
  let nome = primeiroNome(params.name);
  // E1161: o perfil de quem recebe lê-se UMA vez, e só quando serve — o nome que faltou, as categorias desligadas
  // (Prompt 44, item 4) ou o interruptor do e-mail (a regra única: emailTemInterruptor, na matriz).
  const lerInterruptor = !!params.email && emailTemInterruptor(params.event) && (!!params.userId || eventoDaEquipe(params.event));
  const lerCategorias = daPessoa && eventoDesligadoPelaPessoa(event, CATEGORIAS_COM_INTERRUPTOR);
  const lerNome = daPessoa && !nome;
  const perfil = lerInterruptor || lerCategorias || lerNome ? await perfilDoDestinatario({ userId: params.userId, email: params.email }).catch(() => null) : null;
  // Prompt 44 (item 4): a pessoa desligou a categoria deste evento em /dashboard/notificacoes — nada sai.
  if (lerCategorias && eventoDesligadoPelaPessoa(params.event, perfil?.notif_categorias_desligadas)) return result;
  // E1161: "Avisos por e-mail" desligado corta SÓ o e-mail deste evento; decisão, contrato, dinheiro e segurança chegam sempre.
  const emailCortado = lerInterruptor && perfil?.notif_email === false;
  if (lerNome) nome = await nomeDoDestinatario(params.userId!, perfil).catch(() => "");
  // O nome é texto do usuário: no HTML vai escapado e sem links; no texto puro
  // (e-mail multipart, WhatsApp), só sem links.
  const nomeHtml = textoEmail(nome, 40);
  const nomeTexto = textoPlano(nome, 40);

  // PUSH em PARALELO ao e-mail: dispara já, sem await aqui (não atrasa nada). A MATRIZ decide (Prompt 44): evento sem
  // canal push nunca vai; no silêncio, só segurança e prazo do dia; o resto espera as 7h (push_adiados).
  // Conteúdo GENÉRICO (só o evento + link) — nunca contato, sobrenome ou valores.
  const pushPromise = params.userId && !params.semPush
    ? comLimite(
        processarPush({
          userId: params.userId,
          event: params.event,
          title: tpl.subject,
          // Sem nome nem contato; com a decisão, o texto dela (valor só para quem é parte).
          body: (params.decisao && textoDaDecisao(params.event, params.decisao, new Date())) || tpl.body(),
          // E1368 (portas internas): o push nunca abre uma página de serviços escondida pela flag (cai no painel).
          url: urlInterna(hrefDaPorta(params.pushUrl) ?? undefined),
          prazoHoje: params.prazoHoje,
          conversationId: params.conversationId,
          remetenteNome: params.remetenteNome,
        })
      )
    : null;

  // E444: o aviso no sino do site, do MESMO evento (fonte única), em paralelo. Título do catálogo, nunca texto do usuário.
  // E482: a mensagem nova diz no sino quem escreveu e traz a prévia (o imóvel entra pelo gravarAviso).
  const mensagem = params.event === "new_message" ? avisoDeMensagem({ remetente: params.remetenteNome, previa: params.previaAviso }) : null;
  const avisoPromise =
    // E550: só eventos com a central na matriz (o "só e-mail" não vira aviso), com o imóvel no título.
    params.userId && !params.interno && !EVENTOS_INTERNOS.has(params.event) && eventoTemCentral(params.event)
      ? comLimite(gravarAviso({ usuarioId: params.userId, evento: params.event, papel: params.papelAviso, url: params.pushUrl ?? base.path, refId: params.refId, prioridade: params.prioridadeAviso, titulo: params.tituloAviso ?? mensagem?.titulo, texto: params.textoAviso ?? mensagem?.texto, imovelId: params.imovelId }))
      : null;

  if (emailCortado) result.emailCortado = true;
  else if (params.email) {
    try {
      const interno = !!params.interno || EVENTOS_INTERNOS.has(params.event);
      const destaque = interno ? null : await destaqueDoEmail(params.imovelId, params.parceiroId).catch(() => null);
      // Mesma montagem do teste de auditoria (montar-email.ts): assunto com a marca, imagem do tema, um botão.
      const m = montarNotificacao({
        siteUrl: SITE_URL,
        event: params.event,
        nomeHtml,
        nomeTexto,
        subject: tpl.subject,
        body: tpl.body,
        ctaLabel: tpl.cta,
        pushUrl: params.pushUrl,
        detailsHtml: params.detailsHtml,
        detailsText: params.detailsText,
        destaque,
        // Só depois que a versão do app com links diretos estiver nas lojas.
        outro: process.env.APP_LINKS_ATIVO === "on" ? "Se você tem o app Viva Nomads, ele abre direto no app." : undefined,
      });
      const r = await sendEmail({
        to: params.email,
        subject: interno ? m.titulo : m.assunto,
        html: m.html,
        text: m.text,
        interno,
        imagem: m.imagem,
        // Aviso de rotina ganha o "Gerenciar avisos" no cabeçalho; segurança e documentos, não.
        ...(SEM_GERENCIAR_AVISOS.has(params.event) || interno ? {} : { gerenciarAvisosUrl: `${SITE_URL}/dashboard/notificacoes` }),
        ...(params.descadastroUmCliqueUrl && !interno ? { descadastroUmCliqueUrl: params.descadastroUmCliqueUrl } : {}),
        // A caixa de e-mails de teste é gravada dentro do sendEmail (uma vez só, depois do envio aceito).
        evento: params.event,
        usuarioId: params.userId,
      });
      result.email = r.demo ? "demo" : !r.error;
      // Prompt 44 (item 3): e-mail que não saiu vira alerta operacional (1 por hora, só push e central).
      if (r.error && params.event !== "alerta_email_falhou") {
        void import("./alertas-operacionais").then((m) => m.alertarFalhaDeEmail()).catch(() => null);
      }
    } catch {
      result.email = false;
    }
  }

  if (params.phone) {
    try {
      const message = tpl.body(nomeTexto) + (params.detailsText ? `\n\n${params.detailsText}` : "");
      const r = await sendWhatsapp({ phone: params.phone, message });
      result.whatsapp = r.demo ? "demo" : r.ok;
    } catch {
      result.whatsapp = false;
    }
  }

  if (avisoPromise) await avisoPromise;

  if (pushPromise) {
    const pr = await pushPromise; // já estava rodando em paralelo
    if (pr && "sent" in pr) result.push = pr.sent > 0;
    else result.push = false;
  }

  return result;
}
