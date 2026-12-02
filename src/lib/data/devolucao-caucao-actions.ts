"use server";
/*
  E1248 PR 1 — o comprovante da devolução e a decisão da Central (ESPEC-E1248 v11, secções 2.4, 2.7 e 9-A; ORDEM-DUET
  1355).
   - O ANEXO: só o dono do contrato; PDF ou imagem, com limite; a imagem entra sem metadados; vai para o bucket privado
     da conferência, na pasta de quem enviou (ORDEM-1352). Opcional no registro, pedido na disputa. O anexo recalcula o
     prazo da decisão a contar da hora dele e resolve o pedido e o lembrete do anexo. Vale depois do prazo do anexo,
     enquanto a Central não decide (M35).
   - A DECISÃO: o molde de anularRegistroPelaCentral (E1229) — só a equipe; o chamado tem de ser do contrato do acerto,
     com a nota do sistema; a conta observadora e o chamado de simulação seguem as mesmas guardas; uma decisão por
     acerto; a resposta visível ao morador no chamado e a nota interna. Com o prazo do anexo a correr e sem comprovante,
     a equipe ainda não decide; vencido sem prova, "não confirmada" leva o motivo do meio (M34, M40).
*/
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { recusaObservador } from "@/lib/qa/observador";
import { recusaQaNoDinheiro } from "@/lib/qa/dinheiro-central";
import { responderComoAdmin } from "@/lib/data/atendimento-actions";
import { semMetadados } from "@/lib/foto-reconversao";
import { pdfAbre, validarComprovante } from "@/lib/caucao/comprovante-arquivo";
import { calcularPrazos, type Prioridade } from "@/config/atendimento";
import { emitirTermoDevolucaoComRegistro } from "@/lib/fiscal/emitir";
import { gravarDevolucaoNosPrazos } from "@/lib/caucao/devolucao-nos-prazos";
import { reavisarAtrasoSePendente } from "@/lib/caucao/prazos-servidor";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import { brl, motivoSemProva, motivoValido, prazoDoAnexoTerminou, textoDecisaoConfirmada, textoDecisaoNaoConfirmada } from "@/lib/caucao/devolucao-maquina";
import { AVISOS_DO_DONO_NA_DISPUTA, URL_DO_MORADOR, disputaAberta, enviarSemFalhar, lerAcerto, partesDoContrato, statusConfirmado, urlDoDono, valorDoAcerto } from "@/lib/caucao/devolucao-servidor";
import { resolverChamadoPelaDecisao } from "@/lib/atendimento/resolver-chamado";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";

type Res = { ok: true } | { ok: false; error: string };
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A nota do sistema que liga o chamado ao acerto contestado. */
const NOTA_DO_ACERTO = /^\[devolucao\] acerto=([0-9a-f-]{36})$/i;
const BUCKET = "conferencia";

/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_SEM_LEITURA = "Não foi possível ler a devolução. Tente de novo em instantes.";
/** ORDEM-DUET 1639: a frase da falha de leitura do chamado e das notas na decisão da Central (a mesma da anulação). */
const MSG_FALHA_LEITURA_CENTRAL = "Não foi possível ler o registro. Tente de novo em instantes.";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_SO_O_DONO = "Só o proprietário do imóvel anexa o comprovante.";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_JA_DECIDIDA = "A equipe já decidiu esta contestação.";
/** PROPOSTA DE TEXTO (ORDEM-DUET 1363): a decisão a partir de um chamado que não é o ligado ao acerto. */
const MSG_OUTRO_CHAMADO = "Este chamado não é o da contestação desta devolução: decida no chamado ligado a ela.";
/** PROPOSTA DE TEXTO (ORDEM-DUET 1361, D19): o anexo num acerto já confirmado. */
const MSG_DEVOLUCAO_ENCERRADA = "Esta devolução já está encerrada: o comprovante não pode ser anexado.";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_JA_ANEXADO = "O comprovante desta devolução já foi anexado.";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_ARQUIVO = "Envie o comprovante em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_PDF_ILEGIVEL = "Não foi possível abrir este PDF. Envie o comprovante completo, ou uma foto dele.";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_ESPERA_ANEXO = "O prazo do proprietário para anexar o comprovante ainda está a correr. Decida depois do anexo, ou no fim do prazo.";
/** Texto aprovado (ORDEM-DUET 1359) */
const MSG_MOTIVO_DA_DECISAO = "Escreva o motivo da decisão (pelo menos 5 letras): ele vai para o morador e para o proprietário.";
/** Texto aprovado (ORDEM-DUET 1359); E1244: a recusa a partir de um chamado de simulação. */
const MSG_SIMULACAO = "Este chamado é de simulação: só decide devoluções de um contrato em que as duas contas são de teste.";


/** O prazo da decisão vive no chamado: recalcula-se a contar de `desde`, com a prioridade dele. */
async function recalcularPrazoDaDecisao(admin: Admin, chamadoId: string | null, desde: Date): Promise<void> {
  if (!chamadoId) return;
  const { data: ch } = await admin.from("chamados").select("id, prioridade").eq("id", chamadoId).maybeSingle();
  if (!ch) return;
  await admin.from("chamados").update({ prazo_resolucao: calcularPrazos(((ch.prioridade as Prioridade) ?? "p2"), desde).resolucao.toISOString() }).eq("id", chamadoId);
}

/** O DONO anexa o comprovante da devolução (FormData: acertoId, arquivo). */
export async function anexarComprovanteDaDevolucao(formData: FormData): Promise<Res> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: MSG_SEM_LEITURA };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para anexar o comprovante." };
  const acertoId = String(formData.get("acertoId") ?? "");
  if (!UUID_RE.test(acertoId)) return { ok: false, error: MSG_SEM_LEITURA };
  const { acerto: a, erro } = await lerAcerto(admin, acertoId);
  if (erro || !a) return { ok: false, error: MSG_SEM_LEITURA };
  const partes = await partesDoContrato(admin, a.contrato_id);
  if (!partes || partes.dono !== user.id) return { ok: false, error: MSG_SO_O_DONO };
  // Só enquanto a devolução está aberta: à espera da resposta, ou contestada sem decisão.
  if (a.central_decisao) return { ok: false, error: MSG_JA_DECIDIDA };
  if (a.status !== "aguardando_confirmacao" && a.status !== "desconto_contestado") return { ok: false, error: MSG_DEVOLUCAO_ENCERRADA };
  // ORDEM-DUET 1359 (ajuste 2): um comprovante por acerto, com uma exceção — antes de qualquer contestação e do pedido
  // da equipe, o dono troca o arquivo (o anterior sai do armazenamento). Depois, o arquivo fica fixo.
  const anterior = a.comprovante_path;
  const podeTrocar = a.status === "aguardando_confirmacao" && !a.contestado_em && !a.comprovante_pedido_em;
  if (anterior && !podeTrocar) return { ok: false, error: MSG_JA_ANEXADO };
  const file = formData.get("arquivo");
  if (!(file instanceof File)) return { ok: false, error: MSG_ARQUIVO };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const v = validarComprovante(bytes, file.size);
  if (!v.ok) return { ok: false, error: MSG_ARQUIVO };
  // O PDF tem de abrir: a leitura do comprovante põe-lhe a marca de quem vê, e uma prova que não se lê não serve à equipe.
  if (!v.imagem && !(await pdfAbre(bytes))) return { ok: false, error: MSG_PDF_ILEGIVEL };
  // A imagem entra sem metadados (EXIF/GPS), como na conferência; o PDF vai como veio.
  const limpo = v.imagem ? await semMetadados(bytes, v.tipo) : bytes;
  if (!limpo) return { ok: false, error: MSG_ARQUIVO };
  const path = `${user.id}/${crypto.randomUUID()}.${v.ext}`;
  const { error: erroEnvio } = await admin.storage.from(BUCKET).upload(path, limpo, { contentType: v.tipo, upsert: false });
  if (erroEnvio) return { ok: false, error: "Não foi possível salvar o comprovante. Tente de novo." };
  const agora = new Date();
  // A escrita é condicional ao estado aberto e sem decisão (ORDEM-DUET 1361, D20 e D20b): nunca por cima de um acerto
  // confirmado ou decidido entre a leitura e a escrita.
  const gravar = admin
    .from("caucao_acertos")
    .update({ comprovante_path: path, comprovante_anexado_em: agora.toISOString() })
    .eq("id", a.id)
    .in("status", ["aguardando_confirmacao", "desconto_contestado"])
    .is("central_decisao", null);
  // A troca só vale se nada mudou entretanto: o mesmo arquivo, ainda à espera, sem contestação e sem pedido.
  const { data: mudou, error } = anterior
    ? await gravar.eq("comprovante_path", anterior).eq("status", "aguardando_confirmacao").is("contestado_em", null).is("comprovante_pedido_em", null).select("id")
    : await gravar.is("comprovante_path", null).select("id");
  if (error || !mudou?.length) {
    // O arquivo novo não ficou ligado ao acerto: sai do armazenamento (nunca um comprovante solto).
    await admin.storage.from(BUCKET).remove([path]).catch(() => undefined);
    return { ok: false, error: error ? "Não foi possível salvar o comprovante. Tente de novo." : MSG_JA_ANEXADO };
  }
  // A troca: o arquivo anterior sai do armazenamento.
  if (anterior) await admin.storage.from(BUCKET).remove([anterior]).catch(() => undefined);
  // Na disputa, o prazo da decisão começa a contar da hora do anexo (M30); o pedido e o lembrete do anexo saem.
  if (a.status === "desconto_contestado") await recalcularPrazoDaDecisao(admin, a.chamado_id, agora);
  await resolverAvisosDaReferencia(admin, { eventos: ["caucao_comprovante_pedido", "caucao_comprovante_lembrete"], refId: a.contrato_id, usuarioId: user.id }).catch(() => undefined);
  return { ok: true };
}

/** As DUAS partes são contas de teste? Parte nula ou desconhecida, ou a leitura falha: false (falha fechada). */
async function duasContasDeTeste(admin: Admin, partes: (string | null)[]): Promise<boolean> {
  if (partes.length !== 2 || partes.some((p) => !p)) return false;
  const { data, error } = await admin.from("profiles").select("id, is_teste").in("id", partes as string[]);
  if (error || !data) return false;
  const teste = new Set(((data as { id: string; is_teste: boolean | null }[]) ?? []).filter((p) => p.is_teste === true).map((p) => p.id));
  return partes.every((p) => teste.has(p as string));
}

/** A Central decide a contestação: "confirmada" (a devolução vale) ou "nao_confirmada" (não vale). */
export async function decidirDevolucaoPelaCentral(input: { chamadoId: string; decisao: "confirmada" | "nao_confirmada"; motivo?: string }): Promise<Res> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: MSG_SEM_LEITURA };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await ehAdmin(supabase, user.id))) return { ok: false, error: "Sem permissão." };
  // E1246 REABERTO (ORDEM-DUET 1471): a conta de QA nunca decide dinheiro na Central — recusa no servidor, sempre.
  const recusaDinheiro = await recusaQaNoDinheiro(user.id);
  if (recusaDinheiro) return { ok: false, error: recusaDinheiro };
  if (input.decisao !== "confirmada" && input.decisao !== "nao_confirmada") return { ok: false, error: "Escolha a decisão." };
  if (!UUID_RE.test(input.chamadoId)) return { ok: false, error: "Chamado não encontrado." };
  const { data: ch, error: erroChamado } = await admin.from("chamados").select("id, numero_publico, contexto_tipo, contexto_id, simulacao").eq("id", input.chamadoId).maybeSingle();
  // ORDEM-DUET 1639 (as gémeas do E1237): a leitura que falha — do chamado ou das notas — é falha de leitura, com a frase
  // da anulação; nada se decide. "Chamado não encontrado." só para o chamado que não existe.
  if (erroChamado) return { ok: false, error: MSG_FALHA_LEITURA_CENTRAL };
  if (!ch) return { ok: false, error: "Chamado não encontrado." };
  const { data: notas, error: erroNotas } = await admin.from("chamado_mensagens").select("corpo, autor, interno").eq("chamado_id", ch.id).eq("autor", "sistema").eq("interno", true).order("criado_em", { ascending: true });
  if (erroNotas) return { ok: false, error: MSG_FALHA_LEITURA_CENTRAL };
  const ids = new Set(((notas ?? []) as { corpo: string }[]).map((n) => NOTA_DO_ACERTO.exec(String(n.corpo ?? "").trim())?.[1]?.toLowerCase()).filter((x): x is string => !!x));
  if (ids.size > 1) return { ok: false, error: "Este chamado tem mais de uma devolução; abra um chamado por devolução." };
  const [acertoId] = [...ids];
  if (!acertoId) return { ok: false, error: "Este chamado não é uma contestação de devolução da caução." };
  const { acerto: a } = await lerAcerto(admin, acertoId);
  // O chamado tem de ser do contrato do acerto: um chamado sem contrato, ou de outro, não decide nada.
  if (!a || ch.contexto_tipo !== "contrato" || ch.contexto_id !== a.contrato_id) return { ok: false, error: MSG_SEM_LEITURA };
  // ORDEM-DUET 1363: só o chamado LIGADO ao acerto decide — um chamado com a nota de um acerto ligado a outro, nunca.
  if (a.chamado_id !== ch.id) return { ok: false, error: MSG_OUTRO_CHAMADO };
  if (a.central_decisao) return { ok: false, error: MSG_JA_DECIDIDA };
  if (!disputaAberta(a)) return { ok: false, error: "Esta devolução não está contestada." };
  const partes = await partesDoContrato(admin, a.contrato_id);
  const morador = partes?.morador ?? null;
  const dono = partes?.dono ?? null;
  const recusaQa = await recusaObservador(user.id, { perfis: [morador, dono], semPerfil: morador && dono ? 0 : 1 });
  if (recusaQa) return { ok: false, error: recusaQa };
  if ((ch as { simulacao?: unknown }).simulacao !== false && !(await duasContasDeTeste(admin, [morador, dono]))) return { ok: false, error: MSG_SIMULACAO };
  const agora = new Date();
  const semProva = !!a.comprovante_pedido_em && !a.comprovante_anexado_em;
  // Com o prazo do anexo a correr e sem comprovante, a equipe espera (é o que o aviso promete ao dono).
  if (semProva && !prazoDoAnexoTerminou(a.comprovante_pedido_em!, agora)) return { ok: false, error: MSG_ESPERA_ANEXO };
  let motivo: string | null = null;
  if (input.decisao === "nao_confirmada") {
    motivo = motivoValido(input.motivo) ?? (semProva ? motivoSemProva(a.meio) : null);
    if (!motivo) return { ok: false, error: MSG_MOTIVO_DA_DECISAO };
  }
  const decisao = { central_decisao: input.decisao, central_decidido_em: agora.toISOString(), central_decidido_por: user.id };
  const mudanca =
    input.decisao === "confirmada"
      ? { ...decisao, status: statusConfirmado(a.tipo), confirmado_em: agora.toISOString(), confirmacao_via: "central" }
      : { ...decisao, central_motivo: motivo };
  const { data: mudou, error } = await admin.from("caucao_acertos").update(mudanca).eq("id", a.id).eq("status", "desconto_contestado").is("central_decisao", null).select("id");
  if (error) return { ok: false, error: "Não foi possível registrar a decisão agora. Tente de novo." };
  // Duas decisões ao mesmo tempo: só a que mudou a linha segue (M10).
  if (!mudou?.length) return { ok: false, error: MSG_JA_DECIDIDA };
  // E1248 PR 2: "vale" → a devolução chega aos prazos com a hora da decisão (T4); "não vale" → nada.
  if (input.decisao === "confirmada") await gravarDevolucaoNosPrazos(admin, { contratoId: a.contrato_id, devolvidaEm: agora.toISOString() });
  if (input.decisao === "confirmada") after(() => emitirTermoDevolucaoComRegistro(a.id));
  // E1247 passo 2, PR 3 (ORDEM-DUET 1372, decisão 3): "não vale" com a pendência em vigor — o aviso do atraso renasce.
  if (input.decisao === "nao_confirmada") await reavisarAtrasoSePendente(admin, a.contrato_id);
  const valor = valorDoAcerto(a);
  const aoMorador = input.decisao === "confirmada" ? textoDecisaoConfirmada({ valor }) : textoDecisaoNaoConfirmada({ valor, motivo: motivo!, paraODono: false });
  const aoDono = input.decisao === "confirmada" ? textoDecisaoConfirmada({ valor }) : textoDecisaoNaoConfirmada({ valor, motivo: motivo!, paraODono: true });
  // A decisão chega ao morador numa resposta VISÍVEL no chamado dele (o molde do E1229, a trilha) e no aviso novo.
  const resposta = await responderComoAdmin(ch.id, aoMorador, false);
  await admin.from("chamado_mensagens").insert({
    chamado_id: ch.id,
    autor: "admin",
    autor_id: user.id,
    interno: true,
    corpo: `Devolução da caução de ${brl(valor)} ${input.decisao === "confirmada" ? "confirmada" : "não confirmada"} pela Central em ${hojeEmBrasilia(agora)}.${motivo ? ` Motivo: ${motivo}` : ""}`,
  });
  // E1273: a resposta acima É a decisão ("vale" ou "não vale") — o chamado fica resolvido, sem aviso novo de resolvido.
  // ORDEM-DUET 1583: resolve SÓ se a resposta gravou. Se falhou, a decisão de dinheiro fica (não se desfaz), o chamado
  // fica como está, à vista na fila, e o registo diz porquê.
  if (resposta.ok) await resolverChamadoPelaDecisao(admin, { chamadoId: ch.id, autorId: user.id, detalhe: `devolução da caução ${input.decisao === "confirmada" ? "confirmada" : "não confirmada"} pela Central` });
  else console.error(`[E1273] chamado ${ch.id}: devolução da caução decidida, mas a resposta não gravou (${resposta.error}); o chamado não foi resolvido`);
  await resolverAvisosDaReferencia(admin, { eventos: AVISOS_DO_DONO_NA_DISPUTA, refId: a.contrato_id, usuarioId: dono }).catch(() => undefined);
  await enviarSemFalhar(admin, { evento: "caucao_devolucao_decidida", userId: morador, papel: "morador", contratoId: a.contrato_id, url: URL_DO_MORADOR, texto: aoMorador, cta: "Ver a caução" });
  await enviarSemFalhar(admin, { evento: "caucao_devolucao_decidida", userId: dono, papel: "dono", contratoId: a.contrato_id, url: urlDoDono(a.contrato_id), texto: aoDono, cta: input.decisao === "confirmada" ? "Ver a caução" : "Registrar a devolução" });
  return { ok: true };
}
