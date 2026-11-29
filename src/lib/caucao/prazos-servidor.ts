import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notify } from "@/lib/notifications";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { ASSUNTOS } from "@/lib/notifications/assuntos";
import { EVENTO_DA_ROTINA, avisoDaRotina } from "@/lib/notifications/avisos-rotinas-contrato";
import { URL_DO_MORADOR, urlDoDono } from "./devolucao-maquina";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { contratoDoRegimeAntigo, contratoTemCaucao, diasDeSuspensao, estadoDosPrazos, pendenciaPeloAcerto, prazosDaSaida, saidaDoContrato, type ItemDesconto } from "./prazos";
import { caucaoRecebida, diaDoCorte, fecharSeJaDevolvido, gravarDevolucaoNosPrazos, valorDaCaucaoRecebida } from "./devolucao-nos-prazos";
import { ASSUNTOS_DO_PARECER, diaDoParecer, textoAvisoSaida, textoLiberacaoSemDesconto, textoLiberacaoSilencio } from "./parecer";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import { textoLiberacaoRetirados } from "./resposta";
import { intervalosDaDisputaDoDesconto } from "./disputa";
import { devidoAgora, totalConfirmado } from "./devolucao-nos-itens";
import { passoDaDisputa } from "./disputa-servidor";
import { algumCanalEntregou, retratoDoSino, sinoMudou, type ResultadoDoEnvio } from "./prova-de-envio";

/** E1261 PR 1: os avisos do parecer que o dono recebe antes de o dar (o 1 e o lembrete); saem com o parecer ou o fim do prazo. */
export const AVISOS_DO_PARECER_AO_DONO = ["caucao_parecer_pedido", "caucao_parecer_lembrete"] as const;
/** E1261 PR 2: os avisos da resposta que o morador recebe antes de responder (o 5 e o lembrete); saem com o envio, o fim da janela ou todos os itens retirados. */
export const AVISOS_DA_RESPOSTA_AO_MORADOR = ["caucao_descontos_pedidos", "caucao_resposta_lembrete"] as const;

/** A marca da conferência de ENTRADA de um contrato (o regime dos itens lê-a). Leitura falhou ou sem conferência: nenhuma. */
export async function marcaDaConferenciaDeEntrada(admin: SupabaseClient, contratoId: string): Promise<string | null> {
  const { data, error } = await admin.from("conferencias").select("aviso_foto_em").eq("contrato_id", contratoId).eq("tipo", "entrada").maybeSingle();
  return error ? null : ((data as { aviso_foto_em?: string | null } | null)?.aviso_foto_em ?? null);
}

/**
 * E1261 PR 1 (lote 20, avisos 3 e 4): o aviso da liberação integral aos dois — o evento da devolução devida, com o contrato
 * por referência, os endereços do E1248 e o texto do coordenador pelo motivo: o parecer sem desconto, ou o silêncio. Uma
 * função só: a rotina (o silêncio) e a ação do parecer (sem desconto) chamam-na. Grava avisou_liberacao_em só com a prova
 * de envio de cada uma das duas partes (lotes 27 e 29); devolve se a gravou.
 */
export async function avisarLiberacaoIntegral(admin: SupabaseClient, p: { contratoId: string; motivo: "silencio" | "parecer_sem_desconto" | "descontos_retirados"; parecerAte: string; devolverAte: string; agora: Date }): Promise<boolean> {
  const { data: ctr } = await admin.from("contratos").select("tenant_id, properties(owner_id)").eq("id", p.contratoId).maybeSingle();
  const dono = (ctr?.properties as unknown as { owner_id?: string } | null)?.owner_id ?? null;
  const morador = (ctr?.tenant_id as string | null) ?? null;
  const [{ data: pd }, { data: pm }, caucao] = await Promise.all([
    dono ? admin.from("profiles").select("email, full_name").eq("id", dono).maybeSingle() : Promise.resolve({ data: null }),
    morador ? admin.from("profiles").select("email, full_name").eq("id", morador).maybeSingle() : Promise.resolve({ data: null }),
    valorDaCaucaoRecebida(admin, p.contratoId),
  ]);
  const donoP = pd as { email?: string | null; full_name?: string | null } | null;
  const moradorP = pm as { email?: string | null; full_name?: string | null } | null;
  const valor = caucao ?? 0;
  // E1261 PR 2: o aviso 16 (todos os descontos retirados, lote 25) é o terceiro texto da mesma função.
  const texto =
    p.motivo === "silencio" ? textoLiberacaoSilencio({ parecerAte: p.parecerAte, caucao: valor, devolverAte: p.devolverAte })
    : p.motivo === "descontos_retirados" ? textoLiberacaoRetirados({ caucao: valor, devolverAte: p.devolverAte })
    : textoLiberacaoSemDesconto({ caucao: valor, devolverAte: p.devolverAte });
  const corpo = (n?: string) => `Olá${n ? " " + n : ""}. ${texto}`;
  // E1247 (ORDEM-DUET 1233): o aviso do site com o título, a prioridade e o número da tabela das rotinas. E1247 passo 2,
  // PR 3: o evento próprio, o contrato como referência e os endereços do E1248 (ORDEM-DUET 1372, decisão 1).
  const avDono = avisoDaRotina("caucaoLiberacaoIntegral", "proprietario");
  const avMorador = avisoDaRotina("caucaoLiberacaoIntegral", "inquilino");
  // Lote 29, ponto 2 (a regra do E1248): o notify sai SEMPRE com o userId — o e-mail é opcional, o sino é o canal que
  // nunca falta. A prova é POR PESSOA: um canal que entregou, ou o aviso gravado no sino. Quem já tem o aviso deste evento e
  // deste contrato pendente no sino já foi avisado: o reenvio pula-o (sem e-mail duplicado). A hora grava-se só com a prova
  // das duas partes; sem ela, fica vazia e a rotina do dia seguinte tenta de novo, só a quem falta.
  const evento = EVENTO_DA_ROTINA.caucaoLiberacaoIntegral;
  const avisar = async (uid: string | null, envio: () => Promise<ResultadoDoEnvio | void>) => {
    if (!uid) return false;
    const chave = { usuarioId: uid, evento, refId: p.contratoId };
    const antes = await retratoDoSino(admin, chave);
    if (antes?.size) return true;
    const r = await envio();
    return algumCanalEntregou(r) || sinoMudou(antes, await retratoDoSino(admin, chave));
  };
  const provas = [
    await avisar(dono, () => notify({ event: EVENTO_DA_ROTINA.caucaoLiberacaoIntegral, email: donoP?.email ?? undefined, name: donoP?.full_name ?? undefined, userId: dono!, refId: p.contratoId, papelAviso: "dono", pushUrl: urlDoDono(p.contratoId), subject: ASSUNTOS.caucaoLiberacaoIntegral, body: corpo, ctaLabel: avDono.botao, tituloAviso: avDono.titulo, prioridadeAviso: avDono.prioridade, textoAviso: texto })),
    await avisar(morador, () => notify({ event: EVENTO_DA_ROTINA.caucaoLiberacaoIntegral, email: moradorP?.email ?? undefined, name: moradorP?.full_name ?? undefined, userId: morador!, refId: p.contratoId, papelAviso: "morador", pushUrl: URL_DO_MORADOR, subject: ASSUNTOS.caucaoLiberacaoIntegral, body: corpo, ctaLabel: avMorador.botao, tituloAviso: avMorador.titulo, prioridadeAviso: avMorador.prioridade, textoAviso: texto })),
  ];
  if (provas.some((ok) => !ok)) return false;
  const { data: marcou } = await admin.from("caucao_prazos").update({ avisou_liberacao_em: p.agora.toISOString() }).eq("contrato_id", p.contratoId).is("avisou_liberacao_em", null).select("contrato_id");
  return !!marcou?.length;
}

/**
 * E1261 PR 1 (lote 20, aviso 1; R12): "Dê o parecer da saída", ao dono, uma vez só (aviso_saida_em), no regime dos itens.
 * Lote 29, ponto 3: a hora grava-se SÓ com prova de envio (um canal que entregou, ou o aviso gravado no sino) e só onde
 * está vazia. Sem prova, fica vazia, e a rotina de hora a hora tenta de novo (parecer-servidor). A linha relê-se antes do
 * envio: com o parecer dado, a caução devolvida ou o aviso já marcado por outra rotina, não envia. Devolve se gravou.
 */
export async function avisarSaidaAoDono(admin: SupabaseClient, p: { contratoId: string; parecerAte: string; agora: Date }): Promise<boolean> {
  const { data: l } = await admin.from("caucao_prazos").select("parecer_em, aviso_saida_em, devolvida_em").eq("contrato_id", p.contratoId).maybeSingle();
  const linha = l as { parecer_em: string | null; aviso_saida_em: string | null; devolvida_em: string | null } | null;
  if (!linha || linha.parecer_em || linha.aviso_saida_em || linha.devolvida_em) return false;
  const { data: ctr } = await admin.from("contratos").select("properties(owner_id)").eq("id", p.contratoId).maybeSingle();
  const dono = (ctr?.properties as unknown as { owner_id?: string } | null)?.owner_id ?? null;
  if (!dono) return false;
  const [{ data: pd }, caucao] = await Promise.all([admin.from("profiles").select("email, full_name").eq("id", dono).maybeSingle(), valorDaCaucaoRecebida(admin, p.contratoId)]);
  const donoP = pd as { email?: string | null; full_name?: string | null } | null;
  const texto = textoAvisoSaida({ parecerAte: p.parecerAte, caucao: caucao ?? 0 });
  const chave = { usuarioId: dono, evento: "caucao_parecer_pedido" as const, refId: p.contratoId };
  const antes = await retratoDoSino(admin, chave);
  const r = await notify({
    event: "caucao_parecer_pedido", email: donoP?.email ?? undefined, name: donoP?.full_name ?? undefined, userId: dono, refId: p.contratoId, papelAviso: "dono", pushUrl: urlDoDono(p.contratoId),
    subject: ASSUNTOS_DO_PARECER.avisoSaida, ctaLabel: "Dar o parecer", textoAviso: texto, body: (n?: string) => `Olá${n ? " " + n : ""}. ${texto}`,
  });
  if (!(algumCanalEntregou(r) || sinoMudou(antes, await retratoDoSino(admin, chave)))) return false;
  const { data: marcou } = await admin.from("caucao_prazos").update({ aviso_saida_em: p.agora.toISOString() }).eq("contrato_id", p.contratoId).is("aviso_saida_em", null).select("contrato_id");
  return !!marcou?.length;
}

/*
  E637 — roda os prazos da caução (1×/dia). ATRÁS DA CHAVE CAUCAO_PRAZOS_ATIVA (desligada): sem ela, não faz nada.
    • contrato encerrado (todos os blocos acabaram) ganha a linha de prazos, com o dia do check-out;
    • passou do dia 7 sem parecer → "liberação integral" (silêncio) e AVISA os dois (uma vez);
    • passou do dia 30 sem devolução → pendência (painel do dono + bloqueio de anúncio novo) e AVISA o dono (uma vez).
  A Viva nunca decide a disputa: aqui só se contam prazos.
  E1248 PR 2 (ESPEC-E1248 v13, 3.3 a 3.5): sem o dia do corte escrito, nenhum contrato (P10); só entram os que saíram
  DEPOIS dele (T5), com caução recebida (P6); a saída é o encerramento, quando foi antes do fim do último bloco (P7). A
  pendência segue o acerto mais recente (à espera do morador ou com a disputa aberta, não nasce) e o dia 30 é empurrado
  pelas disputas decididas; o acerto confirmado com a linha sem devolução é reparado aqui, sem pendência (P11).
*/
export interface ResumoCaucao {
  ativa: boolean;
  contratos: number;
  liberacoes: number;
  pendencias: number;
  /** E1248 (P11): linhas que a rotina reparou com a hora da confirmação do acerto. */
  reparadas: number;
}

const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/**
 * E1247 passo 2, PR 3 (ESPEC-E1247-PASSO-2, 6; ORDEM-DUET 1372): o aviso do ATRASO da devolução ao dono — o evento próprio,
 * o contrato como referência, crítico, e o endereço do formulário do registo (o mesmo do E1248). Uma função só: a rotina
 * avisa quando grava a pendência, e a decisão "não vale" da Central fá-lo renascer com a pendência em vigor (decisão 3).
 */
export async function avisarAtrasoDaDevolucao(admin: SupabaseClient, contratoId: string): Promise<void> {
  const { data: ctr } = await admin.from("contratos").select("properties(owner_id, title)").eq("id", contratoId).maybeSingle();
  const im = (ctr?.properties as unknown as { owner_id?: string; title?: string } | null) ?? {};
  if (!im.owner_id) return;
  const { data: pd } = await admin.from("profiles").select("email, full_name").eq("id", im.owner_id).maybeSingle();
  const donoP = pd as { email?: string | null; full_name?: string | null } | null;
  if (!donoP?.email) return;
  const imovel = im.title ?? "o imóvel";
  const av = avisoDaRotina("caucaoDevolucaoAtraso", "proprietario");
  await notify({
    event: EVENTO_DA_ROTINA.caucaoDevolucaoAtraso, email: donoP.email, name: donoP.full_name ?? undefined, userId: im.owner_id, refId: contratoId, papelAviso: "dono", pushUrl: urlDoDono(contratoId),
    subject: ASSUNTOS.caucaoDevolucaoAtraso, ctaLabel: av.botao, tituloAviso: av.titulo, prioridadeAviso: av.prioridade, textoAviso: `Contrato ${numeroPublicoContrato(contratoId)}`,
    body: (n) => `Olá${n ? " " + n : ""}, a devolução da caução de ${imovel} passou de 30 dias. Enquanto não for regularizada, você não consegue publicar anúncios novos.`,
  });
}

/** E1247 PR 3 (decisão 3 da ORDEM-1372): o "não vale" da Central, com a pendência em vigor, faz renascer o aviso do atraso. */
export async function reavisarAtrasoSePendente(admin: SupabaseClient, contratoId: string): Promise<void> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return;
  try {
    const { data, error } = await admin.from("caucao_prazos").select("contrato_id").eq("contrato_id", contratoId).not("pendencia_em", "is", null).is("devolvida_em", null).maybeSingle();
    if (!error && data) await avisarAtrasoDaDevolucao(admin, contratoId);
  } catch (e) {
    console.error("[caucao-prazos] o aviso do atraso não renasceu:", e instanceof Error ? e.message : e);
  }
}

export interface OpcoesDaRotina {
  /**
   * ORDEM-1379/1380: a marca da conferência de ENTRADA (conferencias.aviso_foto_em) de cada contrato. A coluna nasce no
   * E1261; até lá, nenhuma (todo contrato é do regime antigo). As travas dão o regime dos itens por aqui (caso K1).
   */
  marcaDoAvisoDaFoto?: (contratoId: string) => string | null | undefined;
}

export async function rodarCaucaoPrazos(admin: SupabaseClient, agora: Date = new Date(), opcoes: OpcoesDaRotina = {}): Promise<ResumoCaucao> {
  if (!CAUCAO_PRAZOS_ATIVA) return { ativa: false, contratos: 0, liberacoes: 0, pendencias: 0, reparadas: 0 };
  const hoje = dia(agora);
  const resumo: ResumoCaucao = { ativa: true, contratos: 0, liberacoes: 0, pendencias: 0, reparadas: 0 };
  // E1248 (P10): com a chave ligada e sem o dia do corte, a rotina não trata contrato nenhum.
  const corte = diaDoCorte();
  if (!corte) return resumo;

  // Contratos cujos blocos já acabaram (todos terminaram antes de hoje) e ainda não têm linha de prazos.
  const { data: contratos } = await admin
    .from("contratos")
    .select("id, tenant_id, property_id, garantia, properties(owner_id, title), contrato_blocos(fim), encerrado_em")
    .in("status", ["concluido", "encerrado_sem_renovacao", "encerrado_em_acerto"]);
  for (const c of (contratos ?? []) as unknown as { id: string; tenant_id: string; garantia?: string | null; encerrado_em?: string | null; properties: { owner_id?: string; title?: string } | null; contrato_blocos: { fim: string }[] | null }[]) {
    // E642: contrato com seguro-fiança não tem caução — nada de prazo de devolução, aviso nem bloqueio.
    if (!contratoTemCaucao(c.garantia)) continue;
    // E1248 (P7): a saída é o encerramento, quando foi antes do fim do último bloco.
    const saida = saidaDoContrato((c.contrato_blocos ?? []).map((b) => b.fim), c.encerrado_em);
    if (!saida || saida >= hoje) continue;
    // E1248 (T5): "depois do dia", à letra — o que saiu no próprio dia do corte, ou antes, fica fora.
    if (saida <= corte) continue;
    // E1248 (P6): sem caução recebida, o dono não teria como sair da pendência; leitura falhou → fica para amanhã.
    if ((await caucaoRecebida(admin, c.id)) !== true) continue;
    await admin.from("caucao_prazos").upsert({ contrato_id: c.id, saida_em: saida }, { onConflict: "contrato_id", ignoreDuplicates: true });
  }

  const { data: linhas } = await admin
    .from("caucao_prazos")
    .select("contrato_id, saida_em, parecer_em, liberacao_integral_em, avisou_liberacao_em, devolvida_em, pendencia_em, aviso_saida_em, aviso_parecer_em, respostas_em, disputa_fim_em, disputa_saida, disputa_valor")
    .is("devolvida_em", null);
  for (const l of (linhas ?? []) as { contrato_id: string; saida_em: string; parecer_em: string | null; liberacao_integral_em: string | null; avisou_liberacao_em: string | null; devolvida_em: string | null; pendencia_em: string | null; aviso_saida_em?: string | null; aviso_parecer_em?: string | null; respostas_em?: string | null; disputa_fim_em?: string | null; disputa_saida?: string | null; disputa_valor?: number | null }[]) {
    // E1248 (T5): a linha de um contrato que saiu antes do corte não ganha aviso nem pendência.
    if (l.saida_em <= corte) continue;
    resumo.contratos++;
    // E1261 PR 4 (lote 36, 2; lote 38, C): o valor devido fixado e já coberto — o zero (os descontos a valer que cobrem a
    // caução, ou o acordo ou o resultado de R$ 0) ou o D22 — fecha a caução hoje, com o termo, sem pendência. É o caminho do
    // fim da janela (ii) e o reparo do fecho que falhou nos outros, como o P11. A emissão é idempotente (um termo por contrato).
    if (await fecharSeJaDevolvido(admin, l.contrato_id, agora)) {
      const { emitirTermoDoEncerramentoComRegistro } = await import("@/lib/fiscal/emitir");
      await emitirTermoDoEncerramentoComRegistro(l.contrato_id).catch(() => null);
      resumo.reparadas++;
      continue;
    }
    // E1248 (3.5): o acerto mais recente decide a pendência; as disputas decididas suspendem o prazo do dono.
    const { data: acertos, error: erroAcertos } = await admin
      .from("caucao_acertos")
      .select("id, status, valor_devolvido, created_at, confirmado_em, contestado_em, central_decisao, central_decidido_em")
      .eq("contrato_id", l.contrato_id);
    const lista = ((acertos ?? []) as { id: string; status: string; valor_devolvido: number | null; created_at: string; confirmado_em: string | null; contestado_em: string | null; central_decisao: string | null; central_decidido_em: string | null }[])
      .slice()
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    let pelo: "pode_nascer" | "nao_nasce" | "reparar" = erroAcertos ? "nao_nasce" : pendenciaPeloAcerto(lista[0] ?? null);
    if (pelo === "reparar") {
      // P11: o dono devolveu e o acerto está confirmado, mas a linha ficou sem devolução (a escrita falhou, ou a chave
      // ligou depois): a mesma função da escrita, com a hora da confirmação; sem liberação, aviso nem pendência.
      const escrita = await gravarDevolucaoNosPrazos(admin, { contratoId: l.contrato_id, devolvidaEm: lista[0].confirmado_em ?? lista[0].created_at });
      if (escrita === "gravada") resumo.reparadas++;
      // E1261 PR 4 (PRONTIDAO-E1261-PR4-v4, 3.4): no regime dos itens, a devolução confirmada pode ser só uma parte — com
      // valor ainda devido, a rotina continua e avalia a pendência pelo que falta.
      if (escrita !== "parcial") continue;
      pelo = "pode_nascer";
    }
    const { data: itens } = await admin.from("caucao_desconto_itens").select("id, valor, categoria, comodo, foto_entrada_path, foto_saida_path, comprovante_path, status, retirado_em, status_antes_retirada").eq("contrato_id", l.contrato_id);
    // E1261 PR 2: o item retirado vem com a hora (a regra tira-o das contas e, com todos fora, dá o terceiro motivo).
    type LinhaDoItem = { id: string; valor: number; categoria: string; comodo: string; foto_entrada_path: string | null; foto_saida_path: string | null; comprovante_path: string | null; status: ItemDesconto["status"]; retirado_em?: string | null; status_antes_retirada?: string | null };
    const linhasDosItens = (itens ?? []) as LinhaDoItem[];
    const descontos: ItemDesconto[] = linhasDosItens.map((i) => ({
      id: i.id, valor: Number(i.valor), categoria: i.categoria, comodo: i.comodo, fotoEntrada: i.foto_entrada_path, fotoSaida: i.foto_saida_path, comprovante: i.comprovante_path, status: i.status, retiradoEm: i.retirado_em ?? null,
    }));
    // E1261 PR 3 (3.6; I11): a disputa do desconto suspende o dia 30, da primeira contestação (o envio, respostas_em) ao
    // fim — aqui, a retirada do último contestado; aberta, até hoje. Soma-se às devoluções contestadas do E1248.
    // E1261 PR 4 (3.5; F10, F40): o relógio da disputa — aberta, até hoje; arquivada, até ao arquivamento; retomada, de novo.
    const { data: arquivos } = await admin.from("caucao_disputa_arquivamentos").select("arquivada_em, retomada_em").eq("contrato_id", l.contrato_id);
    const disputaDoDesconto = intervalosDaDisputaDoDesconto({
      contestadoEm: l.respostas_em ?? null,
      encerradaEm: l.disputa_fim_em ?? null,
      itens: linhasDosItens.map((i) => ({ status: i.status, statusAntes: i.status_antes_retirada ?? null, retiradoEm: i.retirado_em ?? null })),
      hoje,
      arquivamentos: ((arquivos ?? []) as { arquivada_em: string; retomada_em: string | null }[]).map((a) => ({ arquivadaEm: a.arquivada_em, retomadaEm: a.retomada_em })),
    });
    const suspensaoDias = diasDeSuspensao([...lista.map((a) => ({ contestadoEm: a.contestado_em, decididoEm: a.central_decidido_em })), ...disputaDoDesconto]);
    // ORDEM-1379/1380 e E1261 PR 1: o regime pela marca da conferência de ENTRADA do contrato (conferencias.aviso_foto_em),
    // lida do banco; as travas podem dá-la pela opção (KR2).
    const marca = opcoes.marcaDoAvisoDaFoto ? opcoes.marcaDoAvisoDaFoto(l.contrato_id) : await marcaDaConferenciaDeEntrada(admin, l.contrato_id);
    const regimeAntigo = contratoDoRegimeAntigo(marca);
    // E1261 (R20): a hora do parecer conta pelo dia de Brasília (antes, pelos dez primeiros caracteres: o dia de Greenwich).
    // E1261 PR 2 (ORDEM-DUET 1328): a janela da resposta conta da hora do aviso do parecer, pelo relógio do E1248.
    // E1261 PR 2 (PRONTIDAO-E1261-PR2-v7, 3.6): o valor da caução recebida vai à regra, para a parte indiscutível.
    const caucaoDaLinha = descontos.length ? ((await valorDaCaucaoRecebida(admin, l.contrato_id)) ?? undefined) : undefined;
    // E1261 PR 4 (3.4): no regime dos itens, a pendência segue o devido agora (a mesma conta do registo do dono).
    const caucaoDoDevido = regimeAntigo ? null : (caucaoDaLinha ?? (await valorDaCaucaoRecebida(admin, l.contrato_id)));
    const fimDaDisputa = l.disputa_fim_em && l.disputa_saida ? { saida: l.disputa_saida as "acordo" | "vistoriador" | "juizado", valor: Number(l.disputa_valor) } : null;
    const devido = caucaoDoDevido == null ? null : devidoAgora({ caucao: caucaoDoDevido, itens: linhasDosItens.map((i) => ({ valor: Number(i.valor), status: i.status })), fim: fimDaDisputa, total: totalConfirmado(lista) }).valor;
    const estado = estadoDosPrazos({ saida: l.saida_em, parecerEm: l.parecer_em ? diaDoParecer(l.parecer_em) : null, descontos, devolvidaEm: null, hoje, agora, avisoParecerEm: l.aviso_parecer_em ?? null, suspensaoDias, regimeAntigo, caucao: caucaoDaLinha, devidoAgora: devido });
    // E1261 PR 4 (3.4, D19; ORDEM-1407): a marca da pendência limpa-se quando o devido agora chega a zero, e pode nascer de novo.
    if (l.pendencia_em && devido === 0) {
      await admin.from("caucao_prazos").update({ pendencia_em: null, atualizado_em: agora.toISOString() }).eq("contrato_id", l.contrato_id).not("pendencia_em", "is", null);
      l.pendencia_em = null;
    }
    // E1261 PR 1 (R12): o aviso 1 ao dono, no regime dos itens, enquanto o parecer está por dar e o prazo corre.
    if (!regimeAntigo && !l.parecer_em && !l.aviso_saida_em && hoje <= prazosDaSaida(l.saida_em).parecerAte) await avisarSaidaAoDono(admin, { contratoId: l.contrato_id, parecerAte: prazosDaSaida(l.saida_em).parecerAte, agora });
    if (estado.chave === "liberacao_integral" && !l.liberacao_integral_em) {
      await admin.from("caucao_prazos").update({ liberacao_integral_em: agora.toISOString(), liberacao_motivo: estado.motivo, atualizado_em: agora.toISOString() }).eq("contrato_id", l.contrato_id);
      resumo.liberacoes++;
      // E1261 PR 1: o prazo do parecer acabou — o aviso 1 e o lembrete do dono saem de tudo.
      if (estado.motivo === "silencio") await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DO_PARECER_AO_DONO], refId: l.contrato_id });
      // E1261 PR 2 (I34, I35): a reparação da retirada do último item — o aviso 5 e o lembrete do morador saem de tudo.
      if (estado.motivo === "descontos_retirados") await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DA_RESPOSTA_AO_MORADOR], refId: l.contrato_id });
    }
    if (estado.avisarOsDois && !l.avisou_liberacao_em && estado.motivo) {
      await avisarLiberacaoIntegral(admin, { contratoId: l.contrato_id, motivo: estado.motivo, parecerAte: estado.parecerAte, devolverAte: estado.devolverAte, agora });
    }
    if (estado.pendenciaDevolucao && !l.pendencia_em && pelo === "pode_nascer") {
      await admin.from("caucao_prazos").update({ pendencia_em: agora.toISOString(), atualizado_em: agora.toISOString() }).eq("contrato_id", l.contrato_id);
      resumo.pendencias++;
      // E1247: o prazo venceu — crítico, e o botão leva ao formulário do registo (E1247 passo 2, PR 3); no e-mail, o mesmo
      // rótulo da faixa (ORDEM-DUET 1385, ponto 2).
      await avisarAtrasoDaDevolucao(admin, l.contrato_id);
    }
  }
  // E1261 PR 3: o arquivamento da disputa (os 83 e os 90 dias, com os avisos 13 e 14), dentro da chave e do dia do corte.
  await passoDaDisputa(admin, agora);
  return resumo;
}
