import "server-only";
import { SEGUNDOS_LINK_DOCUMENTO } from "@/lib/fiscal/acesso-documento";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/notifications/email";
import { emailDocumentoFiscal, nomeDoPdf } from "@/lib/notifications/montar-email";
import { SITE_URL } from "@/lib/site";
import { linhaDeConfirmacao } from "@/lib/caucao/devolucao-maquina";
import { conteudoDocumento, enderecoDoDocumento, NUMERO_PROVISORIO, ROTULO_TIPO, temContato, textoDocumento, type DadosDocumento, type TipoDocumento } from "@/lib/fiscal/documento";
import { envioConfirmado, motivoFalhaEnvio, resultadoEnvio, type EnvioDestinatario } from "@/lib/fiscal/envio";
import { gerarPdf } from "@/lib/fiscal/pdf";
import { registrarDocumento } from "@/lib/fiscal/registro";
import type { Prefixo } from "@/lib/fiscal/prefixos";
import { rotuloPagamentoBloco } from "@/lib/pagamento-bloco";
import { parteDaColuna } from "@/lib/pagamento-componentes";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { motivoDeRegistroAnulado } from "@/lib/fiscal/fila-falhas";
import { duplicidadeDeRecibo, MOTIVO_DUPLICIDADE } from "@/lib/fiscal/duplicidade";
import { linhaDoEncerramento } from "@/lib/fiscal/documento";
import { contaDaCaucaoNosItens } from "@/lib/caucao/devolucao-nos-prazos";
import { encerraSemDevolucaoNova, termoDosItensDaDevolucao } from "@/lib/caucao/devolucao-nos-itens";
import { dadosFiscaisCompletos, MOTIVO_SEM_DADOS_FISCAIS } from "@/lib/fiscal/dados-fiscais";

const diaDeBrasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/**
 * Emissão dos documentos da plataforma (SÓ servidor): recibo de aluguel,
 * comprovante de caução e termo de devolução. Idempotente por pagamento/acerto
 * (o banco tem unique por tipo + origem). Grava o RETRATO da emissão, o PDF no
 * bucket privado "documentos" e manda o PDF por e-mail às duas partes.
 * Nunca lança: falha vira log (o registro do pagamento já está salvo).
 */

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Resultado = { ok: true; id: string; numero: string; envio?: EnvioDestinatario[] } | { ok: false; motivo: string };

export const BUCKET_DOCUMENTOS = "documentos";

/** A origem de um documento: o pagamento, o acerto (a devolução) ou, no termo do encerramento (E1261 PR 3), o contrato. */
type Origem = { pagamentoId?: string; acertoId?: string; encerramentoContratoId?: string };
const colunaDaOrigem = (o: Origem): { coluna: "pagamento_id" | "acerto_id" | "encerramento_contrato_id"; id: string } =>
  o.pagamentoId ? { coluna: "pagamento_id", id: o.pagamentoId } : o.acertoId ? { coluna: "acerto_id", id: o.acertoId } : { coluna: "encerramento_contrato_id", id: o.encerramentoContratoId as string };


interface Partes {
  contratoId: string;
  /** Frente 3 (t227): o imóvel do contrato — a guarda de duplicidade compara por ele. */
  propertyId: string | null;
  ownerId: string;
  tenantId: string;
  locador: { nome: string; doc: string | null; email: string | null };
  locatario: { nome: string; doc: string | null; email: string | null };
  imovelEndereco: string;
  /** E1460 fatia 2: o proprietário tem nome e documento completo? Sem isso, o recibo e o comprovante não saem. */
  locadorFiscalOk: boolean;
}

/** Contrato → partes e imóvel, lidos AGORA (viram o retrato do documento). */
async function partesDoContrato(admin: Admin, contratoId: string): Promise<Partes | null> {
  const { data: c } = await admin
    .from("contratos")
    .select("id, tenant_id, property_id, properties!inner(owner_id, title, address, exact_address, city, state)")
    .eq("id", contratoId)
    .maybeSingle();
  if (!c) return null;
  const p = c.properties as unknown as { owner_id: string; title: string | null; address: string | null; exact_address: string | null; city: string | null; state: string | null };
  const { data: perfis } = await admin.from("profiles").select("id, full_name, cpf, cnpj, email, person_type, company_name, cpf_representante").in("id", [p.owner_id, c.tenant_id as string]);
  const perfil = (id: string) => {
    const x = (perfis ?? []).find((r) => r.id === id);
    return { nome: ((x?.full_name as string) || "").trim() || "Não informado", doc: ((x?.cnpj as string) || (x?.cpf as string) || null) ?? null, email: (x?.email as string) ?? null };
  };
  // Endereço do documento (Prompt 56): o exato, o bairro (properties.address) e cidade/UF, como no modelo aprovado.
  // Antes, com o exato preenchido, o bairro sumia; sem o exato, ficava só "bairro, cidade".
  const endereco = enderecoDoDocumento(p);
  const perfilDoDono = (perfis ?? []).find((r) => r.id === p.owner_id) as Parameters<typeof dadosFiscaisCompletos>[0] | undefined;
  return { contratoId, propertyId: (c.property_id as string | null) ?? null, ownerId: p.owner_id, tenantId: c.tenant_id as string, locador: perfil(p.owner_id), locatario: perfil(c.tenant_id as string), imovelEndereco: endereco, locadorFiscalOk: dadosFiscaisCompletos(perfilDoDono) };
}

async function emitir(
  admin: Admin,
  tipo: TipoDocumento,
  origem: Origem,
  partes: Partes,
  extra: Pick<DadosDocumento, "periodoInicio" | "periodoFim" | "valor" | "encargos" | "dataPagamento" | "forma" | "caucaoTotal" | "confirmadoEm" | "rotuloPagamento" | "confirmacao" | "termoDosItens" | "itensRetidos" | "chavesEntreguesEm">
): Promise<Resultado> {
  // Idempotente: já emitido para esta origem → devolve o existente.
  const { coluna, id: idDaOrigem } = colunaDaOrigem(origem);
  const { data: existente, error: erroExistente } = await admin
    .from("documentos_fiscais")
    .select("id, numero")
    .eq("tipo", tipo)
    .eq(coluna, idDaOrigem)
    .maybeSingle();
  // Achado 96: sem saber se já existe, não emite — senão sai um 2º recibo, com número novo, para o mesmo pagamento.
  if (erroExistente) return { ok: false, motivo: "não foi possível conferir se o documento já existe" };
  if (existente) return { ok: true, id: existente.id as string, numero: existente.numero as string };

  // E546: um recibo/comprovante igual a um VÁLIDO já emitido (mesmo dono, morador, imóvel e valor, período sobreposto)
  // não sai — foi o par REC-2026-000004/000005 de 19/10 (dois pagamentos da mesma estadia em contratos refeitos).
  if (tipo === "recibo_aluguel" || tipo === "comprovante_caucao") {
    const { data: validos, error: erroValidos } = await admin
      .from("documentos_fiscais")
      .select("numero, owner_id, tenant_id, imovel_endereco, valor, periodo_inicio, periodo_fim, contratos!contrato_id(property_id)")
      .eq("tipo", tipo)
      .eq("owner_id", partes.ownerId)
      .eq("tenant_id", partes.tenantId)
      .is("anulado_em", null);
    if (erroValidos) return { ok: false, motivo: "não foi possível conferir se o documento já existe" };
    const repetido = duplicidadeDeRecibo(
      { ownerId: partes.ownerId, tenantId: partes.tenantId, imovelEndereco: partes.imovelEndereco, propertyId: partes.propertyId, valor: Number(extra.valor), periodoInicio: extra.periodoInicio ?? null, periodoFim: extra.periodoFim ?? null },
      ((validos ?? []) as unknown as { numero: string; owner_id: string; tenant_id: string; imovel_endereco: string | null; valor: number; periodo_inicio: string | null; periodo_fim: string | null; contratos: { property_id: string | null } | null }[]).map((v) => ({
        numero: v.numero,
        ownerId: v.owner_id,
        tenantId: v.tenant_id,
        imovelEndereco: v.imovel_endereco ?? "",
        propertyId: v.contratos?.property_id ?? null,
        valor: Number(v.valor),
        periodoInicio: v.periodo_inicio,
        periodoFim: v.periodo_fim,
      })),
    );
    if (repetido) return { ok: false, motivo: `${MOTIVO_DUPLICIDADE}: igual ao ${repetido.numero}` };
  }

  const agora = new Date();
  const dados: DadosDocumento = {
    tipo,
    numero: NUMERO_PROVISORIO,
    emitidoEm: agora.toISOString(),
    locador: { nome: partes.locador.nome, doc: partes.locador.doc },
    locatario: { nome: partes.locatario.nome, doc: partes.locatario.doc },
    imovelEndereco: partes.imovelEndereco,
    contratoRef: numeroPublicoContrato(partes.contratoId),
    conferirUrl: `${SITE_URL}/conferir`,
    siteUrl: SITE_URL,
    ...extra,
  };
  // A trava de contato roda com o número PROVISÓRIO, antes de reservar o definitivo: a tentativa que falha não queima
  // número (a lacuna 000001–000003 de 19/10 veio daí). temContato ignora o número e a URL de conferência, então o
  // resultado é o mesmo com o número definitivo.
  if (temContato(textoDocumento(conteudoDocumento(dados)))) return { ok: false, motivo: "documento traria contato" };

  // Número, código e hash pelo registro único (Prompt 56): o PDF é montado com o número e o código impressos.
  const docId = randomUUID();
  let pdf: Uint8Array;
  let reg: Awaited<ReturnType<typeof registrarDocumento>>;
  try {
    reg = await registrarDocumento(admin, {
      prefixo: PREFIXO_DO_TIPO[tipo],
      tipo,
      ref: { tabela: "documentos_fiscais", id: docId },
      partes: [partes.ownerId, partes.tenantId],
      conteudo: async ({ numero, codigo }) => {
        dados.numero = numero;
        dados.codigo = codigo;
        dados.conferirUrl = `${SITE_URL}/conferir/${codigo}`;
        return gerarPdf(conteudoDocumento(dados));
      },
    });
    pdf = reg.bytes as Uint8Array;
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : "numeração indisponível" };
  }
  const ano = Number(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo", year: "numeric" }));
  const caminho = `${ano}/${tipo}/${dados.numero}.pdf`;
  // Registrado e não guardado: o registro fica ANULADO com o motivo (nada se apaga e a sequência não ganha buraco).
  const anularRegistro = (motivo: string) =>
    admin.from("documentos_registro").update({ status: "anulado", anulado_motivo: `Falha ao guardar o documento: ${motivo}`.slice(0, 300) }).eq("id", reg.id).then(undefined, () => null);

  const { error: eUp } = await admin.storage.from(BUCKET_DOCUMENTOS).upload(caminho, pdf, { contentType: "application/pdf", upsert: false });
  if (eUp) {
    await anularRegistro(eUp.message);
    return { ok: false, motivo: `upload: ${eUp.message}` };
  }

  const { data: doc, error: eIns } = await admin
    .from("documentos_fiscais")
    .insert({
      id: docId,
      tipo,
      numero: dados.numero,
      ano,
      contrato_id: partes.contratoId,
      pagamento_id: origem.pagamentoId ?? null,
      acerto_id: origem.acertoId ?? null,
      // E1261 PR 3 (lote 31): o termo final sem devolução nova, um por contrato.
      ...(origem.encerramentoContratoId ? { encerramento_contrato_id: origem.encerramentoContratoId } : {}),
      owner_id: partes.ownerId,
      tenant_id: partes.tenantId,
      locador_nome: partes.locador.nome,
      locador_doc: partes.locador.doc,
      locatario_nome: partes.locatario.nome,
      locatario_doc: partes.locatario.doc,
      imovel_endereco: partes.imovelEndereco,
      contrato_ref: dados.contratoRef,
      periodo_inicio: extra.periodoInicio,
      periodo_fim: extra.periodoFim,
      valor: extra.valor,
      encargos: extra.encargos,
      hash: reg.hash,
      codigo_verificacao: reg.codigo,
      pdf_path: caminho,
    })
    .select("id")
    .single();
  if (eIns || !doc) {
    await admin.storage.from(BUCKET_DOCUMENTOS).remove([caminho]).catch(() => null);
    await anularRegistro(eIns?.message ?? "registro");
    // #4621 (Pista 3): duas emissões em paralelo da mesma origem (gravar o nome e o documento, duas abas) — a outra gravou
    // primeiro (unique tipo + origem, 0074). O documento existe: devolve-o, como o idempotente do início, e a fila não
    // reabre a linha que a outra já fechou. Outro 23505 (o número) não acha documento desta origem e segue como falha.
    if (eIns?.code === "23505") {
      const { data: outro } = await admin.from("documentos_fiscais").select("id, numero").eq("tipo", tipo).eq(coluna, idDaOrigem).maybeSingle();
      if (outro) return { ok: true, id: outro.id as string, numero: outro.numero as string };
    }
    return { ok: false, motivo: `registro: ${eIns?.message ?? "falhou"}` };
  }

  const envio = await enviarDocumento(admin, { id: doc.id as string, tipo, numero: dados.numero, contratoRef: dados.contratoRef, conferirUrl: dados.conferirUrl }, partes, pdf);
  return { ok: true, id: doc.id as string, numero: dados.numero, envio };
}

/** Evento do e-mail na caixa de e-mails de teste, por tipo de documento. */
/** Prefixo do registro (Prompt 56) por tipo de documento fiscal. */
const PREFIXO_DO_TIPO: Record<TipoDocumento, Prefixo> = {
  recibo_aluguel: "REC",
  comprovante_caucao: "CAU",
  termo_devolucao_caucao: "DEV",
};

const EVENTO_CAIXA: Record<TipoDocumento, string> = {
  recibo_aluguel: "recibo_emitido",
  comprovante_caucao: "comprovante_caucao_emitido",
  termo_devolucao_caucao: "termo_devolucao",
};

interface DocParaEnvio {
  id: string;
  tipo: TipoDocumento;
  numero: string;
  contratoRef: string;
  conferirUrl: string;
}

/**
 * PDF por e-mail às duas partes (cada uma recebe o mesmo documento) e o resultado POR DESTINATÁRIO em
 * documentos_fiscais.envio ({ papel, status, resend_id, erro, em } — nunca o endereço). enviado_em só é gravado
 * quando TODOS os destinatários têm envio confirmado pelo Resend (id devolvido); simulado ou recusado não conta.
 * `apenas` limita o reenvio a quem ainda não recebeu.
 */
async function enviarDocumento(admin: Admin, doc: DocParaEnvio, partes: Pick<Partes, "locador" | "locatario">, pdf: Uint8Array, apenas?: Set<EnvioDestinatario["papel"]>, anterior: EnvioDestinatario[] = []): Promise<EnvioDestinatario[]> {
  const rotulo = ROTULO_TIPO[doc.tipo];
  const anexo = [{ filename: nomeDoPdf(doc.tipo, doc.numero), content: Buffer.from(pdf).toString("base64") }];
  const envio: EnvioDestinatario[] = anterior.filter((e) => apenas && !apenas.has(e.papel));
  for (const [papel, p] of [["locador", partes.locador], ["locatario", partes.locatario]] as const) {
    if (apenas && !apenas.has(papel)) continue;
    if (!p.email) {
      envio.push({ papel, status: "erro", resend_id: null, erro: "sem e-mail no cadastro", em: new Date().toISOString() });
      continue;
    }
    // O número fica no corpo (bloco de dados) e no anexo, nunca no assunto (rota rápida dos e-mails, item 2).
    const m = emailDocumentoFiscal(SITE_URL, { tipo: doc.tipo, rotulo, numero: doc.numero, contratoRef: doc.contratoRef, conferirUrl: doc.conferirUrl, papel });
    const r = await sendEmail({
      to: p.email,
      subject: m.assunto,
      html: m.html,
      text: m.text,
      attachments: anexo,
      evento: EVENTO_CAIXA[doc.tipo],
      imagem: m.imagem,
    }).catch((e: unknown) => ({ demo: false, error: `falha no envio: ${e instanceof Error ? e.name : "erro"}` }));
    envio.push(resultadoEnvio(papel, r));
  }
  envio.sort((a, b) => a.papel.localeCompare(b.papel));
  const { error } = await admin
    .from("documentos_fiscais")
    .update({ envio, enviado_em: envioConfirmado(envio) ? new Date().toISOString() : null })
    .eq("id", doc.id);
  if (error) console.error(`[documentos] ${doc.numero}: registro do envio falhou: ${error.message}`);
  return envio;
}

/**
 * "Reenviar e-mail" (fila "Documentos com falha"): manda de novo o MESMO documento — o PDF guardado no bucket, o
 * mesmo número e o mesmo código de conferência —, sem emitir documento novo. Só a quem ainda não tem envio
 * confirmado (os dois, num documento sem registro de envio, como os emitidos antes deste registro).
 */
export async function reenviarEmailDoDocumento(
  documentoId: string,
  /** L2-B item 14: o admin pede "Reenviar e-mail" na aba Emitidos → manda de novo às DUAS partes, mesmo a quem já recebeu. */
  opcoes: { todos?: boolean } = {},
): Promise<{ ok: true; numero: string; envio: EnvioDestinatario[] } | { ok: false; motivo: string }> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, motivo: "sem servidor" };
  const { data: d } = await admin
    .from("documentos_fiscais")
    .select("id, tipo, numero, contrato_id, contrato_ref, codigo_verificacao, pdf_path, envio, anulado_em, pagamento_id, acerto_id")
    .eq("id", documentoId)
    .maybeSingle();
  if (!d) return { ok: false, motivo: "documento não encontrado" };
  if (d.anulado_em) return { ok: false, motivo: "documento anulado" };
  const partes = await partesDoContrato(admin, d.contrato_id as string);
  if (!partes) return { ok: false, motivo: "contrato não encontrado" };
  const { data: arquivo, error: eDown } = await admin.storage.from(BUCKET_DOCUMENTOS).download(d.pdf_path as string);
  if (eDown || !arquivo) return { ok: false, motivo: `PDF guardado indisponível: ${eDown?.message ?? "vazio"}` };
  const pdf = new Uint8Array(await arquivo.arrayBuffer());
  const anterior = (Array.isArray(d.envio) ? d.envio : []) as EnvioDestinatario[];
  const faltam = new Set<EnvioDestinatario["papel"]>((["locador", "locatario"] as const).filter((papel) => opcoes.todos || !anterior.some((e) => e.papel === papel && e.status === "enviado")));
  if (!faltam.size) return { ok: true, numero: d.numero as string, envio: anterior };
  const envio = await enviarDocumento(
    admin,
    { id: d.id as string, tipo: d.tipo as TipoDocumento, numero: d.numero as string, contratoRef: d.contrato_ref as string, conferirUrl: `${SITE_URL}/conferir/${d.codigo_verificacao as string}` },
    partes,
    pdf,
    faltam,
    anterior,
  );
  const origem = d.pagamento_id ? { pagamentoId: d.pagamento_id as string } : { acertoId: d.acerto_id as string };
  await registrarResultado(admin, origem, { ok: true, id: d.id as string, numero: d.numero as string, envio });
  return { ok: true, numero: d.numero as string, envio };
}

/** Pagamento confirmado pelo inquilino → recibo (aluguel) ou comprovante (caução). */
export async function emitirDoPagamento(pagamentoId: string): Promise<Resultado> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, motivo: "sem servidor" };
  try {
    const { data: pg, error: erroPg } = await admin
      .from("pagamentos_bloco")
      .select("id, contrato_id, bloco_id, tipo, parte, valor, forma, data_pagamento, confirmado_pelo_inquilino, anulado_em, encargos, contrato_blocos(numero_bloco, meses, inicio, fim), contratos(aluguel_mensal, prazo_total_dias)")
      .eq("id", pagamentoId)
      .maybeSingle();
    if (erroPg) return { ok: false, motivo: "não foi possível ler o pagamento" };
    if (!pg || !pg.confirmado_pelo_inquilino) return { ok: false, motivo: "pagamento não confirmado pelo inquilino" };
    // Registro anulado (duplicidade, 0182): não gera documento nem volta para a fila.
    if (pg.anulado_em) return { ok: false, motivo: "pagamento anulado" };
    const partes = await partesDoContrato(admin, pg.contrato_id as string);
    if (!partes) return { ok: false, motivo: "contrato não encontrado" };
    // E1460 fatia 2: sem o nome e o documento do proprietário, não sai recibo com campos em branco ("Não informado"):
    // a emissão para com o motivo (fila do admin e pendência na conta do proprietário) e sai quando os dados chegam.
    if (!partes.locadorFiscalOk) return { ok: false, motivo: MOTIVO_SEM_DADOS_FISCAIS };
    const bloco = pg.contrato_blocos as unknown as { numero_bloco: number | null; meses: number | null; inicio: string | null; fim: string | null } | null;
    const contrato = pg.contratos as unknown as { aluguel_mensal: number | null; prazo_total_dias: number | null } | null;
    const encargos = Array.isArray(pg.encargos) ? (pg.encargos as { rotulo: string; valor: number }[]).filter((e) => e && e.rotulo && Number(e.valor) >= 0).map((e) => ({ rotulo: String(e.rotulo).slice(0, 60), valor: Number(e.valor) })) : [];
    return await emitir(admin, pg.tipo === "caucao" ? "comprovante_caucao" : "recibo_aluguel", { pagamentoId }, partes, {
      periodoInicio: bloco?.inicio ?? null,
      periodoFim: bloco?.fim ?? null,
      valor: Number(pg.valor),
      encargos: pg.tipo === "caucao" ? [] : encargos,
      dataPagamento: pg.data_pagamento as string,
      forma: pg.forma as string,
      caucaoTotal: null,
      confirmadoEm: null,
      rotuloPagamento: rotuloPagamentoBloco({
        tipo: pg.tipo as string,
        valor: Number(pg.valor),
        bloco: bloco?.numero_bloco ? { numero: Number(bloco.numero_bloco), meses: Number(bloco.meses ?? 1), inicio: bloco.inicio, fim: bloco.fim } : null,
        valorMensal: contrato?.aluguel_mensal == null ? null : Number(contrato.aluguel_mensal),
        // E1072 (fatia 2): o recibo do registro complementar diz que o é e traz o total dele. A parte é a da coluna
        // registada (ORDEM-DUET-1104), nunca a ordem dos registros.
        parte: pg.tipo === "caucao" ? 1 : parteDaColuna(pg.parte),
        total: Math.round((Number(pg.valor) + encargos.reduce((s, e) => s + e.valor, 0)) * 100) / 100,
        // E1067 (fusão): o prazo do contrato decide "em dias"; o recibo leva a conta (ORDEM-DUET-1140, decisão 2). Só os
        // recibos emitidos DEPOIS do merge: os emitidos são PDFs guardados (decisão 4).
        prazoTotalDias: Number(contrato?.prazo_total_dias) || 0,
        comConta: true,
      }),
    });
  } catch (e) {
    console.error("[documentos] recibo:", e instanceof Error ? e.message : e);
    return { ok: false, motivo: "falha" };
  }
}

/**
 * Falha visível (jornada de assinatura, 19/10): toda emissão que não deu certo vira uma linha em documentos_falhas,
 * com o motivo, para a fila "Documentos com falha" do admin (botão "Emitir de novo"); a que deu certo depois fecha
 * a linha. Antes a falha sumia num console.error e ninguém via que o recibo não tinha saído.
 */
async function registrarResultado(admin: Admin, origem: Origem, r: Resultado): Promise<void> {
  const { coluna, id } = colunaDaOrigem(origem);
  try {
    // Emitido, mas o e-mail não saiu para alguém: a linha é da etapa "envio" ("Reenviar e-mail", sem documento novo).
    const falhaEnvio = r.ok && r.envio ? motivoFalhaEnvio(r.envio) : null;
    if (r.ok && !falhaEnvio) {
      await admin.from("documentos_falhas").update({ resolvido_em: new Date().toISOString(), documento_id: r.id }).eq(coluna, id).is("resolvido_em", null);
      return;
    }
    // Registro anulado depois de uma tentativa que falhou: a refeita da fila acha "anulado" e antes reabria a falha
    // (tentativas + 1) para sempre. Anulado não volta para "Documentos com falha": fecha a linha aberta (t230).
    if (!r.ok && motivoDeRegistroAnulado(r.motivo)) {
      await admin.from("documentos_falhas").update({ resolvido_em: new Date().toISOString() }).eq(coluna, id).is("resolvido_em", null);
      return;
    }
    const motivo = (r.ok ? (falhaEnvio as string) : r.motivo).slice(0, 300);
    const etapa = r.ok ? "envio" : "emissao";
    if (r.ok) console.error(`[documentos] ${r.numero}: ${motivo}`);
    const { data: aberta } = await admin.from("documentos_falhas").select("id, tentativas, etapa").eq(coluna, id).is("resolvido_em", null).maybeSingle();
    if (aberta) {
      await admin
        .from("documentos_falhas")
        .update({
          motivo,
          etapa,
          documento_id: r.ok ? r.id : null,
          tentativas: Number(aberta.tentativas ?? 1) + 1,
          atualizado_em: new Date().toISOString(),
        })
        .eq("id", aberta.id);
    } else {
      await admin.from("documentos_falhas").insert({ [coluna]: id, motivo, etapa, documento_id: r.ok ? r.id : null });
    }
  } catch {
    /* o registro da falha nunca quebra o fluxo */
  }
}

/** Emite e registra o resultado na fila (pagamento confirmado → recibo/comprovante). */
export async function emitirDoPagamentoComRegistro(pagamentoId: string): Promise<Resultado> {
  const r = await emitirDoPagamento(pagamentoId);
  const admin = createAdminClient();
  if (admin) await registrarResultado(admin, { pagamentoId }, r);
  return r;
}

/** Emite e registra o resultado na fila (devolução da caução confirmada → termo). */
export async function emitirTermoDevolucaoComRegistro(acertoId: string): Promise<Resultado> {
  const r = await emitirTermoDevolucao(acertoId);
  const admin = createAdminClient();
  if (admin) await registrarResultado(admin, { acertoId }, r);
  return r;
}

/**
 * E1261 PR 3 (lote 31, D22): o termo final sem devolução nova — a caução fechou no fim da disputa, pelo que já tinha sido
 * devolvido. Um por contrato (idempotente pela origem); só no regime dos itens, com os prazos já devolvida.
 */
/**
 * E1419 (ORDEM-DUET-2386): a data da entrega das chaves, registada na conferência de saída (opcional). Uma leitura que
 * falha não segura o termo: sai sem a linha (o campo não é condição de nada).
 */
export async function chavesDaSaida(admin: Admin, contratoId: string): Promise<string | null> {
  const { data, error } = await admin.from("conferencias").select("chaves_entregues_em").eq("contrato_id", contratoId).eq("tipo", "saida").maybeSingle();
  if (error) return null;
  return ((data as { chaves_entregues_em?: string | null } | null)?.chaves_entregues_em as string | null) ?? null;
}

export async function emitirTermoDoEncerramento(contratoId: string): Promise<Resultado> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, motivo: "sem servidor" };
  try {
    const conta = await contaDaCaucaoNosItens(admin, contratoId);
    if (!conta || !conta.devolvida || !encerraSemDevolucaoNova({ valorDevido: conta.valorDevido, total: conta.total, n: conta.n })) return { ok: false, motivo: "caução não encerrada sem devolução nova" };
    const partes = await partesDoContrato(admin, contratoId);
    if (!partes) return { ok: false, motivo: "contrato não encontrado" };
    const data = conta.fimEm ? diaDeBrasilia(conta.fimEm) : diaDeBrasilia(new Date().toISOString());
    const como = conta.fim ? conta.fim.saida : "prazo";
    const termo = termoDosItensDaDevolucao({ acertoId: "", caucao: conta.caucao, itens: conta.itens, fim: conta.fim, acertos: conta.acertos });
    return await emitir(admin, "termo_devolucao_caucao", { encerramentoContratoId: contratoId }, partes, {
      periodoInicio: null,
      periodoFim: null,
      valor: 0,
      encargos: [],
      dataPagamento: null,
      forma: null,
      caucaoTotal: conta.caucao,
      confirmadoEm: null,
      confirmacao: null,
      termoDosItens: { ...termo, devolvidoAntes: conta.total, encerramento: { nDevolucoes: conta.n, data, linha: linhaDoEncerramento({ como, quem: conta.fimPapel ?? undefined, data }) } },
      chavesEntreguesEm: await chavesDaSaida(admin, contratoId),
    });
  } catch (e) {
    console.error("[documentos] termo do encerramento:", e instanceof Error ? e.message : e);
    return { ok: false, motivo: "falha" };
  }
}

/** Emite e registra o resultado na fila (o termo do encerramento; a fila conhece-o pelo contrato). */
export async function emitirTermoDoEncerramentoComRegistro(contratoId: string): Promise<Resultado> {
  const r = await emitirTermoDoEncerramento(contratoId);
  const admin = createAdminClient();
  if (admin && (r.ok || r.motivo !== "caução não encerrada sem devolução nova")) await registrarResultado(admin, { encerramentoContratoId: contratoId }, r);
  return r;
}

/**
 * Retroativo (jornada de assinatura, 19/10): pagamentos já CONFIRMADOS pelo inquilino que ficaram sem documento.
 * O admin dispara pelo botão "Emitir os pendentes" da fila; cada um passa pela mesma emissão idempotente.
 */
export async function pagamentosConfirmadosSemDocumento(admin: Admin, limite = 50, opcoes: { confirmadosAte?: string } = {}): Promise<string[]> {
  // E1460 (fatia 1): lê por páginas de 500, do mais antigo para o mais novo, até juntar o limite. Antes lia só os 500
  // mais antigos: depois do 500.º pagamento com documento, um pagamento novo sem documento nunca aparecia.
  const sem: string[] = [];
  for (let pagina = 0; pagina < PAGINAS_DA_LEITURA && sem.length < limite; pagina++) {
    let q = admin.from("pagamentos_bloco").select("id").eq("confirmado_pelo_inquilino", true).is("anulado_em", null);
    if (opcoes.confirmadosAte) q = q.lte("confirmado_em", opcoes.confirmadosAte);
    const { data: pgs, error: e1 } = await q
      .order("confirmado_em", { ascending: true })
      .order("id", { ascending: true })
      .range(pagina * PAGINA_DA_LEITURA, (pagina + 1) * PAGINA_DA_LEITURA - 1);
    // Achado 96: a falha LANÇA — sem os documentos, todo pagamento pareceria "sem documento" (a fila do admin inflaria).
    if (e1) throw new Error("Não foi possível ler os pagamentos confirmados.");
    const ids = ((pgs ?? []) as { id: string }[]).map((p) => p.id);
    if (!ids.length) break;
    const { data: docs, error: e2 } = await admin.from("documentos_fiscais").select("pagamento_id").in("pagamento_id", ids);
    if (e2) throw new Error("Não foi possível ler os documentos emitidos.");
    const com = new Set(((docs ?? []) as { pagamento_id: string | null }[]).map((d) => d.pagamento_id));
    sem.push(...ids.filter((id) => !com.has(id)));
    if (ids.length < PAGINA_DA_LEITURA) break;
  }
  return sem.slice(0, limite);
}

/**
 * E1460 fatia 2: os pagamentos do proprietário cujo recibo (ou comprovante) está parado à espera dos dados fiscais dele
 * (linhas abertas da fila com o motivo). null = não foi possível ler (a conta não mostra um zero que não sabe).
 */
async function pagamentosAEsperaDosDadosFiscais(admin: Admin, donoId: string): Promise<string[] | null> {
  const { data: falhas, error: e1 } = await admin.from("documentos_falhas").select("pagamento_id").eq("motivo", MOTIVO_SEM_DADOS_FISCAIS).is("resolvido_em", null);
  if (e1) return null;
  const ids = [...new Set(((falhas ?? []) as { pagamento_id: string | null }[]).map((f) => f.pagamento_id).filter((x): x is string => !!x))];
  if (!ids.length) return [];
  const { data: pgs, error: e2 } = await admin.from("pagamentos_bloco").select("id, contratos(properties(owner_id))").in("id", ids);
  if (e2) return null;
  return ((pgs ?? []) as unknown as { id: string; contratos: { properties: { owner_id: string } | null } | null }[]).filter((p) => p.contratos?.properties?.owner_id === donoId).map((p) => p.id);
}

/** Quantos recibos do proprietário esperam pelos dados fiscais dele (a pendência da conta). null = leitura falhou. */
export async function recibosAEsperaDosDadosFiscais(admin: Admin, donoId: string): Promise<number | null> {
  const ids = await pagamentosAEsperaDosDadosFiscais(admin, donoId);
  return ids ? ids.length : null;
}

/** Depois de o proprietário gravar o documento: os recibos à espera dos dados dele saem (cada um pela porta de sempre). */
export async function emitirRecibosAEsperaDosDadosFiscais(donoId: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const ids = (await pagamentosAEsperaDosDadosFiscais(admin, donoId)) ?? [];
  let emitidos = 0;
  for (const id of ids) if ((await emitirDoPagamentoComRegistro(id)).ok) emitidos++;
  return emitidos;
}

/** E1460: a leitura dos confirmados sem documento, por páginas (até 40 × 500 = 20 000 pagamentos por rodada). */
const PAGINA_DA_LEITURA = 500;
const PAGINAS_DA_LEITURA = 40;

/** Devolução da caução confirmada pelo inquilino → termo de devolução. */
export async function emitirTermoDevolucao(acertoId: string): Promise<Resultado> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, motivo: "sem servidor" };
  try {
    const { data: a } = await admin
      .from("caucao_acertos")
      .select("id, contrato_id, caucao_total, valor_devolvido, data_devolucao, meio, status, confirmado_em, confirmacao_via, aviso_em, central_decidido_em, chamado_id")
      .eq("id", acertoId)
      .maybeSingle();
    if (!a || !["devolvida_integral", "desconto_confirmado"].includes(a.status as string)) return { ok: false, motivo: "devolução não confirmada" };
    // E1248 (M20): a linha "Confirmação:" pela forma gravada; pela Central, com o número do atendimento.
    const { data: ch } = a.confirmacao_via === "central" && a.chamado_id ? await admin.from("chamados").select("numero_publico").eq("id", a.chamado_id).maybeSingle() : { data: null };
    const confirmacao = linhaDeConfirmacao({
      via: (a.confirmacao_via as string | null) ?? null,
      confirmadoEm: (a.confirmado_em as string | null) ?? null,
      avisoEm: (a.aviso_em as string | null) ?? null,
      decididoEm: (a.central_decidido_em as string | null) ?? null,
      atendimento: (ch?.numero_publico as string | null) ?? null,
    });
    const partes = await partesDoContrato(admin, a.contrato_id as string);
    if (!partes) return { ok: false, motivo: "contrato não encontrado" };
    // E1261 PR 3 (lotes 30 e 31): no regime dos itens, o termo lê a mesma conta da gravação nos prazos — parcial ou final.
    const conta = await contaDaCaucaoNosItens(admin, a.contrato_id as string);
    const termoDosItens = conta ? termoDosItensDaDevolucao({ acertoId, caucao: conta.caucao, itens: conta.itens, fim: conta.fim, acertos: conta.acertos }) : null;
    // §39(3): na máquina da E1248 (fora do regime dos itens), o termo lista os itens da vistoria retidos nesta devolução.
    const itensRetidos = conta ? null : await itensRetidosDoAcerto(admin, acertoId);
    return await emitir(admin, "termo_devolucao_caucao", { acertoId }, partes, {
      termoDosItens,
      itensRetidos,
      periodoInicio: null,
      periodoFim: null,
      valor: Number(a.valor_devolvido ?? 0),
      encargos: [],
      dataPagamento: (a.data_devolucao as string) ?? null,
      forma: (a.meio as string) ?? null,
      caucaoTotal: Number(a.caucao_total),
      confirmadoEm: (a.confirmado_em as string) ?? null,
      confirmacao: confirmacao,
      chavesEntreguesEm: await chavesDaSaida(admin, a.contrato_id as string),
    });
  } catch (e) {
    console.error("[documentos] termo:", e instanceof Error ? e.message : e);
    return { ok: false, motivo: "falha" };
  }
}

/**
 * §39(3): os itens retidos de uma devolução (caucao_acerto_itens, 0423), com o cômodo e a descrição do item da vistoria de
 * saída, pela ordem da vistoria. A leitura que falha lança: o termo não sai sem eles (a emissão volta a ser tentada).
 */
async function itensRetidosDoAcerto(admin: Admin, acertoId: string): Promise<{ comodo: string; descricao: string; valor: number }[]> {
  const { data, error } = await admin.from("caucao_acerto_itens").select("valor, item_id, conferencia_itens(comodo, descricao, criado_em)").eq("acerto_id", acertoId);
  if (error) throw new Error(`a leitura dos itens retidos falhou (${error.message})`);
  type Linha = { valor: number | string; item_id: string; conferencia_itens: { comodo: string; descricao: string; criado_em: string } | null };
  return ((data ?? []) as unknown as Linha[])
    .filter((l) => l.conferencia_itens)
    .sort((a, b) => String(a.conferencia_itens!.criado_em).localeCompare(String(b.conferencia_itens!.criado_em)) || a.item_id.localeCompare(b.item_id))
    .map((l) => ({ comodo: l.conferencia_itens!.comodo, descricao: l.conferencia_itens!.descricao, valor: Number(l.valor) }));
}

/** URL assinada curta (SEGUNDOS_LINK_DOCUMENTO) do PDF — só para as duas partes (a rota confere souParteDoDocumento). */
export async function urlAssinadaDoDocumento(pdfPath: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(pdfPath, SEGUNDOS_LINK_DOCUMENTO, { download: true });
  return data?.signedUrl ?? null;
}
