"use server";

/*
  E1261 PR 1 — o parecer do dono e o comprovante de cada item do desconto (ESPEC-E1261 v11, secções 3, 3.0 e 4.1;
  PRONTIDAO-E1261-PR1-v4, secções 2.8 e 4-A). Num ficheiro próprio, como a decisão da Central, para não chocar com as ações
  da devolução. A chave vive DENTRO das ações: a de sempre (CAUCAO_PRAZOS_ATIVA) e o dia do corte; sem as duas, nada é
  gravado (R8).
   - Só o dono do imóvel (R6), só no regime dos itens (R7: caução, recebida, saída depois do corte, a conferência de entrada
     com a marca), só depois de a conferência de saída fechar (R3; se a janela já acabou e a rotina ainda não a fechou, a
     ação fecha-a primeiro, pela mesma função, R16), até ao dia 7 (R4, dia de Brasília), uma vez só (R5, I12).
   - A linha dos prazos nasce na ação se ainda não existir, pela mesma conta da rotina (R17).
   - O parecer entra inteiro ou não entra (R9): a hora grava-se primeiro, com a condição de estar vazia; se os itens
     falharem, desfaz-se.
   - Sem desconto: a liberação integral fica registada com a hora do parecer, motivo "parecer sem desconto" (R1).
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recusaObservador } from "@/lib/qa/observador";
import { semMetadados } from "@/lib/foto-reconversao";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { janelaEncerrada, prazoDaJanela } from "@/lib/conferencia";
import { janelaVigente } from "@/lib/data/janela-conferencia";
import { fecharConferencia } from "@/lib/fiscal/conferencia-fechamento";
import { criarLinhaDosPrazos, diaDoCorte, valorDaCaucaoRecebida } from "@/lib/caucao/devolucao-nos-prazos";
import { pdfAbre, validarComprovante } from "@/lib/caucao/comprovante-arquivo";
import { prazosDaSaida } from "@/lib/caucao/prazos";
import { AVISOS_DO_PARECER_AO_DONO, avisarLiberacaoIntegral } from "@/lib/caucao/prazos-servidor";
import { enviarAvisoDosDescontos } from "@/lib/caucao/parecer-servidor";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import { MSG_PARECER_JA_DADO, msgConferenciaAberta, podeDarParecer, validarParecer, type ItemPedido } from "@/lib/caucao/parecer";

type Res = { ok: true } | { ok: false; error: string };
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "conferencia";
/** O caminho de um comprovante enviado (o formato da 0372): a pasta de quem enviou e um PDF ou imagem. */
const CAMINHO_DO_COMPROVANTE = /^[0-9a-zA-Z-]+\/[0-9a-zA-Z_-]+\.(pdf|jpg|png|webp)$/;
const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

// Lote 27, recusa 8 (aprovada): a ação indisponível (a chave desligada, ou a leitura falhou).
const MSG_INDISPONIVEL = "O parecer da caução não está disponível agora.";
// Lote 27, recusa 9 (aprovada): só o dono dá o parecer.
const MSG_SO_O_DONO = "Só o proprietário do imóvel dá o parecer da caução.";
// Lote 27, recusa 10 (reescrita): o contrato fora do regime dos itens (R7).
const MSG_SEM_PARECER = "Este contrato não tem parecer da caução: registre a devolução em Contratos, como de costume.";
// Lote 27, recusa 11 (aprovada): o comprovante do item que não é um envio do próprio dono.
const MSG_COMPROVANTE_DO_ITEM = "Envie o comprovante de cada desconto (orçamento ou nota) antes de enviar o parecer.";
// Lote 27, recusa 12 (aprovada): a gravação falhou.
const MSG_NAO_GRAVOU = "Não foi possível registrar o parecer agora. Tente de novo.";
/** Texto aprovado (ORDEM-DUET 1359), o do comprovante da devolução. */
const MSG_ARQUIVO = "Envie o comprovante em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).";
/** Texto aprovado (ORDEM-DUET 1359). */
const MSG_PDF_ILEGIVEL = "Não foi possível abrir este PDF. Envie o comprovante completo, ou uma foto dele.";

type Contexto = { admin: Admin; uid: string; dono: string | null; morador: string | null; garantia: string | null; blocos: { inicio: string | null; fim: string | null; status?: string | null }[] };

/** A sessão, o contrato e as partes. Null: sem sessão ou sem contrato. */
async function contexto(contratoId: string): Promise<Contexto | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin || !UUID_RE.test(contratoId)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: c } = await admin.from("contratos").select("tenant_id, garantia, properties(owner_id), contrato_blocos(inicio, fim, status)").eq("id", contratoId).maybeSingle();
  if (!c) return null;
  const dono = (c.properties as unknown as { owner_id?: string | null } | null)?.owner_id ?? null;
  return { admin, uid: user.id, dono, morador: (c.tenant_id as string | null) ?? null, garantia: (c.garantia as string | null) ?? null, blocos: ((c.contrato_blocos ?? []) as Contexto["blocos"]) };
}

/**
 * A conferência de saída fechou? A linha fechada; ou a janela encerrada — e então a ação fecha-a primeiro, pela mesma
 * função da rotina (R16). Sem linha da conferência e com a janela encerrada, não há nada a fechar.
 */
async function conferenciaDeSaidaFechada(admin: Admin, contratoId: string, blocos: Contexto["blocos"], agora: Date): Promise<{ fechada: boolean; abreEm: Date | null }> {
  const { data: conf } = await admin.from("conferencias").select("id, fechada_em").eq("contrato_id", contratoId).eq("tipo", "saida").maybeSingle();
  const c = conf as { id: string; fechada_em: string | null } | null;
  if (c?.fechada_em) return { fechada: true, abreEm: null };
  const janela = await janelaVigente(admin, contratoId, blocos, agora);
  // O fim da janela, o mesmo da linha do cartão (parecer-dados): a recusa 3 do lote 27 mostra-o.
  if (!janelaEncerrada("saida", janela.datas, agora, janela.gravado.saida)) return { fechada: false, abreEm: prazoDaJanela("saida", janela.datas, janela.gravado.saida) };
  if (!c) return { fechada: true, abreEm: null };
  if ((await fecharConferencia(admin, c.id, "janela_encerrada")).fechou) return { fechada: true, abreEm: null };
  const { data: de_novo } = await admin.from("conferencias").select("fechada_em").eq("id", c.id).maybeSingle();
  return { fechada: !!(de_novo as { fechada_em: string | null } | null)?.fechada_em, abreEm: null };
}

/** O DONO dá o parecer da saída: sem desconto, ou com cada desconto e a sua prova. */
export async function darParecerDaCaucao(input: { contratoId: string; semDesconto: boolean; itens: ItemPedido[] }): Promise<Res> {
  if (!CAUCAO_PRAZOS_ATIVA) return { ok: false, error: MSG_INDISPONIVEL };
  const corte = diaDoCorte();
  if (!corte) return { ok: false, error: MSG_INDISPONIVEL };
  const ctx = await contexto(input.contratoId);
  if (!ctx) return { ok: false, error: MSG_INDISPONIVEL };
  const { admin } = ctx;
  if (!ctx.dono || ctx.dono !== ctx.uid) return { ok: false, error: MSG_SO_O_DONO };
  const recusaQa = await recusaObservador(ctx.uid, { perfis: [ctx.dono, ctx.morador], semPerfil: ctx.morador ? 0 : 1 });
  if (recusaQa) return { ok: false, error: recusaQa };
  const agora = new Date();
  const agoraISO = agora.toISOString();

  // O regime dos itens (R7): a marca da conferência de ENTRADA, a caução recebida e a saída depois do corte.
  const [{ data: entrada }, caucao] = await Promise.all([
    admin.from("conferencias").select("id, aviso_foto_em").eq("contrato_id", input.contratoId).eq("tipo", "entrada").maybeSingle(),
    valorDaCaucaoRecebida(admin, input.contratoId),
  ]);
  if (caucao == null) return { ok: false, error: MSG_INDISPONIVEL };
  const marcaEntrada = (entrada as { aviso_foto_em?: string | null } | null)?.aviso_foto_em ?? null;
  // A linha dos prazos, ou a criação dela pela mesma conta da rotina (R17).
  let { data: linha } = await admin.from("caucao_prazos").select("saida_em, parecer_em, devolvida_em").eq("contrato_id", input.contratoId).maybeSingle();
  if (!linha) {
    const criada = await criarLinhaDosPrazos(admin, input.contratoId);
    if (criada === undefined) return { ok: false, error: MSG_INDISPONIVEL };
    if (criada) ({ data: linha } = await admin.from("caucao_prazos").select("saida_em, parecer_em, devolvida_em").eq("contrato_id", input.contratoId).maybeSingle());
  }
  const l = linha as { saida_em: string; parecer_em: string | null; devolvida_em: string | null } | null;
  if (!l || l.devolvida_em || !podeDarParecer({ garantia: ctx.garantia, caucaoRecebida: caucao > 0, saida: l.saida_em, corte, marcaEntrada })) return { ok: false, error: MSG_SEM_PARECER };

  // Os comprovantes são envios do próprio dono (a pasta dele), no formato da 0372.
  if (!input.semDesconto && input.itens.some((i) => i.comprovante != null && (!CAMINHO_DO_COMPROVANTE.test(i.comprovante) || !i.comprovante.startsWith(`${ctx.uid}/`)))) return { ok: false, error: MSG_COMPROVANTE_DO_ITEM };

  // As fontes das provas: os itens do DONO na conferência de saída e os itens da conferência de entrada DESTE contrato.
  const { data: confs } = await admin.from("conferencias").select("id, tipo").eq("contrato_id", input.contratoId);
  const idDe = (tipo: string) => ((confs ?? []) as { id: string; tipo: string }[]).find((c) => c.tipo === tipo)?.id ?? null;
  const [idSaida, idEntrada] = [idDe("saida"), idDe("entrada")];
  const { data: itensConf } = await admin
    .from("conferencia_itens")
    .select("id, conferencia_id, parte, comodo, descricao, foto_path")
    .in("conferencia_id", [idSaida, idEntrada].filter((x): x is string => !!x));
  const lista = (itensConf ?? []) as { id: string; conferencia_id: string; parte: string; comodo: string; descricao: string; foto_path: string | null }[];
  const saidaDoDono = Object.fromEntries(lista.filter((i) => i.conferencia_id === idSaida && i.parte === "proprietario").map((i) => [i.id, { comodo: i.comodo, descricao: i.descricao, foto: i.foto_path }]));
  const entradaDoContrato = Object.fromEntries(lista.filter((i) => i.conferencia_id === idEntrada).map((i) => [i.id, { foto: i.foto_path }]));

  // As regras puras, na ordem: o segundo parecer e o prazo (as guardas de tempo); só então a conferência — conferida, e
  // fechada se a janela já acabou (R16); por fim, os itens e a soma.
  const fatos = { hoje: dia(agora), saida: l.saida_em, parecerJaDado: !!l.parecer_em, caucao, semDesconto: input.semDesconto, itens: input.itens, saidaDoDono, entradaDoContrato };
  const tempo = validarParecer({ ...fatos, conferenciaSaidaFechada: true, semDesconto: true, itens: [] });
  if (!tempo.ok) return { ok: false, error: tempo.motivo };
  const conferencia = await conferenciaDeSaidaFechada(admin, input.contratoId, ctx.blocos, agora);
  if (!conferencia.fechada) return { ok: false, error: msgConferenciaAberta({ abreEm: conferencia.abreEm }) };
  const v = validarParecer({ ...fatos, conferenciaSaidaFechada: true });
  if (!v.ok) return { ok: false, error: v.motivo };

  // Entra inteiro ou não entra (R9): a hora primeiro, com a condição de estar vazia (um parecer só); os itens depois.
  const marcaDoParecer = input.semDesconto ? { parecer_em: agoraISO, liberacao_integral_em: agoraISO, liberacao_motivo: "parecer_sem_desconto", atualizado_em: agoraISO } : { parecer_em: agoraISO, atualizado_em: agoraISO };
  const { data: mudou, error } = await admin.from("caucao_prazos").update(marcaDoParecer).eq("contrato_id", input.contratoId).is("parecer_em", null).is("devolvida_em", null).select("contrato_id");
  if (error) return { ok: false, error: MSG_NAO_GRAVOU };
  // Dois pareceres ao mesmo tempo: só o que gravou a hora segue.
  if (!mudou?.length) return { ok: false, error: MSG_PARECER_JA_DADO };
  if (v.itens.length) {
    const { error: erroItens } = await admin.from("caucao_desconto_itens").insert(
      v.itens.map((i) => ({
        contrato_id: input.contratoId, categoria: i.categoria, comodo: i.comodo, descricao: i.descricao, valor: i.valor, status: "proposto",
        foto_entrada_path: i.fotoEntrada, foto_saida_path: i.fotoSaida, comprovante_path: i.comprovante, item_saida_id: i.itemSaidaId, item_entrada_id: i.itemEntradaId,
      })),
    );
    if (erroItens) {
      await admin.from("caucao_prazos").update({ parecer_em: null }).eq("contrato_id", input.contratoId).eq("parecer_em", agoraISO);
      return { ok: false, error: MSG_NAO_GRAVOU };
    }
  }
  // O parecer entrou: o aviso 1 e o lembrete do dono saem de tudo (R11). Os avisos esperam-se; nunca desfazem o parecer.
  await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DO_PARECER_AO_DONO], refId: input.contratoId, usuarioId: ctx.uid });
  try {
    // Sem desconto: o aviso 3 aos dois (R1). Com desconto: o aviso 5 ao morador, com prova; sem ela, a rotina repete (R18).
    if (input.semDesconto) await avisarLiberacaoIntegral(admin, { contratoId: input.contratoId, motivo: "parecer_sem_desconto", parecerAte: prazosDaSaida(l.saida_em).parecerAte, devolverAte: prazosDaSaida(l.saida_em).devolucaoAte, agora });
    else await enviarAvisoDosDescontos(admin, input.contratoId, agora);
  } catch (e) {
    console.error("[caucao-parecer] o aviso do parecer não saiu:", e instanceof Error ? e.message : e);
  }
  return { ok: true };
}

/** O DONO envia o comprovante de um item do desconto (FormData: contratoId, arquivo). Devolve o caminho no bucket. */
export async function enviarComprovanteDoDesconto(formData: FormData): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return { ok: false, error: MSG_INDISPONIVEL };
  const ctx = await contexto(String(formData.get("contratoId") ?? ""));
  if (!ctx) return { ok: false, error: MSG_INDISPONIVEL };
  if (!ctx.dono || ctx.dono !== ctx.uid) return { ok: false, error: MSG_SO_O_DONO };
  const file = formData.get("arquivo");
  if (!(file instanceof File)) return { ok: false, error: MSG_ARQUIVO };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const v = validarComprovante(bytes, file.size);
  if (!v.ok) return { ok: false, error: MSG_ARQUIVO };
  if (!v.imagem && !(await pdfAbre(bytes))) return { ok: false, error: MSG_PDF_ILEGIVEL };
  const limpo = v.imagem ? await semMetadados(bytes, v.tipo) : bytes;
  if (!limpo) return { ok: false, error: MSG_ARQUIVO };
  const path = `${ctx.uid}/${crypto.randomUUID()}.${v.ext}`;
  const { error } = await ctx.admin.storage.from(BUCKET).upload(path, limpo, { contentType: v.tipo, upsert: false });
  if (error) return { ok: false, error: "Não foi possível salvar o comprovante. Tente de novo." };
  return { ok: true, path };
}
