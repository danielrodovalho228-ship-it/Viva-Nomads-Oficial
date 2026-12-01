// Harness de teste (E1248 PR 1, a máquina da devolução da caução): carrega as AÇÕES REAIS do registro, da resposta, do
// anexo e da decisão da Central (src/lib/data/documentos-actions.ts e src/lib/data/devolucao-caucao-actions.ts) e a
// ROTINA REAL de hora a hora (src/lib/caucao/devolucao-servidor.ts) no node --test, trocando só as bordas por dublês:
//  - os clientes Supabase da sessão e de serviço (globalThis.__e1248Sessao / __e1248Admin, o banco falso do teste);
//  - o portão da equipe (__e1248EhEquipe) e a conta observadora (__e1248Observador: a mensagem de recusa, ou nada);
//  - a abertura do chamado (grava a linha no banco falso e em __e1248Chamados) e a resposta da equipe (__e1248Respostas);
//  - o termo em PDF (__e1248Termos) e a remoção dos metadados da imagem (devolve os bytes, marcados);
//  - o envio do notify: guarda cada chamada (__e1248Envios) e grava o aviso pela gravarAviso REAL, no banco falso; como
//    o notify real, NUNCA lança e devolve o resultado dos canais (ORDEM-DUET 1361).
// As regras, os prazos, a renovação e a resolução dos avisos entram de verdade.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as pr } from "node:path";

const RAIZ = pr(dirname(fileURLToPath(import.meta.url)), "../../../..");
const STUBS = {
  "server-only": `export {};`,
  "next/server": `export function after(fn) { return typeof fn === "function" ? fn() : undefined; }`,
  "next/cache": `export function revalidatePath() {}`,
  "@/lib/supabase/server": `export async function createClient() { return globalThis.__e1248Sessao ?? null; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return globalThis.__e1248Admin ?? null; }`,
  "@/lib/data/admin-guard": `export async function ehAdmin() { return globalThis.__e1248EhEquipe === true; }`,
  "@/lib/qa/observador": `export async function recusaObservador() { return globalThis.__e1248Observador ?? null; }`,
  "@/lib/limites": `export const HORA = 3600; export const DIA = 86400; export async function consumirLimite() { return true; }`,
  // E1261 PR 3 (lote 35): __e1248LimpezaFalha faz a limpeza falhar (a imagem que o servidor não consegue reconverter);
  // __e1248Limpeza (ORDEM-DUET 1436) troca os bytes, para provar que o guardado é o que saiu da limpeza.
  "@/lib/foto-reconversao": `export async function semMetadados(bytes) { (globalThis.__e1248Limpos ??= []).push(bytes.length); return globalThis.__e1248LimpezaFalha ? null : (globalThis.__e1248Limpeza ? globalThis.__e1248Limpeza(bytes) : bytes); }`,
  // E1261 PR 1: o fecho da conferência (R16) — grava fechada_em no banco falso e guarda o pedido (__e1248Fechadas).
  "@/lib/fiscal/conferencia-fechamento": `export async function fecharConferencia(admin, id, motivo) {
    (globalThis.__e1248Fechadas ??= []).push({ id, motivo });
    const { data } = await admin.from("conferencias").update({ fechada_em: new Date().toISOString() }).eq("id", id).is("fechada_em", null).select("id");
    return { fechou: (data ?? []).length > 0 };
  }`,
  "@/lib/fiscal/emitir": `export async function emitirTermoDevolucaoComRegistro(id) { (globalThis.__e1248Termos ??= []).push(id); return null; }
    export async function emitirDoPagamentoComRegistro() { return null; } export async function emitirTermoDevolucao() { return { ok: true }; }
    export async function emitirTermoDoEncerramentoComRegistro(id) { (globalThis.__e1248Termos ??= []).push("encerramento:" + id); return null; }`,
  "@/lib/atendimento/servidor": `export async function avisarUsuario(c, ev) { (globalThis.__e1248AvisosAtendimento ??= []).push({ quem: "usuario", id: c.id, ev }); }
    export async function avisarEquipe(c, motivo) { (globalThis.__e1248AvisosAtendimento ??= []).push({ quem: "equipe", id: c.id, motivo }); }`,
  "@/lib/data/atendimento-actions": `export async function abrirChamado(input) {
    if (globalThis.__e1248FalhaChamado) return { ok: false, error: "Não foi possível abrir o chamado agora. Tente de novo em instantes." };
    (globalThis.__e1248Chamados ??= []).push(input);
    const n = (globalThis.__e1248Chamados).length;
    const numero = "CH-2026-00090" + n;
    const sessao = globalThis.__e1248Sessao;
    const uid = sessao ? (await sessao.auth.getUser()).data.user?.id ?? null : null;
    await globalThis.__e1248Admin.from("chamados").insert({ id: globalThis.crypto.randomUUID(), numero_publico: numero, usuario_id: uid, categoria: input.categoria, assunto: input.assunto ?? null, status: "aberto", contexto_tipo: input.contextoTipo ?? null, contexto_id: input.contextoId ?? null, prioridade: "p2", simulacao: false, prazo_resolucao: "2026-12-20T00:00:00.000Z", criado_em: new Date().toISOString() });
    return { ok: true, numero, aviso: "", emergencia: false };
  }
  export async function responderComoAdmin(id, texto, interno) { if (globalThis.__e1248RespostaFalha) return { ok: false, error: "falha forçada da resposta" }; (globalThis.__e1248Respostas ??= []).push({ id, texto, interno }); return { ok: true }; }`,
  // ORDEM-DUET 1361: como o notify REAL — nunca lança; devolve o resultado dos canais (email: false quando falha) e só
  // grava o aviso do sino quando há userId. __e1248FalhaNotify: nenhum canal e nenhum aviso; __e1248SoSino: o e-mail
  // falha, mas o aviso do sino fica gravado; __e1248FalhaNotifyPara: a lista de userIds para quem nada sai.
  "@/lib/notifications": `import { gravarAviso } from "@/lib/notifications/avisos-servidor";
    export async function notify(p) {
      (globalThis.__e1248Envios ??= []).push(p);
      if (globalThis.__e1248FalhaNotify) return { email: false, whatsapp: false };
      if (globalThis.__e1248FalhaNotifyPara?.includes(p.userId)) return { email: false, whatsapp: false };
      if (p.userId) await gravarAviso({ usuarioId: p.userId, evento: p.event, papel: p.papelAviso, url: p.pushUrl, refId: p.refId, prioridade: p.prioridadeAviso, titulo: p.tituloAviso, texto: p.textoAviso });
      if (globalThis.__e1248SoSino || !p.userId) return { email: false, whatsapp: false };
      // Sem endereço, o e-mail não sai (como o real).
      return { email: !!p.email, whatsapp: false };
    }`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "e1248:" + spec, shortCircuit: true };
  const tentar = (base) => {
    for (const ext of ["", ".ts", ".tsx"]) if (existsSync(base + ext) && /\.\w+$/.test(base + ext)) return pathToFileURL(base + ext).href;
    return null;
  };
  if (spec.startsWith("@/")) {
    const url = tentar(pr(RAIZ, "src", spec.slice(2)));
    if (url) return { url, shortCircuit: true };
  }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:") && !/\.\w+$/.test(spec)) {
    const url = tentar(pr(dirname(fileURLToPath(ctx.parentURL)), spec));
    if (url) return { url, shortCircuit: true };
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("e1248:")) return { format: "module", source: STUBS[url.slice("e1248:".length)], shortCircuit: true };
  return next(url, ctx);
}
