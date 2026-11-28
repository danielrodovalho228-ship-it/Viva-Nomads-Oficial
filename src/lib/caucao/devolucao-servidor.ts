import "server-only";
/*
  E1248 PR 1 — a máquina da devolução da caução, no SERVIDOR (ESPEC-E1248 v11, secções 2.2, 2.3, 2.7 e 8.2; ORDEM-DUET
  1355). Lido pelas ações (documentos-actions.ts, devolucao-caucao-actions.ts) e pela rotina de hora a hora
  (/api/cron/devolucao-caucao):
   - a confirmação por falta de resposta, condicional como a do morador: ganha quem mudou a linha; a hora gravada é
     SEMPRE a do fim do prazo anunciado (ORDEM-1325), nunca a da passagem da rotina nem a da resposta tardia;
   - os dois lembretes das últimas 24 horas (o do morador e o do anexo), uma vez só cada um;
   - os envios dos sete eventos próprios, com o texto do coordenador no aviso e o contrato como referência.
  Um acerto sem a hora do aviso NUNCA confirma por falta de resposta (M4). A máquina corre sem chave (decisão 2); só a
  escrita nos prazos, no PR 2, fica atrás da chave.
*/
import { notify } from "@/lib/notifications";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import type { NotificationEvent } from "@/lib/notifications/eventos-email";
import type { PapelAviso } from "@/lib/notifications/avisos";
import { emitirTermoDevolucaoComRegistro } from "@/lib/fiscal/emitir";
import { gravarDevolucaoNosPrazos } from "./devolucao-nos-prazos";
import { avisarEquipe, avisarUsuario, type ChamadoResumo } from "@/lib/atendimento/servidor";
import { classificar } from "@/lib/atendimento/classificar";
import { prioridadeAcima } from "@/lib/atendimento/autonomo";
import { calcularPrazos, mensagemPrazo, type Prioridade } from "@/config/atendimento";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import {
  NOTA_DA_FASE_PARA_A_EQUIPE,
  brl,
  dataHoraCompleta,
  diaBRT,
  diaDaData,
  documentoDoMeio,
  fimDoPrazoDoAnexo,
  horaAnunciada,
  textoAvisoDoRegistro,
  PRAZO_HORAS,
  LEMBRETE_HORAS,
  fimDoPrazoDeResposta,
  prazoDeRespostaTerminou,
  naJanelaDoLembrete,
  naJanelaDoLembreteDoAnexo,
  textoFimDoPrazoAoMorador,
  textoFimDoPrazoAoDono,
  textoLembrete,
  textoLembreteDoAnexo,
} from "./devolucao-maquina";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = { from: (t: string) => any; auth?: { admin?: { getUserById?: (id: string) => Promise<{ data: { user: { email?: string | null } | null } }> } } };

const H = 3_600_000;

/** As colunas que a máquina lê do acerto. */
export const COLUNAS_DO_ACERTO =
  "id, contrato_id, tipo, status, caucao_total, valor_devolvido, data_devolucao, meio, created_at, confirmado_em, aviso_em, lembrete_em, confirmacao_via, contestacao_motivo, contestado_em, chamado_id, central_decisao, central_decidido_em, central_motivo, comprovante_path, comprovante_pedido_em, comprovante_anexado_em, comprovante_lembrete_em";

export type Acerto = {
  id: string;
  contrato_id: string;
  tipo: string;
  status: string;
  caucao_total: number | string;
  valor_devolvido: number | string | null;
  data_devolucao: string | null;
  meio: string | null;
  created_at: string;
  confirmado_em: string | null;
  aviso_em: string | null;
  lembrete_em: string | null;
  confirmacao_via: string | null;
  contestacao_motivo: string | null;
  contestado_em: string | null;
  chamado_id: string | null;
  central_decisao: string | null;
  central_decidido_em: string | null;
  central_motivo: string | null;
  comprovante_path: string | null;
  comprovante_pedido_em: string | null;
  comprovante_anexado_em: string | null;
  comprovante_lembrete_em: string | null;
};

/** A contestação recente é da própria ação: a rotina só abre o chamado que ficou sem ele há mais disto. */
export const ESPERA_DA_ACAO_MIN = 10;

/**
 * O retrato dos avisos pendentes desta pessoa, deste evento e deste contrato (id → criado_em). Comparar o de antes com o
 * de depois do envio prova o aviso gravado ou renovado sem depender do relógio do banco (Lab da 7bddfdef0). Leitura
 * que falha: null (nenhuma prova).
 */
export async function retratoDoSino(admin: Admin, p: { usuarioId: string; evento: NotificationEvent; refId: string }): Promise<Map<string, string> | null> {
  const { data, error } = await admin.from("avisos").select("id, criado_em").eq("usuario_id", p.usuarioId).eq("evento", p.evento).eq("ref_id", p.refId).is("resolvido_em", null);
  if (error) return null;
  return new Map(((data ?? []) as { id: string; criado_em: string }[]).map((a) => [a.id, String(a.criado_em)]));
}

/** O sino ganhou um aviso, ou renovou um (o criado_em mudou), entre os dois retratos. */
export const sinoMudou = (antes: Map<string, string> | null, depois: Map<string, string> | null) => !!antes && !!depois && [...depois].some(([id, criado]) => antes.get(id) !== criado);

/**
 * O aviso do registro ao morador (2.2). A hora grava-se só com o morador lido e com PROVA de envio — um canal que
 * entregou, ou o aviso gravado no sino (ORDEM-DUET 1361; o notify real nunca lança) — e só onde ela está vazia (update
 * … where aviso_em is null): o relógio dos 5 dias começa nesse envio. Sem prova, a hora fica vazia e a rotina tenta de
 * novo; um acerto sem ela nunca confirma por falta de resposta.
 */
export async function enviarAvisoDoRegistro(admin: Admin, a: Pick<Acerto, "id" | "contrato_id" | "valor_devolvido" | "data_devolucao">, agora: Date = new Date()): Promise<boolean> {
  const partes = await partesDoContrato(admin, a.contrato_id);
  if (!partes?.morador || !a.data_devolucao) return false;
  const chave = { usuarioId: partes.morador, evento: "caucao_devolucao_registrada" as const, refId: a.contrato_id };
  const antes = await retratoDoSino(admin, chave);
  const r = await enviar(admin, {
    evento: "caucao_devolucao_registrada",
    userId: partes.morador,
    papel: "morador",
    contratoId: a.contrato_id,
    url: URL_DO_MORADOR,
    texto: textoAvisoDoRegistro({ valor: valorDoAcerto(a), dataDevolucao: a.data_devolucao }),
    cta: "Confirmar ou contestar",
  });
  const avisado = algumCanalEntregou(r) || sinoMudou(antes, await retratoDoSino(admin, chave));
  if (!avisado) return false;
  const { data: mudou } = await admin.from("caucao_acertos").update({ aviso_em: agora.toISOString() }).eq("id", a.id).eq("status", "aguardando_confirmacao").is("aviso_em", null).select("id");
  return !!mudou?.length;
}

/** O que o chamado da contestação leva (2.4): o valor, o motivo, as datas, o pedido do comprovante e a nota da fase. */
export function mensagemDaContestacao(a: Pick<Acerto, "contrato_id" | "valor_devolvido" | "created_at" | "data_devolucao" | "meio" | "comprovante_path">, p: { motivo: string; contestadoEm: string | Date; pedidoEm: string | Date | null }): { assunto: string; mensagem: string } {
  const contrato = numeroPublicoContrato(a.contrato_id);
  const linhas = [
    `Contestação da devolução da caução de ${brl(valorDoAcerto(a))} (contrato ${contrato}).`,
    `Registrada pelo proprietário em ${diaBRT(a.created_at)}; devolvida em ${a.data_devolucao ? diaDaData(a.data_devolucao) : "data não informada"}, por ${a.meio ?? "meio não informado"}; contestada em ${dataHoraCompleta(new Date(p.contestadoEm))}.`,
    `Motivo do morador: ${p.motivo}`,
    p.pedidoEm ? `A equipe pediu ao proprietário o ${documentoDoMeio(a.meio)}; o prazo do anexo termina em ${horaAnunciada(fimDoPrazoDoAnexo(p.pedidoEm))}.` : "O proprietário já anexou o comprovante.",
    NOTA_DA_FASE_PARA_A_EQUIPE,
  ];
  return { assunto: `Contestação da devolução da caução (${contrato})`, mensagem: linhas.join("\n") };
}

/** De quando conta o prazo da decisão: do fim do prazo do anexo, com o pedido em aberto; do anexo, com ele; ou null. */
export function prazoDaDecisaoDesde(a: Pick<Acerto, "comprovante_pedido_em" | "comprovante_anexado_em">): Date | null {
  if (a.comprovante_pedido_em && !a.comprovante_anexado_em) return fimDoPrazoDoAnexo(a.comprovante_pedido_em);
  if (a.comprovante_pedido_em && a.comprovante_anexado_em) return new Date(a.comprovante_anexado_em);
  return null;
}

/**
 * Liga o chamado ao acerto (ORDEM-DUET 1363, o ponto B do coordenador), na ordem que não perde a disputa:
 *  1. a nota do SISTEMA que diz qual acerto é, PRIMEIRO, com o erro conferido — se ela falha, nada se liga: a linha da
 *     Central continua à vista e a rotina tenta na hora seguinte;
 *  2. o chamado_id, sem duplicar (update … where chamado_id is null);
 *  3. se outro chamado já estava ligado, este chegou tarde: é fechado, com uma nota interna que diz onde está a
 *     contestação (ninguém responde ao morador por ele). A decisão exige acerto.chamado_id = chamado.id, por isso a
 *     nota que ficou nele nunca decide nada.
 * Depois, o prazo da decisão. Devolve true só quando este chamado ficou ligado.
 */
export async function ligarChamadoAoAcerto(admin: Admin, a: Pick<Acerto, "id" | "comprovante_pedido_em" | "comprovante_anexado_em">, ch: { id: string; prioridade?: string | null }): Promise<boolean> {
  const { error: erroNota } = await admin.from("chamado_mensagens").insert({ chamado_id: ch.id, autor: "sistema", interno: true, corpo: `[devolucao] acerto=${a.id}` });
  if (erroNota) {
    console.error("[devolucao-caucao] a nota do acerto não foi gravada; nada se liga, a rotina tenta de novo:", a.id, ch.id);
    return false;
  }
  const { data: mudou, error: erroLigar } = await admin.from("caucao_acertos").update({ chamado_id: ch.id }).eq("id", a.id).is("chamado_id", null).select("id");
  if (erroLigar) return false;
  if (!mudou?.length) {
    await fecharChamadoQueChegouTarde(admin, a.id, ch.id);
    return false;
  }
  const desde = prazoDaDecisaoDesde(a);
  if (desde) await admin.from("chamados").update({ prazo_resolucao: calcularPrazos(((ch.prioridade as Prioridade) ?? "p2"), desde).resolucao.toISOString() }).eq("id", ch.id);
  return true;
}

/** O chamado que chegou tarde: fechado, com a nota interna do sistema que diz em que chamado está a contestação. */
async function fecharChamadoQueChegouTarde(admin: Admin, acertoId: string, chamadoId: string): Promise<void> {
  const { data: ac } = await admin.from("caucao_acertos").select("chamado_id").eq("id", acertoId).maybeSingle();
  const ligado = (ac?.chamado_id as string | null) ?? null;
  const { data: outro } = ligado ? await admin.from("chamados").select("numero_publico").eq("id", ligado).maybeSingle() : { data: null };
  const numero = (outro?.numero_publico as string | null) ?? "já aberto";
  await admin.from("chamado_mensagens").insert({ chamado_id: chamadoId, autor: "sistema", interno: true, corpo: `aberto em duplicado; a contestação está no chamado ${numero}` });
  const agora = new Date().toISOString();
  await admin.from("chamados").update({ status: "encerrado", encerrado_em: agora, atualizado_em: agora }).eq("id", chamadoId);
  await admin.from("chamado_eventos").insert({ chamado_id: chamadoId, ator_tipo: "sistema", ator_id: null, acao: "encerrado", para: "encerrado", detalhe: `duplicado da contestação da devolução (${numero})` });
}

/**
 * ORDEM-DUET 1359 (correção 2): a rotina abre o chamado da contestação que ficou sem ele — no nome do morador, na fila
 * da caução, com o contrato no contexto e "falar com uma pessoa", como a ação (sem a sessão, que a rotina não tem).
 */
export async function abrirChamadoPeloServidor(admin: Admin, p: { usuarioId: string; contratoId: string; assunto: string; mensagem: string }, agora: Date = new Date()): Promise<{ id: string; prioridade: string } | null> {
  const base = classificar("caucao", p.mensagem);
  const prioridade = prioridadeAcima(base.prioridade);
  const prazos = calcularPrazos(prioridade, agora);
  const { data: ch, error } = await admin
    .from("chamados")
    .insert({
      usuario_id: p.usuarioId,
      tipo: base.tipo,
      categoria: "caucao",
      prioridade,
      canal: "site",
      assunto: p.assunto.slice(0, 140),
      contexto_tipo: "contrato",
      contexto_id: p.contratoId,
      responsavel_tipo: "humano",
      // O padrão do banco (0073); o gatilho da 0135 liga-o para as contas de teste.
      simulacao: false,
      prazo_primeira_resposta: prazos.primeiraResposta.toISOString(),
      prazo_resolucao: prazos.resolucao.toISOString(),
    })
    .select("id, numero_publico, assunto, prioridade, usuario_id")
    .single();
  if (error || !ch) return null;
  const aviso = mensagemPrazo(prioridade);
  await admin.from("chamado_mensagens").insert([
    { chamado_id: ch.id, autor: "usuario", autor_id: p.usuarioId, corpo: p.mensagem.slice(0, 4000) },
    { chamado_id: ch.id, autor: "sistema", corpo: aviso },
  ]);
  await admin.from("chamado_eventos").insert({ chamado_id: ch.id, ator_tipo: "sistema", ator_id: null, acao: "aberto", para: prioridade, detalhe: "caucao · aberto pela rotina da devolução" });
  await admin.from("chamado_eventos").insert({ chamado_id: ch.id, ator_tipo: "sistema", ator_id: null, acao: "pediu_humano", para: prioridade, detalhe: "contestação da devolução da caução" });
  const resumo = { ...(ch as object), prioridade } as ChamadoResumo;
  await avisarUsuario(resumo, "chamado_aberto").catch(() => undefined);
  await avisarEquipe(resumo, "novo chamado · Caução · contestação da devolução").catch(() => undefined);
  return { id: ch.id as string, prioridade };
}

/** Os estados de um chamado ainda aberto (a fila do atendimento). */
const CHAMADO_ABERTO = ["aberto", "aguardando_usuario", "aguardando_aprovacao", "em_andamento"];

/** A folga entre o relógio do banco (criado_em) e o da aplicação (contestado_em). */
const FOLGA_DO_RELOGIO_MS = 60_000;

/**
 * ORDEM-DUET 1368 (a condição do coordenador): o chamado do próprio morador para esta contestação, por uma busca
 * ESTRITA — é dele, com o contexto neste contrato e na fila da caução; não está encerrado nem resolvido; não está ligado
 * a outro acerto; e foi criado a partir de contestado_em (1 minuto de folga) ou já tem a nota deste acerto.
 * Exatamente um candidato → esse. Nenhum, mais de um, ou leitura que falha → null (abre-se um novo; na dúvida, não se
 * adivinha).
 */
export async function chamadoAbertoDoMorador(admin: Admin, p: { usuarioId: string; contratoId: string; acertoId: string; contestadoEm: string }): Promise<{ id: string; prioridade: string | null } | null> {
  const { data, error } = await admin
    .from("chamados")
    .select("id, prioridade, criado_em")
    .eq("usuario_id", p.usuarioId)
    .eq("contexto_tipo", "contrato")
    .eq("contexto_id", p.contratoId)
    .eq("categoria", "caucao")
    .in("status", CHAMADO_ABERTO);
  if (error) return null;
  const abertos = (data ?? []) as { id: string; prioridade: string | null; criado_em: string | null }[];
  if (!abertos.length) return null;
  const ids = abertos.map((c) => c.id);
  const [{ data: ligados, error: e1 }, { data: notas, error: e2 }] = await Promise.all([
    admin.from("caucao_acertos").select("chamado_id").in("chamado_id", ids),
    admin.from("chamado_mensagens").select("chamado_id, corpo").in("chamado_id", ids).eq("autor", "sistema").eq("interno", true),
  ]);
  // ORDEM-DUET 1374 (S13): sem as notas ou os ligados, não se sabe se o chamado já é de outro acerto — abre-se um novo.
  if (e1 || e2) return null;
  const usados = new Set(((ligados ?? []) as { chamado_id: string }[]).map((l) => l.chamado_id));
  const nota = `[devolucao] acerto=${p.acertoId}`;
  const lidas = ((notas ?? []) as { chamado_id: string; corpo: string }[]).map((n) => ({ chamado: n.chamado_id, corpo: String(n.corpo ?? "").trim() }));
  const comANota = new Set(lidas.filter((n) => n.corpo === nota).map((n) => n.chamado));
  // ORDEM-DUET 1374 (S11): um chamado com a nota de OUTRO acerto é desse — nunca candidato deste, seja qual for a data.
  const deOutroAcerto = new Set(lidas.filter((n) => n.corpo.startsWith("[devolucao] acerto=") && n.corpo !== nota).map((n) => n.chamado));
  const desde = Date.parse(p.contestadoEm) - FOLGA_DO_RELOGIO_MS;
  const candidatos = abertos.filter((c) => !usados.has(c.id) && !deOutroAcerto.has(c.id) && (comANota.has(c.id) || (c.criado_em != null && Date.parse(c.criado_em) >= desde)));
  return candidatos.length === 1 ? { id: candidatos[0].id, prioridade: candidatos[0].prioridade } : null;
}

/** As contestações da devolução sem chamado e sem decisão (a Central mostra-as pela linha calculada). */
export async function contestacoesSemChamado(admin: Admin): Promise<(Acerto & { dono: string | null })[]> {
  const { data, error } = await admin
    .from("caucao_acertos")
    .select(COLUNAS_DO_ACERTO)
    .eq("status", "desconto_contestado")
    .not("contestado_em", "is", null)
    .is("chamado_id", null)
    .is("central_decisao", null);
  if (error) throw new Error("Não foi possível ler as contestações sem chamado.");
  const out: (Acerto & { dono: string | null })[] = [];
  for (const a of (data ?? []) as Acerto[]) out.push({ ...a, dono: (await partesDoContrato(admin, a.contrato_id))?.dono ?? null });
  return out;
}

/** O estado confirmado pelo tipo do acerto: a parcial segue a mesma tabela da total (M14). */
export const statusConfirmado = (tipo: string) => (tipo === "devolucao_integral" ? "devolvida_integral" : "desconto_confirmado");

export { disputaAberta } from "./devolucao-maquina";
// E1247 PR 3: os endereços vivem na fonte pura (a rotina dos prazos lê os mesmos, ORDEM-DUET 1372, decisão 1).
export { URL_DO_MORADOR, urlDoDono } from "./devolucao-maquina";
import { URL_DO_MORADOR, urlDoDono } from "./devolucao-maquina";

export const valorDoAcerto = (a: Pick<Acerto, "valor_devolvido">) => Number(a.valor_devolvido ?? 0);

/** Os avisos do morador que saem quando ele responde, ou quando a falta de resposta confirma. */
export const AVISOS_DO_MORADOR: NotificationEvent[] = ["caucao_devolucao_registrada", "caucao_devolucao_lembrete"];
/** Os avisos do dono que saem na decisão da Central (o pedido e o lembrete do anexo saem também no anexo). */
export const AVISOS_DO_DONO_NA_DISPUTA: NotificationEvent[] = ["caucao_devolucao_contestada", "caucao_comprovante_pedido", "caucao_comprovante_lembrete"];

/** As duas partes do contrato (o dono é o do imóvel). */
export async function partesDoContrato(admin: Admin, contratoId: string): Promise<{ dono: string | null; morador: string | null; status: string | null } | null> {
  const { data: c, error } = await admin.from("contratos").select("id, status, tenant_id, properties!inner(owner_id)").eq("id", contratoId).maybeSingle();
  if (error || !c) return null;
  return { dono: (c.properties as { owner_id: string | null } | null)?.owner_id ?? null, morador: (c.tenant_id as string | null) ?? null, status: (c.status as string | null) ?? null };
}

/** O resultado de um envio: o de cada canal (true, false, ou "demo" no laboratório). Sem destinatário, null. */
export type ResultadoDoEnvio = { email?: boolean | "demo"; whatsapp?: boolean | "demo"; push?: boolean | "demo" } | null;

/** Algum canal entregou (ou o laboratório simulou a entrega)? */
export const algumCanalEntregou = (r: ResultadoDoEnvio) => !!r && [r.email, r.whatsapp, r.push].some((v) => v === true || v === "demo");

/**
 * Um envio da máquina: o aviso leva o texto do coordenador e o contrato como referência; o e-mail leva o mesmo texto.
 * Devolve o resultado do notify, que NUNCA lança (ORDEM-DUET 1361): quem precisa de saber se o aviso saiu lê-o.
 */
export async function enviar(
  admin: Admin,
  p: { evento: NotificationEvent; userId: string | null; papel: PapelAviso; contratoId: string; url: string; texto: string; cta?: string },
): Promise<ResultadoDoEnvio> {
  if (!p.userId) return null;
  const u = await admin.auth?.admin?.getUserById?.(p.userId).catch(() => null);
  return await notify({
    event: p.evento,
    email: u?.data?.user?.email ?? undefined,
    userId: p.userId,
    papelAviso: p.papel,
    refId: p.contratoId,
    pushUrl: p.url,
    textoAviso: p.texto,
    body: (n?: string) => `Olá${n ? " " + n : ""}. ${p.texto}`,
    ...(p.cta ? { ctaLabel: p.cta } : {}),
  });
}

/** O envio que nunca derruba quem chama (os avisos depois de uma gravação que já deu certo). */
export async function enviarSemFalhar(admin: Admin, p: Parameters<typeof enviar>[1]): Promise<void> {
  try {
    await enviar(admin, p);
  } catch (e) {
    console.error("[devolucao-caucao] o envio falhou:", p.evento, e instanceof Error ? e.message : e);
  }
}

export async function lerAcerto(admin: Admin, id: string): Promise<{ acerto: Acerto | null; erro: boolean }> {
  const { data, error } = await admin.from("caucao_acertos").select(COLUNAS_DO_ACERTO).eq("id", id).maybeSingle();
  return { acerto: (data as Acerto | null) ?? null, erro: !!error };
}

/**
 * A confirmação por falta de resposta (2.3): só um acerto à espera, com a hora do aviso, e com o prazo terminado em
 * `agora`. A gravação é condicional (o morador pode responder no mesmo instante: ganha quem mudou a linha) e a hora
 * gravada é a do FIM do prazo. Devolve true quando foi esta chamada que confirmou.
 */
export async function confirmarPorFaltaDeResposta(admin: Admin, acertoId: string, agora: Date = new Date()): Promise<boolean> {
  const { acerto: a } = await lerAcerto(admin, acertoId);
  if (!a || a.status !== "aguardando_confirmacao" || !a.aviso_em) return false;
  if (!prazoDeRespostaTerminou(a.aviso_em, agora)) return false;
  const fim = fimDoPrazoDeResposta(a.aviso_em).toISOString();
  const { data: mudou, error } = await admin
    .from("caucao_acertos")
    .update({ status: statusConfirmado(a.tipo), confirmado_em: fim, confirmacao_via: "falta_de_resposta" })
    .eq("id", a.id)
    .eq("status", "aguardando_confirmacao")
    .select("id");
  if (error || !mudou?.length) return false;
  // E1248 PR 2: a devolução chega aos prazos com a hora do fim do prazo — pela rotina e pela resposta tardia (T2).
  await gravarDevolucaoNosPrazos(admin, { contratoId: a.contrato_id, devolvidaEm: fim });
  try {
    await emitirTermoDevolucaoComRegistro(a.id);
  } catch (e) {
    console.error("[devolucao-caucao] o termo não saiu:", e instanceof Error ? e.message : e);
  }
  const partes = await partesDoContrato(admin, a.contrato_id);
  const valor = valorDoAcerto(a);
  await resolverAvisosDaReferencia(admin, { eventos: AVISOS_DO_MORADOR, refId: a.contrato_id, usuarioId: partes?.morador ?? null }).catch(() => undefined);
  if (partes) {
    await enviarSemFalhar(admin, { evento: "caucao_devolucao_sem_resposta", userId: partes.morador, papel: "morador", contratoId: a.contrato_id, url: URL_DO_MORADOR, texto: textoFimDoPrazoAoMorador({ valor, registradoEm: a.created_at }), cta: "Ver a caução" });
    await enviarSemFalhar(admin, { evento: "caucao_devolucao_sem_resposta", userId: partes.dono, papel: "dono", contratoId: a.contrato_id, url: urlDoDono(a.contrato_id), texto: textoFimDoPrazoAoDono({ valor }), cta: "Ver a caução" });
  }
  return true;
}

/**
 * A rotina de hora a hora (decidido, ORDENS 1322 e 1325): a falta de resposta, o lembrete do morador e o lembrete do
 * anexo. Correr duas vezes dá o mesmo (M5): cada passo grava antes de enviar, com a condição de a linha não ter mudado.
 */
export async function rodarDevolucaoCaucao(admin: Admin, agora: Date = new Date()): Promise<{ confirmados: number; lembretes: number; lembretesDoAnexo: number; avisosReenviados: number; chamadosAbertos: number }> {
  const r = { confirmados: 0, lembretes: 0, lembretesDoAnexo: 0, avisosReenviados: 0, chamadosAbertos: 0 };
  // 0. ORDEM-DUET 1359 (correção 1): o aviso do registro que falhou volta a ser enviado; a hora grava-se só no envio que
  // dá certo. Sem ela, o acerto nunca confirma por falta de resposta (o passo 1 não o lê).
  const { data: semAviso } = await admin.from("caucao_acertos").select(COLUNAS_DO_ACERTO).eq("status", "aguardando_confirmacao").is("aviso_em", null);
  for (const a of (semAviso ?? []) as Acerto[]) {
    try {
      if (await enviarAvisoDoRegistro(admin, a, agora)) r.avisosReenviados++;
    } catch (e) {
      console.error("[devolucao-caucao] o aviso do registro falhou outra vez:", a.id, e instanceof Error ? e.message : e);
    }
  }
  // E1261 PR 1: o passo do parecer — o lembrete ao dono e o aviso dos descontos que falhou (a chave vive dentro dele).
  try {
    await (await import("./parecer-servidor")).passoDoParecer(admin, agora);
  } catch (e) {
    console.error("[caucao-parecer] o passo do parecer falhou:", e instanceof Error ? e.message : e);
  }
  // 1. A falta de resposta: o aviso saiu há 5 vezes 24 horas ou mais.
  const limite = new Date(agora.getTime() - PRAZO_HORAS * H).toISOString();
  const { data: vencidos } = await admin.from("caucao_acertos").select("id").eq("status", "aguardando_confirmacao").not("aviso_em", "is", null).lte("aviso_em", limite);
  for (const v of (vencidos ?? []) as { id: string }[]) if (await confirmarPorFaltaDeResposta(admin, v.id, agora)) r.confirmados++;

  // 2. O lembrete do morador, nas últimas 24 horas (texto 5, crítico), uma vez só.
  const desde = new Date(agora.getTime() - (PRAZO_HORAS - LEMBRETE_HORAS) * H).toISOString();
  const { data: aLembrar } = await admin.from("caucao_acertos").select(COLUNAS_DO_ACERTO).eq("status", "aguardando_confirmacao").not("aviso_em", "is", null).is("lembrete_em", null).lte("aviso_em", desde);
  for (const a of (aLembrar ?? []) as Acerto[]) {
    if (!a.aviso_em || !naJanelaDoLembrete(a.aviso_em, agora)) continue;
    const { data: mudou } = await admin.from("caucao_acertos").update({ lembrete_em: agora.toISOString() }).eq("id", a.id).eq("status", "aguardando_confirmacao").is("lembrete_em", null).select("id");
    if (!mudou?.length) continue;
    const partes = await partesDoContrato(admin, a.contrato_id);
    await enviarSemFalhar(admin, { evento: "caucao_devolucao_lembrete", userId: partes?.morador ?? null, papel: "morador", contratoId: a.contrato_id, url: URL_DO_MORADOR, texto: textoLembrete({ valor: valorDoAcerto(a), avisoEm: a.aviso_em }), cta: "Confirmar ou contestar" });
    r.lembretes++;
  }

  // 3. O lembrete do anexo, nas últimas 24 horas do prazo do pedido, sem comprovante e sem decisão (crítico), uma vez só.
  const { data: semAnexo } = await admin
    .from("caucao_acertos")
    .select(COLUNAS_DO_ACERTO)
    .eq("status", "desconto_contestado")
    .not("comprovante_pedido_em", "is", null)
    .is("comprovante_anexado_em", null)
    .is("central_decisao", null)
    .is("comprovante_lembrete_em", null)
    .lte("comprovante_pedido_em", desde);
  for (const a of (semAnexo ?? []) as Acerto[]) {
    if (!a.comprovante_pedido_em || !naJanelaDoLembreteDoAnexo(a.comprovante_pedido_em, agora)) continue;
    const { data: mudou } = await admin
      .from("caucao_acertos")
      .update({ comprovante_lembrete_em: agora.toISOString() })
      .eq("id", a.id)
      .is("comprovante_lembrete_em", null)
      .is("comprovante_anexado_em", null)
      .is("central_decisao", null)
      .select("id");
    if (!mudou?.length) continue;
    const partes = await partesDoContrato(admin, a.contrato_id);
    await enviarSemFalhar(admin, { evento: "caucao_comprovante_lembrete", userId: partes?.dono ?? null, papel: "dono", contratoId: a.contrato_id, url: urlDoDono(a.contrato_id), texto: textoLembreteDoAnexo({ meio: a.meio, valor: valorDoAcerto(a), pedidoEm: a.comprovante_pedido_em }), cta: "Anexar o comprovante" });
    r.lembretesDoAnexo++;
  }

  // 4. ORDEM-DUET 1359 (correção 2): a contestação que ficou sem chamado ganha-o aqui (sem duplicar). A contestação dos
  // últimos minutos é da própria ação, que pode estar a abri-lo: espera.
  const antesDe = new Date(agora.getTime() - ESPERA_DA_ACAO_MIN * 60_000).toISOString();
  const { data: semChamado } = await admin
    .from("caucao_acertos")
    .select(COLUNAS_DO_ACERTO)
    .eq("status", "desconto_contestado")
    .not("contestado_em", "is", null)
    .is("chamado_id", null)
    .is("central_decisao", null)
    // Estritamente antes da marca dos 10 minutos (ORDEM-DUET 1365, N9): à marca exata, ainda não.
    .lt("contestado_em", antesDe);
  for (const a of (semChamado ?? []) as Acerto[]) {
    const partes = await partesDoContrato(admin, a.contrato_id);
    if (!partes?.morador || !a.contestado_em) continue;
    const { assunto, mensagem } = mensagemDaContestacao(a, { motivo: a.contestacao_motivo ?? "(sem motivo gravado)", contestadoEm: a.contestado_em, pedidoEm: a.comprovante_anexado_em ? null : a.comprovante_pedido_em });
    // ORDEM-DUET 1367 (Dúvida 9) e 1368 (a condição do coordenador): o chamado que o morador abriu na ação, e que ficou
    // sem ligação (a nota falhou), é o desta contestação — liga-se esse, se for o único candidato; senão abre-se um novo.
    const doMorador = await chamadoAbertoDoMorador(admin, { usuarioId: partes.morador, contratoId: a.contrato_id, acertoId: a.id, contestadoEm: a.contestado_em });
    if (doMorador) {
      if (await ligarChamadoAoAcerto(admin, a, doMorador)) r.chamadosAbertos++;
      continue;
    }
    const ch = await abrirChamadoPeloServidor(admin, { usuarioId: partes.morador, contratoId: a.contrato_id, assunto, mensagem }, agora).catch(() => null);
    if (!ch) continue;
    if (await ligarChamadoAoAcerto(admin, a, ch)) r.chamadosAbertos++;
    else console.error("[devolucao-caucao] o chamado aberto pela rotina chegou tarde: o acerto já tinha outro:", a.id, ch.id);
  }
  return r;
}
