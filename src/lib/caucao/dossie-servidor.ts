import "server-only";
import { gerarPdf } from "@/lib/fiscal/pdf";
import { registrarDocumento } from "@/lib/fiscal/registro";
import { emitidoEmBrasilia, linhaConferir, numeroExibido } from "@/lib/fiscal/prefixos";
import { enderecoDoDocumento, type ArquivoDoDossie } from "@/lib/fiscal/documento";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { SITE_URL } from "@/lib/site";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { diaDoCorte, valorDaCaucaoRecebida } from "./devolucao-nos-prazos";
import { fimDoPrazoDeResposta, prazoDeRespostaTerminou } from "./devolucao-maquina";
import { prazosDaSaida } from "./prazos";
import { TIPOS_DO_DESCONTO } from "./parecer";
import { totalConfirmado } from "./devolucao-nos-itens";
import { prepararParaODossie } from "./dossie-fotos";
import { conteudoDoDossie, eventosDaLinhaDoTempo, marcaDaLinhaDoTempo, versaoDoDossie, type FatosDaLinhaDoTempo, type FatosDoDossie } from "./dossie";

/*
  E1261 PR 3 — o dossiê da caução, gerado, guardado e entregue (ESPEC-E1261 v21, 10.5; lotes 28 e 32; PRONTIDAO-E1261-PR3-v7,
  3.1). Só as duas partes o baixam, e só com a chave (F29).
   - Versão nova só se a linha do tempo mudou desde a última; senão, entrega a última, com o mesmo ficheiro (F30, F31).
   - Cada versão é um documento registado DOS (o número da primeira, a versão seguinte), guardado no cofre dos documentos
     com o molde da emissão dos recibos e do termo (src/lib/fiscal/emitir.ts): registar, subir, gravar; se a subida ou a
     gravação falhar, o registo fica anulado e o ficheiro sai.
   - As fotos e os comprovantes guardados lêem-se e nunca se reescrevem: o PDF leva uma cópia (dossie-fotos.ts).
   - Só os nomes das partes, nunca contato nem documento (F35).
*/
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente de serviço e o banco falso das travas
type Admin = any;
type Resultado = { ok: true; bytes: Uint8Array; versao: number; nome: string; geradoEm: string } | { ok: false; motivo: "nao_encontrado" | "falhou" };
/** O cofre dos documentos (o de src/lib/fiscal/emitir.ts:30). */
const BUCKET_DOCUMENTOS = "documentos";
/** O cofre das fotos da conferência e dos comprovantes (o do E1248 e do PR 1). */
const BUCKET_DAS_PROVAS = "conferencia";

const rotuloDoTipo = (c: string) => TIPOS_DO_DESCONTO.find((t) => t.valor === c)?.rotulo ?? c;

async function baixar(admin: Admin, caminho: string | null): Promise<ArquivoDoDossie> {
  if (!caminho) return { tipo: "formato" };
  try {
    const { data } = await admin.storage.from(BUCKET_DAS_PROVAS).download(caminho);
    if (!data) return { tipo: "formato" };
    return await prepararParaODossie({ bytes: new Uint8Array(await data.arrayBuffer()), mime: null });
  } catch {
    return { tipo: "formato" };
  }
}

/** Os factos do dossiê, lidos do banco (sem ficheiros); null: quem pede não é parte, ou não há contrato. */
async function lerFatos(admin: Admin, contratoId: string, uid: string, agora: Date) {
  const { data: c, error } = await admin.from("contratos").select("id, tenant_id, properties(owner_id, title, address, exact_address, city, state), contrato_blocos(inicio, fim)").eq("id", contratoId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!c) return null;
  const imovel = c.properties as { owner_id: string; title: string | null; address: string | null; exact_address: string | null; city: string | null; state: string | null } | null;
  const dono = imovel?.owner_id ?? null;
  const morador = (c.tenant_id as string | null) ?? null;
  if (!dono || !morador || (uid !== dono && uid !== morador)) return null;
  const [perfis, prazo, itens, conf, acertos, propostas, arquivamentos, caucao] = await Promise.all([
    admin.from("profiles").select("id, full_name").in("id", [dono, morador]),
    admin.from("caucao_prazos").select("saida_em, parecer_em, aviso_parecer_em, respostas_em, liberacao_integral_em, liberacao_motivo, disputa_fim_em, disputa_saida, disputa_valor, disputa_registrado_papel, aviso_arquivamento_em").eq("contrato_id", contratoId).maybeSingle(),
    admin.from("caucao_desconto_itens").select("id, categoria, comodo, valor, status, status_antes_retirada, retirado_em, contestacao_texto, foto_entrada_path, foto_saida_path, comprovante_path, criado_em").eq("contrato_id", contratoId).order("criado_em", { ascending: true }),
    admin.from("conferencias").select("fechada_em").eq("contrato_id", contratoId).eq("tipo", "saida").maybeSingle(),
    admin.from("caucao_acertos").select("id, created_at, valor_devolvido, data_devolucao, meio, status, confirmado_em, confirmacao_via").eq("contrato_id", contratoId),
    admin.from("caucao_propostas_acordo").select("papel, valor, status, criada_em, respondida_em").eq("contrato_id", contratoId),
    admin.from("caucao_disputa_arquivamentos").select("arquivada_em, retomada_em, retomada_papel").eq("contrato_id", contratoId),
    valorDaCaucaoRecebida(admin, contratoId),
  ]);
  for (const r of [perfis, prazo, itens, conf, acertos, propostas, arquivamentos]) if (r.error) throw new Error(r.error.message);
  if (caucao == null) throw new Error("a caução não foi lida");
  const p = prazo.data as Record<string, string | number | null> | null;
  if (!p) return null;
  const nome = (id: string) => (((perfis.data ?? []) as { id: string; full_name: string | null }[]).find((x) => x.id === id)?.full_name ?? "").trim() || "Não informado";
  const lista = (itens.data ?? []) as Record<string, string | number | null>[];
  const respostaDe = (i: Record<string, unknown>) => (i.status === "retirado" ? i.status_antes_retirada : i.status) as string | null;
  const aviso = (p.aviso_parecer_em as string | null) ?? null;
  const blocos = (c.contrato_blocos ?? []) as { inicio: string | null }[];
  const linha: FatosDaLinhaDoTempo = {
    saida: (p.saida_em as string | null) ?? null,
    conferenciaSaidaFechadaEm: ((conf.data as { fechada_em?: string | null } | null)?.fechada_em as string | null) ?? null,
    parecer: p.parecer_em ? { em: String(p.parecer_em), n: lista.length, soma: lista.reduce((s, i) => s + Math.round(Number(i.valor) * 100), 0) / 100 } : null,
    liberacaoSilencio: p.liberacao_motivo === "silencio" && p.liberacao_integral_em && p.saida_em ? { em: String(p.liberacao_integral_em), parecerAte: prazosDaSaida(String(p.saida_em)).parecerAte } : null,
    retiradas: lista.filter((i) => i.status === "retirado" && i.retirado_em).map((i) => ({ em: String(i.retirado_em), tipo: rotuloDoTipo(String(i.categoria)), comodo: String(i.comodo), valor: Number(i.valor) })),
    todosRetiradosEm: p.liberacao_motivo === "descontos_retirados" && p.liberacao_integral_em ? String(p.liberacao_integral_em) : null,
    respostas: p.respostas_em ? { em: String(p.respostas_em), aceitos: lista.filter((i) => respostaDe(i) === "aceito").length, contestados: lista.filter((i) => respostaDe(i) === "contestado").length } : null,
    fimDoPrazoSemRespostaEm: !p.respostas_em && aviso && lista.length && prazoDeRespostaTerminou(aviso, agora) ? fimDoPrazoDeResposta(aviso).toISOString() : null,
    devolucoes: ((acertos.data ?? []) as Record<string, string | number | null>[]).map((a) => ({
      registradaEm: String(a.created_at),
      valor: Number(a.valor_devolvido ?? 0),
      data: String(a.data_devolucao ?? a.created_at).slice(0, 10),
      meio: String(a.meio ?? "outro"),
      confirmadaEm: a.status === "devolvida_integral" || a.status === "desconto_confirmado" ? ((a.confirmado_em as string | null) ?? null) : null,
      via: (a.confirmacao_via as string | null) ?? null,
    })),
    propostas: ((propostas.data ?? []) as { papel: "dono" | "morador"; valor: number; status: string; criada_em: string; respondida_em: string | null }[]).map((x) => ({ em: x.criada_em, papel: x.papel, valor: Number(x.valor), status: x.status, respondidaEm: x.respondida_em })),
    resultado: p.disputa_fim_em && (p.disputa_saida === "vistoriador" || p.disputa_saida === "juizado") ? { em: String(p.disputa_fim_em), saida: p.disputa_saida, papel: p.disputa_registrado_papel as "dono" | "morador", valor: Number(p.disputa_valor) } : null,
    avisosDeArquivamento: p.aviso_arquivamento_em ? [String(p.aviso_arquivamento_em)] : [],
    arquivamentos: ((arquivamentos.data ?? []) as { arquivada_em: string; retomada_em: string | null; retomada_papel: "dono" | "morador" | null }[]).map((a) => ({ em: a.arquivada_em, retomadaEm: a.retomada_em, retomadaPapel: a.retomada_papel })),
  };
  const eventos = eventosDaLinhaDoTempo(linha);
  const fatos: Omit<FatosDoDossie, "itens" | "geradoEm"> = {
    contratoRef: numeroPublicoContrato(contratoId),
    proprietario: nome(dono),
    morador: nome(morador),
    imovel: imovel ? enderecoDoDocumento(imovel) : "—",
    entrada: blocos.map((b) => b.inicio).filter((x): x is string => !!x).sort()[0] ?? null,
    saida: (p.saida_em as string | null) ?? null,
    caucao,
    devolvido: totalConfirmado((acertos.data ?? []) as { id: string; status: string; valor_devolvido: number | null }[]),
    contestarAte: aviso ? fimDoPrazoDeResposta(aviso).toISOString() : null,
    janelaTerminou: !!aviso && prazoDeRespostaTerminou(aviso, agora),
    eventos,
  };
  return { dono, morador, fatos, lista, marca: marcaDaLinhaDoTempo(eventos) };
}

/** O dossiê que a parte `uid` pede: a última versão, se a linha do tempo não mudou; senão, a seguinte, gerada e guardada. */
export async function dossieDaCaucao(admin: Admin, i: { contratoId: string; uid: string }, agora: Date = new Date()): Promise<Resultado> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return { ok: false, motivo: "nao_encontrado" };
  try {
    const lido = await lerFatos(admin, i.contratoId, i.uid, agora);
    if (!lido) return { ok: false, motivo: "nao_encontrado" };
    const nomeDo = (versao: number) => `dossie-caucao-${lido.fatos.contratoRef}-v${versao}.pdf`;
    const { data: ultimas, error: e1 } = await admin.from("caucao_dossies").select("versao, marca_linha_do_tempo, pdf_path, gerado_em").eq("contrato_id", i.contratoId).order("versao", { ascending: false }).limit(1);
    if (e1) throw new Error(e1.message);
    const u = ((ultimas ?? []) as { versao: number; marca_linha_do_tempo: string; pdf_path: string; gerado_em: string }[])[0] ?? null;
    const decisao = versaoDoDossie(u ? { versao: Number(u.versao), marcaLinhaDoTempo: u.marca_linha_do_tempo, caminho: u.pdf_path } : null, lido.marca);
    if (decisao.acao === "entregar") {
      const { data } = await admin.storage.from(BUCKET_DOCUMENTOS).download(decisao.caminho);
      if (!data) return { ok: false, motivo: "falhou" };
      return { ok: true, bytes: new Uint8Array(await data.arrayBuffer()), versao: decisao.versao, nome: nomeDo(decisao.versao), geradoEm: u!.gerado_em };
    }

    // Gerar: as fotos e os comprovantes, como cópias para o PDF (o guardado não muda).
    const itens = await Promise.all(
      lido.lista.map(async (x, k) => ({
        k: k + 1,
        tipo: rotuloDoTipo(String(x.categoria)),
        comodo: String(x.comodo),
        valor: Number(x.valor),
        status: String(x.status),
        statusAntes: (x.status_antes_retirada as string | null) ?? null,
        retiradoEm: (x.retirado_em as string | null) ?? null,
        motivo: (x.contestacao_texto as string | null) ?? null,
        fotoEntrada: await baixar(admin, (x.foto_entrada_path as string | null) ?? null),
        fotoSaida: await baixar(admin, (x.foto_saida_path as string | null) ?? null),
        comprovante: x.comprovante_path ? await baixar(admin, String(x.comprovante_path)) : null,
      })),
    );
    const geradoEm = agora.toISOString();
    const reg = await registrarDocumento(admin, {
      prefixo: "DOS",
      tipo: "dossie_caucao",
      ref: { tabela: "contratos", id: i.contratoId },
      partes: [lido.dono, lido.morador],
      emitidoPor: i.uid,
      novaVersao: true,
      conteudo: ({ numero, versao, codigo }) =>
        gerarPdf(conteudoDoDossie({ ...lido.fatos, itens, geradoEm, cabecalho: { marca: "plataforma", numero: numeroExibido(numero, versao), emitidoEm: emitidoEmBrasilia(geradoEm), conferir: linhaConferir(SITE_URL, codigo) } })),
    });
    const bytes = reg.bytes as Uint8Array;
    const caminho = `caucao/${i.contratoId}/${reg.numero}-v${reg.versao}.pdf`;
    const anular = (motivo: string) =>
      admin.from("documentos_registro").update({ status: "anulado", anulado_motivo: `Falha ao guardar o dossiê: ${motivo}`.slice(0, 300) }).eq("id", reg.id).then(undefined, () => null);
    const { error: eUp } = await admin.storage.from(BUCKET_DOCUMENTOS).upload(caminho, bytes, { contentType: "application/pdf", upsert: false });
    if (eUp) {
      await anular(eUp.message);
      return { ok: false, motivo: "falhou" };
    }
    const { error: eIns } = await admin.from("caucao_dossies").insert({ contrato_id: i.contratoId, versao: reg.versao, numero: reg.numero, documento_id: reg.id, pdf_path: caminho, marca_linha_do_tempo: lido.marca, hash_sha256: reg.hash, gerado_em: geradoEm, gerado_por: i.uid });
    if (eIns) {
      // Duas gerações ao mesmo tempo da mesma linha do tempo: a outra ganhou (a marca é única). O registo desta fica anulado
      // com o motivo; o ficheiro não se apaga (só a emissão dos recibos apaga do cofre — a guarda do Prompt 56) e nada o aponta.
      await anular(eIns.message);
      return { ok: false, motivo: "falhou" };
    }
    return { ok: true, bytes, versao: reg.versao, nome: nomeDo(reg.versao), geradoEm };
  } catch (e) {
    console.error("[caucao-dossie] o dossiê não saiu:", e instanceof Error ? e.message : e);
    return { ok: false, motivo: "falhou" };
  }
}
