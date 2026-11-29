import "server-only";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import type { NotificationEvent } from "@/lib/notifications/eventos-email";
import { addDias, contratoDoRegimeAntigo, contratoTemCaucao, diasDeSuspensao, prazosDaSaida, saidaDoContrato } from "./prazos";
import { intervalosDaDisputaDoDesconto } from "./disputa";
import { descontosValem, encerraSemDevolucaoNova, prazosFicamDevolvidos, totalConfirmado, valorDevidoNosItens, type FimDaDisputa } from "./devolucao-nos-itens";

/*
  E1248 PR 2 — a devolução chega aos prazos (ESPEC-E1248 v13, secções 3.1 a 3.4; ORDENS-DUET 1357, 1365 e 1375).
  UMA função faz a escrita; quatro caminhos chamam-na, cada um com a hora que gravou no acerto (o clique do morador, o fim
  do prazo da falta de resposta — pela rotina de hora a hora ou pela resposta tardia —, a decisão da Central). A função
  não lê o relógio. A chave vive aqui dentro: a de sempre (CAUCAO_PRAZOS_ATIVA) e o dia do corte, uma variável só do
  servidor; sem as duas, nada é gravado e a máquina da devolução corre na mesma (P9). A escrita espera-se; se falhar, a
  rotina dos prazos repara a linha com a hora da confirmação do acerto (P11).
*/
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente de serviço e o banco falso das travas
type Admin = { from: (t: string) => any };

/** O dia em que a chave ligou (AAAA-MM-DD), posto pelo Daniel no deploy ao ligar a chave. Só do servidor, fora de flags.ts. */
export const VARIAVEL_DO_CORTE = "CAUCAO_PRAZOS_CORTE";

/** O dia do corte, se estiver escrito e for uma data de verdade; senão, nenhum (e a rotina não trata contrato nenhum: P10). */
export function diaDoCorte(): string | null {
  const v = (process.env[VARIAVEL_DO_CORTE] ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(v + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}

/** O valor da caução recebida: a mesma conta da ação da devolução (confirmada pelo morador, não anulada). Leitura falhou → null. */
export async function valorDaCaucaoRecebida(admin: Admin, contratoId: string): Promise<number | null> {
  const { data, error } = await admin.from("pagamentos_bloco").select("valor").eq("contrato_id", contratoId).eq("tipo", "caucao").eq("confirmado_pelo_inquilino", true).is("anulado_em", null);
  if (error) return null;
  return Math.round(((data ?? []) as { valor: number }[]).reduce((s, p) => s + Number(p.valor), 0) * 100) / 100;
}

/** A caução recebida: acima de zero. Leitura falhou → null. */
export async function caucaoRecebida(admin: Admin, contratoId: string): Promise<boolean | null> {
  const v = await valorDaCaucaoRecebida(admin, contratoId);
  return v == null ? null : v > 0;
}

/**
 * E1261 PR 1 (ESPEC-E1261 v11, 3.0; R17): a linha dos prazos de um contrato que entra (caução, recebida, a saída depois do
 * corte), com a MESMA conta da rotina, ainda sem devolução. Devolve o dia da saída; null se o contrato não entra ou a
 * chave está desligada; undefined se a leitura falhou. A linha que já existe não muda (gravar ou ignorar).
 */
export async function criarLinhaDosPrazos(admin: Admin, contratoId: string): Promise<string | null | undefined> {
  if (!CAUCAO_PRAZOS_ATIVA) return null;
  const corte = diaDoCorte();
  if (!corte) return null;
  const saida = await saidaQueEntra(admin, contratoId, corte);
  if (!saida) return saida;
  const { error } = await admin.from("caucao_prazos").upsert({ contrato_id: contratoId, saida_em: saida }, { onConflict: "contrato_id", ignoreDuplicates: true });
  return error ? undefined : saida;
}

/** O dia da saída de um contrato que entra nos prazos (caução, recebida, saída depois do corte), ou null; leitura falhou → undefined. */
async function saidaQueEntra(admin: Admin, contratoId: string, corte: string): Promise<string | null | undefined> {
  const { data: c, error } = await admin.from("contratos").select("garantia, encerrado_em, contrato_blocos(fim)").eq("id", contratoId).maybeSingle();
  if (error) return undefined;
  const ctr = c as { garantia?: string | null; encerrado_em?: string | null; contrato_blocos?: { fim: string }[] | null } | null;
  if (!ctr || !contratoTemCaucao(ctr.garantia)) return null;
  const saida = saidaDoContrato((ctr.contrato_blocos ?? []).map((b) => b.fim), ctr.encerrado_em);
  // "Depois do dia", à letra: o que saiu no próprio dia do corte fica fora (T5).
  if (!saida || saida <= corte) return null;
  const recebida = await caucaoRecebida(admin, contratoId);
  if (recebida == null) return undefined;
  return recebida ? saida : null;
}

/** E1247 passo 2, PR 3: os dois avisos da rotina dos prazos (a devolução devida e a em atraso), com o contrato por referência. */
export const AVISOS_DOS_PRAZOS: NotificationEvent[] = ["caucao_devolucao_devida", "caucao_devolucao_atrasada"];

export type EscritaNosPrazos = "desligada" | "gravada" | "ja_devolvida" | "criada" | "fora" | "falhou" | "parcial";

/** E1261 PR 3: a conta da caução de um contrato no regime dos itens (a marca da conferência de entrada), lida do banco. */
export interface ContaNosItens {
  caucao: number;
  itens: { valor: number; status: string }[];
  fim: FimDaDisputa;
  acertos: { id: string; status: string; valor_devolvido: number | string | null }[];
  valorDevido: number | null;
  total: number;
  /** Quantas devoluções confirmadas. */
  n: number;
  aguardando: boolean;
  devolvida: boolean;
  fimEm: string | null;
  fimPapel: "dono" | "morador" | null;
  /** E1261 PR 4: a hora do envio das respostas e a do aviso do parecer (o relógio da janela). */
  respostasEm: string | null;
  avisoParecerEm: string | null;
}

/** Null: o contrato é do regime antigo (sem a marca). Lança se a leitura falhar (quem chama decide: nada se grava). */
export async function contaDaCaucaoNosItens(admin: Admin, contratoId: string): Promise<ContaNosItens | null> {
  const { data: marca, error: e0 } = await admin.from("conferencias").select("aviso_foto_em").eq("contrato_id", contratoId).eq("tipo", "entrada").maybeSingle();
  if (e0) throw new Error(e0.message);
  if (contratoDoRegimeAntigo((marca as { aviso_foto_em?: string | null } | null)?.aviso_foto_em)) return null;
  const [caucao, r1, r2, r3] = await Promise.all([
    valorDaCaucaoRecebida(admin, contratoId),
    admin.from("caucao_desconto_itens").select("valor, status").eq("contrato_id", contratoId),
    admin.from("caucao_acertos").select("id, status, valor_devolvido").eq("contrato_id", contratoId),
    admin.from("caucao_prazos").select("devolvida_em, disputa_fim_em, disputa_saida, disputa_valor, disputa_registrado_papel, respostas_em, aviso_parecer_em").eq("contrato_id", contratoId).maybeSingle(),
  ]);
  if (caucao == null || r1.error || r2.error || r3.error) throw new Error("a leitura da conta falhou");
  const itens = ((r1.data ?? []) as { valor: number; status: string }[]).map((i) => ({ valor: Number(i.valor), status: i.status }));
  const acertos = (r2.data ?? []) as ContaNosItens["acertos"];
  const p = r3.data as { devolvida_em: string | null; disputa_fim_em: string | null; disputa_saida: string | null; disputa_valor: number | null; disputa_registrado_papel: string | null; respostas_em?: string | null; aviso_parecer_em?: string | null } | null;
  const fim: FimDaDisputa = p?.disputa_fim_em && p.disputa_saida ? { saida: p.disputa_saida as "acordo" | "vistoriador" | "juizado", valor: Number(p.disputa_valor) } : null;
  const valorDevido = valorDevidoNosItens({ caucao, itens, fim });
  return {
    caucao,
    itens,
    fim,
    acertos,
    valorDevido,
    total: totalConfirmado(acertos),
    n: acertos.filter((a) => a.status === "devolvida_integral" || a.status === "desconto_confirmado").length,
    aguardando: acertos.some((a) => a.status === "aguardando_confirmacao"),
    devolvida: !!p?.devolvida_em,
    fimEm: p?.disputa_fim_em ?? null,
    fimPapel: (p?.disputa_registrado_papel as "dono" | "morador" | null) ?? null,
    respostasEm: p?.respostas_em ?? null,
    avisoParecerEm: p?.aviso_parecer_em ?? null,
  };
}

/**
 * E1261 PR 3 (lote 31, D22): o fim da disputa fixou o valor devido no que já foi devolvido — os prazos ficam "devolvida" no
 * mesmo momento, e quem chama emite o termo do encerramento. Devolve se fechou (só a chamada que mudou a linha). Nunca lança.
 */
export async function fecharSeJaDevolvido(admin: Admin, contratoId: string, agora: Date): Promise<boolean> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return false;
  try {
    const conta = await contaDaCaucaoNosItens(admin, contratoId);
    if (!conta || conta.devolvida || !encerraSemDevolucaoNova({ valorDevido: conta.valorDevido, total: conta.total, n: conta.n })) return false;
    // E1261 PR 4 (lote 38, C): só com os descontos a valer — com a janela aberta, o morador ainda pode contestar.
    if (!descontosValem({ fim: conta.fim, itens: conta.itens, respostasEm: conta.respostasEm, avisoParecerEm: conta.avisoParecerEm, agora })) return false;
    const { data: mudou, error } = await admin.from("caucao_prazos").update({ devolvida_em: agora.toISOString() }).eq("contrato_id", contratoId).is("devolvida_em", null).select("contrato_id");
    if (error || !mudou?.length) return false;
    await resolverAvisosDaReferencia(admin, { eventos: AVISOS_DOS_PRAZOS, refId: contratoId });
    return true;
  } catch (e) {
    console.error("[caucao-prazos] o fecho sem devolução nova falhou (a devolução seguinte fecha):", e instanceof Error ? e.message : e);
    return false;
  }
}

/**
 * Grava a devolução nos prazos com a hora da confirmação. A linha que espera fica devolvida (a pendência já gravada fica
 * como histórico, P2); a que falta nasce já devolvida, com o dia da saída da mesma conta da rotina (P1); a devolução já
 * gravada não se reescreve. Nunca lança: a confirmação do acerto já está gravada e não volta atrás.
 */
export async function gravarDevolucaoNosPrazos(admin: Admin, i: { contratoId: string; devolvidaEm: string }): Promise<EscritaNosPrazos> {
  if (!CAUCAO_PRAZOS_ATIVA) return "desligada";
  const corte = diaDoCorte();
  if (!corte) return "desligada";
  const r = await escrever(admin, i, corte);
  // E1247 passo 2, PR 3 (PRONTIDAO-E1247-PR3-v3, 3.3): a confirmação — pelos quatro caminhos e pelo reparo do P11 — passa
  // toda por aqui: os dois avisos dos prazos saem, das duas partes. Nunca lança.
  await resolverAvisosDaReferencia(admin, { eventos: AVISOS_DOS_PRAZOS, refId: i.contratoId });
  return r;
}

async function escrever(admin: Admin, i: { contratoId: string; devolvidaEm: string }, corte: string): Promise<EscritaNosPrazos> {
  try {
    // E1261 PR 3 (ORDEM-1399): no regime dos itens, os prazos só ficam devolvida quando a soma das devoluções confirmadas
    // atinge o valor devido; antes disso, a devolução fica só no acerto. O regime antigo segue como antes.
    const conta = await contaDaCaucaoNosItens(admin, i.contratoId);
    if (conta && !prazosFicamDevolvidos({ valorDevido: conta.valorDevido, total: conta.total })) return "parcial";
    const marcar = () => admin.from("caucao_prazos").update({ devolvida_em: i.devolvidaEm }).eq("contrato_id", i.contratoId).is("devolvida_em", null).select("contrato_id");
    const { data: mudou, error } = await marcar();
    if (error) throw new Error(error.message);
    if (mudou?.length) return "gravada";
    // Sem linha à espera: ou já está devolvida (o gravar-ou-ignorar abaixo não a toca), ou falta e nasce já devolvida.
    const saida = await saidaQueEntra(admin, i.contratoId, corte);
    if (saida === undefined) throw new Error("a leitura do contrato falhou");
    if (saida === null) return "fora";
    const { data: criadas, error: erroCriar } = await admin
      .from("caucao_prazos")
      .upsert({ contrato_id: i.contratoId, saida_em: saida, devolvida_em: i.devolvidaEm }, { onConflict: "contrato_id", ignoreDuplicates: true })
      .select("contrato_id");
    if (erroCriar) throw new Error(erroCriar.message);
    // A rotina pode ter criado a linha no mesmo instante, ainda sem devolução: a marca vale para ela também.
    const { data: mudou2, error: erroDeNovo } = await marcar();
    if (erroDeNovo) throw new Error(erroDeNovo.message);
    return criadas?.length ? "criada" : mudou2?.length ? "gravada" : "ja_devolvida";
  } catch (e) {
    console.error("[caucao-prazos] a devolução não chegou aos prazos (a rotina diária repara):", e instanceof Error ? e.message : e);
    return "falhou";
  }
}

/**
 * O dia da devolução depois de a disputa acabar (F17): o dia 30 da saída, empurrado pelos dias da disputa (da primeira
 * contestação até hoje) e pelos das devoluções contestadas do E1248 — a mesma soma da rotina diária.
 */
export async function devolverAteDaDisputa(admin: Admin, contratoId: string, agora: Date): Promise<string | null> {
  const [{ data: prazo }, { data: acertos }, { data: itens }, { data: arquivos }] = await Promise.all([
    admin.from("caucao_prazos").select("saida_em, respostas_em, disputa_fim_em").eq("contrato_id", contratoId).maybeSingle(),
    admin.from("caucao_acertos").select("contestado_em, central_decidido_em").eq("contrato_id", contratoId),
    admin.from("caucao_desconto_itens").select("status, status_antes_retirada, retirado_em").eq("contrato_id", contratoId),
    admin.from("caucao_disputa_arquivamentos").select("arquivada_em, retomada_em").eq("contrato_id", contratoId),
  ]);
  const p = prazo as { saida_em: string; respostas_em: string | null; disputa_fim_em: string | null } | null;
  if (!p) return null;
  // E1261 PR 4 (3.5): o mesmo relógio da rotina — a disputa arquivada para no arquivamento; a retomada volta a contar.
  const disputa = intervalosDaDisputaDoDesconto({
    contestadoEm: p.respostas_em,
    encerradaEm: p.disputa_fim_em,
    itens: ((itens ?? []) as { status: string; status_antes_retirada: string | null; retirado_em: string | null }[]).map((i) => ({ status: i.status, statusAntes: i.status_antes_retirada, retiradoEm: i.retirado_em })),
    hoje: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora),
    arquivamentos: ((arquivos ?? []) as { arquivada_em: string; retomada_em: string | null }[]).map((a) => ({ arquivadaEm: a.arquivada_em, retomadaEm: a.retomada_em })),
  });
  const lista = ((acertos ?? []) as { contestado_em: string | null; central_decidido_em: string | null }[]).map((a) => ({ contestadoEm: a.contestado_em, decididoEm: a.central_decidido_em }));
  return addDias(prazosDaSaida(p.saida_em).devolucaoAte, diasDeSuspensao([...lista, ...disputa]));
}
