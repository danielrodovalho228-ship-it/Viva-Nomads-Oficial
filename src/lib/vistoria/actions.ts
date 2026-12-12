"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sessaoAal2 } from "@/lib/data/admin-guard";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import { cnpjValido, cpfValido } from "@/lib/documento-pessoa";
import { contemContato } from "@/lib/pedidos/pedidos";
import { semMetadados } from "@/lib/foto-reconversao";
import { chaveCidade } from "@/lib/cidades";
import { lerReais } from "@/lib/reais";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import { vistoriaAtiva, vistoriaAtivaParaOMorador } from "./chave";
import { TEXTO_RECUSA_PARA_O_MORADOR, concordanciaRecusada, gravacaoDaRecusa } from "./concordancia";
import { ocupanteNoDia, type ContratoComBlocos } from "./ocupacao";
import { CATEGORIA_AVALIADOR, pendenciasDoCredenciamento, podeAprovarParaTeste, podeAtivar, solicitacaoDoAvaliador, validarPedidoAvaliador } from "./entrada";
import {
  CODIGO_CONDUTA,
  PORTES,
  consequenciaAusencia,
  pedidoPodeAbrir,
  podeReagendar,
  porteDoImovel,
  precoVigente,
  siglaCidade,
  transicaoCredenciamento,
  validarConduta,
  valorDoPedido,
  condicaoRetorno,
  type LinhaPreco,
  type Porte,
  type StatusCredenciamento,
} from "./regras";
import { ROTA_ADMIN, ROTA_AVALIADOR, abrirEscolha, avisar, comTesteConcluido, devolverAoDono, escolherNoServidor, naFilaDoAdmin, registrarRespostaDoAvaliador, resolverAvisosDaRecusa, resolverAvisosDaVisita, revisarCriterios, rotaDono, rotaMorador, tabelaDaCidade } from "./servidor";
import { PRAZO_RESPOSTA_PADRAO_HORAS, descredenciamentoValido, faixaDeReferencia, validarProposta, validarTermos } from "./escolha";
import { CONFIRMACAO_DO_ACEITE, ERRO_ACEITE_FORA_DO_PRAZO, aceiteForaDoPrazo, erroAoPropor, precisaDoAceiteDoDono } from "./relogio-do-pedido";
import { ERRO_TROCA_SEM_CONFIRMAR, trocaConfirmada } from "./troca-de-avaliador";
import { recusaObservador } from "@/lib/qa/observador";
import { MSG_CONTA_NAO_ENCONTRADA, emailParaIlike, lerEntradaPiloto } from "./piloto-central";
import { textoDaEspera } from "./espera-de-avaliador";
import { ativarParceiroDoAvaliador } from "./parceiro-do-avaliador-servidor";
import { normalizarSobre } from "./vitrine-avaliadores";
import { tentarAtivacaoAutomatica } from "./ativacao-automatica-servidor";
import { instanteBRT } from "@/lib/datas-brasilia";
import { fraseDoErroDaDecisao as erroDaDecisao } from "@/lib/central/credenciamento-central";

const MSG_VISTORIA_SEM_LEITURA = "Não foi possível conferir o imóvel agora. Tente de novo em instantes.";

/*
  Prompt 62-B1 — ações da avaliação do imóvel. Cada ação confere QUEM é (dono do imóvel, avaliador designado, morador
  do imóvel ou admin com duas etapas) e grava com o cliente de serviço. E648: o DONO escolhe o avaliador entre os
  sugeridos (escolherAvaliador); o avaliador define o próprio valor e prazo (proporPrecoEPrazo) e o dono aceita
  (aceitarProposta). A Viva não designa e não suspende sozinha. Com VISTORIA_ATIVA desligada, as ações do dono e do
  morador recusam; credenciamento e admin funcionam.
*/

/** E818: `campos` aponta os campos com erro (o FormAcao marca cada um em vermelho, com a mensagem junto). */
export type Res = { ok: true; mensagem?: string } | { ok: false; erro: string; campos?: { campo: string; mensagem: string }[] };
const BUCKET = "avaliadores";
const TIPOS_EXPERIENCIA = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const SEM_ACESSO: Res = { ok: false, erro: "Esta ação não está disponível." };
const DESLIGADA: Res = { ok: false, erro: "A avaliação do imóvel ainda não está disponível." };

async function sessao() {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, admin, userId: user.id } : null;
}

async function exigirAdmin() {
  const s = await sessao();
  if (!s) return null;
  const { data: perfil } = await s.supabase.from("profiles").select("role").eq("id", s.userId).maybeSingle();
  if (!(perfil?.role === "admin" && (await sessaoAal2(s.supabase)))) return null;
  return s;
}

const texto = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// ── Credenciamento (o parceiro pede) ───────────────────────────────────────────────────────────────────────────
export async function pedirCredenciamento(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return { ok: false, erro: "Entre na sua conta para pedir o credenciamento." };
  const { data: parc } = await s.admin.from("parceiros").select("id, documento, tipo_pessoa, categorias").eq("user_id", s.userId).maybeSingle();
  // Correção 62-B3: um só credenciamento por pessoa, seja ou não parceiro ainda.
  const { data: ja } = await s.admin.from("avaliadores_credenciamento").select("id").or(parc ? `parceiro_id.eq.${parc.id},user_id.eq.${s.userId}` : `user_id.eq.${s.userId}`).limit(1);
  if (ja?.length) return { ok: false, erro: "Você já pediu o credenciamento." };

  const arquivo = form.get("experienciaArquivo");
  const temArquivo = arquivo instanceof File && arquivo.size > 0;
  // Pedido único (62-B3): quem não é parceiro manda os dados de parceiro no mesmo formulário; quem já é, só os do
  // credenciamento. A identidade não recusa o pedido: fica como pendência (a aprovação para teste exige).
  const v = validarPedidoAvaliador({
    jaParceiro: !!parc,
    nome: String(form.get("nome") ?? ""),
    tipoPessoa: String(form.get("tipoPessoa") ?? ""),
    documento: String(form.get("documento") ?? ""),
    cidade: String(form.get("cidade") ?? ""),
    experienciaLink: String(form.get("experienciaLink") ?? ""),
    experienciaArquivo: temArquivo,
    aceiteConduta: form.get("aceiteConduta") === "on",
  });
  if (!v.ok) return { ok: false, erro: `Falta: ${v.falta.join(" ")}`, campos: v.campos };
  if (parc) {
    const doc = String(parc.documento ?? "");
    if (!(parc.tipo_pessoa === "pj" && cnpjValido(doc))) return { ok: false, erro: "Falta: CNPJ válido no cadastro de parceiro (CPF não é aceito)." };
  }
  const { cidade, experienciaLink: link } = v.valor;

  let experienciaPath: string | null = null;
  if (temArquivo) {
    const f = arquivo as File;
    if (!TIPOS_EXPERIENCIA.has(f.type) || f.size > 10 * 1024 * 1024) return { ok: false, erro: "Envie o portfólio em PDF ou imagem de até 10 MB." };
    const limpo = await semMetadados(new Uint8Array(await f.arrayBuffer()), f.type);
    if (!limpo) return { ok: false, erro: "Não foi possível ler o arquivo. Envie de novo." };
    experienciaPath = `${parc?.id ?? `u-${s.userId}`}/experiencia-${Date.now()}-${randomBytes(3).toString("hex")}`;
    const up = await s.admin.storage.from(BUCKET).upload(experienciaPath, Buffer.from(limpo), { contentType: f.type, upsert: false });
    if (up.error) return { ok: false, erro: "Não foi possível enviar o arquivo." };
  }

  // Relações declaradas: e-mails de proprietários e links/códigos de imóveis (resolvidos aqui; o texto também fica).
  const declaracao = texto(form.get("relacoes"), 1000);
  const emails = [...new Set((declaracao.match(/[^\s,;]+@[^\s,;]+\.[^\s,;]+/g) ?? []).map((e) => e.toLowerCase()))];
  const idsImoveis = [...new Set(declaracao.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? [])];
  const donos: string[] = [];
  if (emails.length) {
    const { data } = await s.admin.from("profiles").select("id, email").in("email", emails);
    donos.push(...((data ?? []) as { id: string }[]).map((p) => p.id));
  }
  const imoveis: string[] = [];
  if (idsImoveis.length) {
    const { data } = await s.admin.from("properties").select("id, owner_id").in("id", idsImoveis);
    for (const p of (data ?? []) as { id: string; owner_id: string }[]) {
      imoveis.push(p.id);
      donos.push(p.owner_id);
    }
  }

  // Quem não é parceiro: a solicitação de parceiro com a categoria "vistoria" (só por este caminho), ligada ao pedido.
  let solicitacaoId: string | null = null;
  if (!parc) {
    const { data: u } = await s.supabase.auth.getUser();
    const { data: sol, error: eSol } = await s.admin
      .from("parceiro_solicitacoes")
      .insert(solicitacaoDoAvaliador(v.valor.parceiro!, cidade, link, s.userId, u.user?.email?.toLowerCase() ?? null))
      .select("id")
      .single();
    if (eSol || !sol) {
      console.error("[pedirCredenciamento] solicitação", eSol?.code, eSol?.message);
      return { ok: false, erro: eSol?.code === "23505" ? "Você já tem um pedido de parceria em análise. Fale com o atendimento." : "Não foi possível registrar agora. Tente de novo." };
    }
    solicitacaoId = sol.id as string;
  }

  const { data: numero, error: eNum } = await s.admin.rpc("proximo_numero_avaliador", { p_sigla: siglaCidade(cidade) });
  if (eNum || !numero) return { ok: false, erro: "Não foi possível registrar agora. Tente de novo." };
  const { error } = await s.admin.from("avaliadores_credenciamento").insert({
    parceiro_id: parc?.id ?? null,
    user_id: s.userId,
    solicitacao_id: solicitacaoId,
    cidade,
    numero_credenciado: numero,
    experiencia_path: experienciaPath,
    experiencia_link: link,
    conduta_versao: CODIGO_CONDUTA.versao,
    relacoes_donos: [...new Set(donos)],
    relacoes_imoveis: imoveis,
    relacoes_descricao: declaracao || null,
  });
  if (error) {
    console.error("[pedirCredenciamento]", error.code, error.message);
    if (solicitacaoId) await s.admin.from("parceiro_solicitacoes").delete().eq("id", solicitacaoId);
    return { ok: false, erro: "Não foi possível registrar agora. Tente de novo." };
  }
  if (parc) {
    const categorias = [...new Set([...((parc.categorias as string[]) ?? []), CATEGORIA_AVALIADOR])];
    await s.admin.from("parceiros").update({ categorias }).eq("id", parc.id);
  }
  // E690: com a chave ligada e todos os critérios batendo, o pedido já nasce em teste (decidido pelo sistema).
  await tentarAtivacaoAutomatica(s.admin, { userId: s.userId });
  // O registro já foi gravado: sem a leitura, a lista de pendências mostra a identidade como a confirmar (a tela relê).
  const identidade = await estadoIdentidade(s.admin, s.userId).catch(() => null);
  const pend = pendenciasDoCredenciamento({ identidadeVerificada: identidade?.estado === "confirmada" });
  revalidatePath(ROTA_AVALIADOR);
  revalidatePath(ROTA_ADMIN);
  return {
    ok: true,
    mensagem: `Pedido de credenciamento registrado: nº ${numero}. A Viva confere e marca a sua avaliação de teste.${pend.length ? ` Antes da aprovação: ${pend.join(" ").toLowerCase()}` : ""}`,
  };
}

// ── Admin (duas etapas) ────────────────────────────────────────────────────────────────────────────────────────
export async function adminDecidirCredenciamento(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const recusaQa = await recusaObservador(a.userId);
  if (recusaQa) return { ok: false, erro: recusaQa };
  const id = String(form.get("id") ?? "");
  const para = String(form.get("para") ?? "") as StatusCredenciamento;
  const motivo = texto(form.get("motivo"), 500) || null;
  const { data: c } = await a.admin.from("avaliadores_credenciamento").select("status, user_id, parceiro_id, solicitacao_id").eq("id", id).maybeSingle();
  if (!c) return { ok: false, erro: "Credenciamento não encontrado." };
  if (!transicaoCredenciamento(c.status as StatusCredenciamento, para).ok) return { ok: false, erro: "Mudança de situação não permitida." };
  if (para === "suspenso") return { ok: false, erro: "A Viva não suspende avaliador: descredenciar só por um critério público de qualidade." };
  // E648: sem descredenciamento discricionário — um critério público + o fato concreto; o avaliador tem direito de resposta.
  let criterio: string | null = null;
  if (para === "descredenciado") {
    const v = descredenciamentoValido({ criterioId: texto(form.get("criterio"), 40) || null, motivo: motivo ?? "" });
    if (!v.ok) return { ok: false, erro: v.erro };
    criterio = v.criterioId;
    if (form.get("respostaRecebida") !== "1" && form.get("semResposta") !== "1") {
      const { data: aberto } = await a.admin.from("avaliadores_credenciamento").select("resposta_ate").eq("id", id).maybeSingle();
      const ate = (aberto?.resposta_ate as string | null) ?? null;
      if (!ate) {
        const prazo = new Date(Date.now() + v.direitoDeRespostaDias * 86_400_000).toISOString();
        await a.admin.from("avaliadores_credenciamento").update({ criterio_descredenciamento: criterio, motivo, resposta_ate: prazo }).eq("id", id);
        revalidatePath(ROTA_ADMIN);
        return { ok: true, mensagem: `Aberto o direito de resposta do avaliador até ${prazo.slice(0, 10)}. Depois disso, confirme o descredenciamento.` };
      }
      if (Date.parse(ate) > Date.now()) return { ok: false, erro: "O prazo de resposta do avaliador ainda está aberto." };
    }
  }
  const agora = new Date().toISOString();
  // Correção 62-B3: "Aprovar para teste" é UMA aprovação — para quem ainda não é parceiro, ativa o parceiro (categoria
  // "vistoria", em rascunho, sem página pública) na mesma ação. E35-B: a identidade NÃO é exigida aqui, só na ativação.
  let parceiroId = (c.parceiro_id as string | null) ?? null;
  if (para === "em_teste") {
    const pode = podeAprovarParaTeste({ status: c.status as string });
    if (!pode.ok) return { ok: false, erro: pode.motivo };
    if (!parceiroId) {
      const r = await ativarParceiroDoAvaliador(a.admin, c.user_id as string, c.solicitacao_id as string | null, a.userId, agora);
      if (!r.ok) return r;
      parceiroId = r.parceiroId;
    }
  }
  // E30 + E35-B: ativar é a SEGUNDA aprovação — exige a avaliação de teste registrada (laudo emitido num pedido de
  // teste) E a identidade confirmada (fonte única estadoIdentidade).
  if (para === "ativo") {
    const [feitos, ident] = await Promise.all([
      comTesteConcluido(a.admin, [id]),
      c.user_id ? estadoIdentidade(a.admin, c.user_id as string).catch(() => "falhou" as const) : Promise.resolve(null),
    ]);
    // Sem a leitura, não decide: nunca recusa dizendo "identidade não confirmada" de quem pode estar confirmado.
    if (ident === "falhou") return { ok: false, erro: "Não foi possível conferir a identidade agora. Tente de novo." };
    const pode = podeAtivar({ status: c.status as string, testeConcluido: feitos.has(id), identidadeConfirmada: ident?.estado === "confirmada" });
    if (!pode.ok) return { ok: false, erro: pode.motivo };
  }
  // Central, fatia 2c: a decisão vai pela função do banco, que escreve no registo de acções na mesma transação (quem,
  // quando e, ao descredenciar, o motivo) e só decide se o credenciamento ainda está onde foi lido.
  const { error: eDecisao } = await a.admin.rpc("decidir_credenciamento", {
    p_autor: a.userId,
    p_id: id,
    p_de: c.status,
    p_para: para,
    p_motivo: motivo,
    p_parceiro: parceiroId,
    p_criterio: criterio,
  });
  if (eDecisao) return { ok: false, erro: erroDaDecisao(eDecisao) };
  if (para === "em_teste") await naFilaDoAdmin(a.admin, "avaliacao_teste", { avaliadorId: id }, "Marcar a avaliação de teste num imóvel de teste e revisar.");
  if (para === "ativo") await a.admin.from("vistoria_fila_admin").update({ resolvido_em: agora, resolvido_por: a.userId }).eq("avaliador_id", id).in("tipo", ["avaliacao_teste", "suspensao_automatica", "revisao_criterio"]).is("resolvido_em", null);
  revalidatePath(ROTA_ADMIN);
  return { ok: true };
}

/** Avaliação de TESTE: o admin aponta um imóvel de teste (is_teste) e o avaliador em teste; a designação é direta. */
export async function adminCriarAvaliacaoTeste(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const recusaQa = await recusaObservador(a.userId);
  if (recusaQa) return { ok: false, erro: recusaQa };
  const avaliadorId = String(form.get("avaliadorId") ?? "");
  const propertyId = String(form.get("propertyId") ?? "");
  const { data: c } = await a.admin.from("avaliadores_credenciamento").select("status, parceiros(user_id)").eq("id", avaliadorId).maybeSingle();
  if (c?.status !== "em_teste") return { ok: false, erro: "O avaliador precisa estar em teste." };
  const { data: im } = await a.admin.from("properties").select("id, owner_id, city, bedrooms").eq("id", propertyId).maybeSingle();
  if (!im) return { ok: false, erro: "Imóvel não encontrado." };
  const { data: dono } = await a.admin.from("profiles").select("is_teste").eq("id", im.owner_id).maybeSingle();
  if (!dono?.is_teste) return { ok: false, erro: "A avaliação de teste é só em imóvel de conta de teste." };
  const agora = new Date().toISOString();
  const { data: p, error } = await a.admin
    .from("vistoria_pedidos")
    .insert({ property_id: im.id, owner_id: im.owner_id, cidade: im.city ?? "", porte: porteDoImovel(im.bedrooms as number), valor_tabela: 0, status: "designado", avaliador_id: avaliadorId, designado_em: agora, teste: true })
    .select("id")
    .single();
  if (error || !p) return { ok: false, erro: "Este imóvel já tem uma avaliação aberta." };
  await a.admin.from("vistoria_designacoes").insert({ pedido_id: p.id, avaliador_id: avaliadorId, designado_em: agora });
  await avisar(a.admin, (c.parceiros as unknown as { user_id: string } | null)?.user_id, "vistoria_designada", ROTA_AVALIADOR, { pedidoId: p.id });
  revalidatePath(ROTA_ADMIN);
  return { ok: true };
}

/** Tabela de preço: cada mudança é uma linha nova (histórico); vale a mais recente. Sem valor no código. */
export async function adminSalvarPreco(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const recusaQa = await recusaObservador(a.userId);
  if (recusaQa) return { ok: false, erro: recusaQa };
  const cidade = texto(form.get("cidade"), 80);
  const porte = String(form.get("porte") ?? "") as Porte;
  const valorLido = lerReais(String(form.get("valor") ?? ""));
  const valor = valorLido.ok && valorLido.valor != null ? valorLido.valor : NaN;
  const inclui = texto(form.get("inclui"), 300) || null;
  if (!chaveCidade(cidade)) return { ok: false, erro: "Informe a cidade." };
  if (!PORTES.includes(porte)) return { ok: false, erro: "Escolha o porte." };
  if (!(valor > 0) || valor > 100_000) return { ok: false, erro: "Informe um valor válido." };
  // Adendo 62-B1: condição de retorno (opcional, depois da cotação). Os dois vazios = não existe; um só = erro.
  const diasTxt = String(form.get("retornoDias") ?? "").trim();
  const pctTxt = String(form.get("retornoPercentual") ?? "").trim().replace(",", ".");
  let retorno: { dias: number; percentual: number } | null = null;
  if (diasTxt || pctTxt) {
    retorno = condicaoRetorno({ retornoDias: diasTxt ? Number(diasTxt) : null, retornoPercentual: pctTxt ? Number(pctTxt) : null });
    if (!retorno) return { ok: false, erro: "Condição de retorno: preencha os dois campos (dias inteiros e desconto de 1 a 100%) ou deixe os dois vazios." };
  }
  const { error } = await a.admin.from("vistoria_precos").insert({
    cidade,
    porte,
    valor: Math.round(valor * 100) / 100,
    inclui_texto: inclui,
    retorno_dias: retorno?.dias ?? null,
    retorno_percentual: retorno?.percentual ?? null,
    alterado_por: a.userId,
  });
  if (error) return { ok: false, erro: "Não foi possível salvar." };
  revalidatePath(ROTA_ADMIN);
  return { ok: true };
}

// ── E1077-b1: a lista do piloto da avaliação (vistoria_piloto, 0350) pela Central ─────────────────────────────────
// A conta observadora da QA só mexe em conta de teste (o alvo é a conta); conta real, só o admin não observador.
// Entrar ou sair da lista não dispara mensagem nenhuma: só a linha da tabela muda.
export async function adminAdicionarAoPiloto(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const e = lerEntradaPiloto(form.get("email"), form.get("nota"));
  if (!e.ok) return { ok: false, erro: e.erro, campos: [{ campo: "email", mensagem: e.erro }] };
  const { data: perfis, error: erroPerfil } = await a.admin.from("profiles").select("id").ilike("email", emailParaIlike(e.email)).limit(2);
  if (erroPerfil) return { ok: false, erro: "Não foi possível conferir a conta agora. Tente de novo." };
  const perfil = (perfis ?? [])[0] as { id: string } | undefined;
  if (!perfil) return { ok: false, erro: MSG_CONTA_NAO_ENCONTRADA };
  const alvo = perfil.id;
  const recusaQa = await recusaObservador(a.userId, { perfis: [alvo] });
  if (recusaQa) return { ok: false, erro: recusaQa };
  const { error } = await a.admin.from("vistoria_piloto").upsert({ user_id: alvo, nota: e.nota }, { onConflict: "user_id" });
  if (error) return { ok: false, erro: "Não foi possível salvar." };
  revalidatePath(ROTA_ADMIN);
  return { ok: true, mensagem: "Conta adicionada ao teste da avaliação." };
}

export async function adminRemoverDoPiloto(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const alvo = String(form.get("userId") ?? "").trim();
  if (!alvo) return { ok: false, erro: MSG_CONTA_NAO_ENCONTRADA };
  const recusaQa = await recusaObservador(a.userId, { perfis: [alvo] });
  if (recusaQa) return { ok: false, erro: recusaQa };
  const { error } = await a.admin.from("vistoria_piloto").delete().eq("user_id", alvo);
  if (error) return { ok: false, erro: "Não foi possível remover." };
  revalidatePath(ROTA_ADMIN);
  return { ok: true, mensagem: "Conta removida do teste da avaliação." };
}

export async function adminRevisarAuditoria(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const recusaQa = await recusaObservador(a.userId);
  if (recusaQa) return { ok: false, erro: recusaQa };
  const id = String(form.get("id") ?? "");
  const resultado = String(form.get("resultado") ?? "");
  const motivo = texto(form.get("motivo"), 500) || null;
  if (resultado !== "confere" && resultado !== "nao_confere") return { ok: false, erro: "Escolha confere ou não confere." };
  if (resultado === "nao_confere" && !motivo) return { ok: false, erro: "Escreva o motivo." };
  const agora = new Date();
  const { data: linha } = await a.admin
    .from("vistoria_auditoria")
    .update({ resultado, motivo, revisado_por: a.userId, revisado_em: agora.toISOString() })
    .eq("id", id)
    .is("resultado", null)
    .select("avaliador_id")
    .maybeSingle();
  if (!linha) return { ok: false, erro: "Revisão já registrada." };
  // E648: critério público atingido só abre a REVISÃO na fila do admin (com direito de resposta); nunca muda o status.
  await revisarCriterios(a.admin, linha.avaliador_id as string, agora);
  revalidatePath(ROTA_ADMIN);
  return { ok: true };
}

export async function adminResolverFila(form: FormData): Promise<Res> {
  const a = await exigirAdmin();
  if (!a) return SEM_ACESSO;
  const recusaQa = await recusaObservador(a.userId);
  if (recusaQa) return { ok: false, erro: recusaQa };
  await a.admin.from("vistoria_fila_admin").update({ resolvido_em: new Date().toISOString(), resolvido_por: a.userId }).eq("id", String(form.get("id") ?? "")).is("resolvido_em", null);
  revalidatePath(ROTA_ADMIN);
  return { ok: true };
}

// ── O dono pede a avaliação (só o imóvel: o avaliador é a Viva que designa) ─────────────────────────────────────
export async function pedirAvaliacao(form: FormData): Promise<Res> {
  const propertyId = String(form.get("propertyId") ?? "");
  const s = await sessao();
  if (!s) return { ok: false, erro: "Entre na sua conta." };
  const { data: im } = await s.admin.from("properties").select("id, owner_id, status, city, bedrooms").eq("id", propertyId).maybeSingle();
  if (!im || im.owner_id !== s.userId) return SEM_ACESSO;
  const agora = new Date();
  const tabela = await tabelaDaCidade(s.admin, im.city); // E1081: cidade pela chave (sem acento)
  const linhas: LinhaPreco[] = tabela;
  const porte = porteDoImovel(im.bedrooms as number);
  const preco = precoVigente(linhas, im.city ?? "", porte, agora);
  // Prompt 62-B2: o anúncio que a Viva tirou da busca (segurança grave ou 3º strike) volta justamente por nova avaliação.
  const { data: bloq } = await s.admin.from("vistoria_bloqueios").select("id").eq("property_id", im.id).is("resolvido_em", null).limit(1);
  const pode = pedidoPodeAbrir({ chaveAtiva: await vistoriaAtiva(), anuncioPublicado: im.status === "active" || !!bloq?.length, preco });
  if (!pode.ok) return { ok: false, erro: pode.motivo };
  // Imóvel ocupado agora: a visita só acontece com a concordância do morador.
  // E1114: o hoje é o dia de Brasília (das 21:00 às 24:00 o UTC já virou; no último dia do bloco o morador sumia).
  const hoje = hojeEmBrasilia(agora);
  const { data: contratos, error: erroContratos } = await s.admin.from("contratos").select("tenant_id, contrato_blocos(inicio, fim, status)").eq("property_id", im.id).eq("status", "ativo");
  const ocupante = ocupanteNoDia((contratos ?? []) as ContratoComBlocos[], hoje);
  const { data: dono, error: erroDono } = await s.admin.from("profiles").select("is_teste").eq("id", s.userId).maybeSingle();
  // Adendo 62-B1: depois de "reprovado" ou de ressalva vencida, é NOVA AVALIAÇÃO (novo pedido completo, outro avaliador
  // pelo rodízio): valor da tabela, menos a condição de retorno da cidade só se ela existir e estiver no prazo.
  const { data: ultimo, error: erroUltimo } = await s.admin.from("vistoria_laudos").select("resultado, emitido_em, ressalva_vencida_em").eq("property_id", im.id).order("emitido_em", { ascending: false }).limit(1).maybeSingle();
  // Estados vazios: sem os contratos, o imóvel ocupado passaria por vago (visita sem a concordância do morador); sem a
  // última avaliação, a nova avaliação viraria "inicial"; sem o is_teste, o pedido de teste viraria real. Não abre.
  if (erroContratos || erroDono || erroUltimo) return { ok: false, erro: MSG_VISTORIA_SEM_LEITURA };
  const desde = ultimo?.resultado === "reprovado" ? (ultimo.emitido_em as string) : ((ultimo?.ressalva_vencida_em as string | null | undefined) ?? null);
  const tipo = desde ? "nova_avaliacao" : "inicial";
  const cobranca = valorDoPedido(tipo, preco!, desde, agora);
  const { data: p, error } = await s.admin
    .from("vistoria_pedidos")
    .insert({
      property_id: im.id,
      owner_id: s.userId,
      cidade: im.city ?? "",
      tipo,
      porte,
      valor_tabela: cobranca.valor,
      retorno_percentual_aplicado: cobranca.retorno?.percentual ?? null,
      ocupado: !!ocupante,
      morador_id: ocupante?.tenant_id ?? null,
      teste: dono?.is_teste === true,
    })
    .select("id")
    .single();
  if (error || !p) return { ok: false, erro: "Este imóvel já tem uma avaliação em andamento." };
  const opcoes = await abrirEscolha(s.admin, p.id, agora);
  revalidatePath(`/dashboard/imoveis/${im.id}/nivel`);
  if (opcoes) return { ok: true, mensagem: "Pedido registrado. Escolha o avaliador da lista: cada um define o próprio valor e prazo." };
  // E1177: sem lista, a mensagem diz o MOTIVO gravado no pedido (a promessa do aviso só vale quando a cidade não tem avaliador).
  const { data: semLista } = await s.admin.from("vistoria_pedidos").select("motivo_da_espera").eq("id", p.id).maybeSingle();
  return { ok: true, mensagem: `Pedido registrado. ${textoDaEspera((semLista as { motivo_da_espera?: string | null } | null)?.motivo_da_espera)}` };
}

// ── O avaliador designado ──────────────────────────────────────────────────────────────────────────────────────
async function comoAvaliador(pedidoId: string) {
  const s = await sessao();
  if (!s) return null;
  const { data: p } = await s.admin
    .from("vistoria_pedidos")
    .select("id, property_id, owner_id, morador_id, status, ocupado, agendado_para, concordancia_em, reagendou_avaliador, avaliador_id, avaliadores_credenciamento(id, parceiros(user_id))")
    .eq("id", pedidoId)
    .maybeSingle();
  const cred = (p?.avaliadores_credenciamento as unknown as { id: string; parceiros: { user_id: string } | null } | null) ?? null;
  if (!p || cred?.parceiros?.user_id !== s.userId) return null;
  return { ...s, p };
}

/** O avaliador não quer (ou não pode) esta avaliação: o pedido volta ao dono, que escolhe outro. Sem penalidade. */
export async function responderDesignacao(form: FormData): Promise<Res> {
  const c = await comoAvaliador(String(form.get("pedidoId") ?? ""));
  if (!c || c.p.status !== "designado") return SEM_ACESSO;
  if (form.get("resposta") !== "recusar") return { ok: false, erro: "Para aceitar, informe o seu valor e o seu prazo." };
  const agora = new Date();
  // E1102: a recusa fica gravada também quando o pedido não tinha a linha da designação (ela é criada com a resposta).
  await registrarRespostaDoAvaliador(c.admin, c.p.id, c.p.avaliador_id!, "recusada", agora);
  await devolverAoDono(c.admin, c.p.id, c.p.avaliador_id!, "recusada", agora);
  // E1160 (1): a recusa tem o seu próprio aviso ao dono.
  await avisar(c.admin, c.p.owner_id, "vistoria_recusada_dono", rotaDono(c.p.property_id), { pedidoId: c.p.id, propertyId: c.p.property_id });
  revalidatePath(ROTA_AVALIADOR);
  revalidatePath(`/dashboard/imoveis/${c.p.property_id}/nivel`);
  return { ok: true };
}

/** E648: o DONO escolhe o avaliador entre os sugeridos pela Viva. Nenhuma outra ação recebe avaliador. */
export async function escolherAvaliador(form: FormData): Promise<Res> {
  if (!(await vistoriaAtiva())) return DESLIGADA;
  const s = await sessao();
  if (!s) return { ok: false, erro: "Entre na sua conta." };
  const pedidoId = String(form.get("pedidoId") ?? "");
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, owner_id, property_id, status").eq("id", pedidoId).maybeSingle();
  if (!p || p.owner_id !== s.userId || p.status !== "pedido") return SEM_ACESSO;
  const r = await escolherNoServidor(s.admin, p.id, String(form.get("avaliadorId") ?? ""));
  if (!r.ok) return r;
  revalidatePath(`/dashboard/imoveis/${p.property_id}/nivel`);
  return { ok: true, mensagem: `Avaliador escolhido. Ele responde com o valor e o prazo dele no prazo que declarou (padrão: ${PRAZO_RESPOSTA_PADRAO_HORAS} horas); sem resposta, o pedido volta para você escolher outro.` };
}

/**
 * E648: o avaliador escolhido ACEITA propondo o PRÓPRIO valor e o PRÓPRIO prazo (a faixa de referência só orienta; fora
 * dela o dono vê a sinalização). Nada é cobrado aqui: o pagamento segue direto entre as partes.
 */
export async function proporPrecoEPrazo(form: FormData): Promise<Res> {
  const c = await comoAvaliador(String(form.get("pedidoId") ?? ""));
  if (!c || c.p.status !== "designado") return SEM_ACESSO;
  const { data: ref } = await c.admin.from("vistoria_pedidos").select("valor_tabela, proposta_em").eq("id", c.p.id).maybeSingle();
  if (!ref || ref.proposta_em) return { ok: false, erro: "A proposta deste pedido já foi enviada." };
  const lido = lerReais(String(form.get("valor") ?? ""));
  if (!lido.ok) return lido;
  const v = validarProposta({ valor: lido.valor ?? Number.NaN, prazoDias: Number(form.get("prazoDias")) }, faixaDeReferencia(Number(ref.valor_tabela)));
  if (!v.ok) return v;
  const agora = new Date().toISOString();
  // E1102: a proposta grava a resposta na designação aberta; se o pedido não tinha a linha, ela é criada com a resposta.
  const gravou = await registrarRespostaDoAvaliador(c.admin, c.p.id, c.p.avaliador_id!, "aceita", new Date(agora));
  if (!gravou) {
    // E1101: a designação já tem resposta. O motivo é o dela (proposta já enviada, recusa, prazo), nunca "o prazo de
    // 24 horas passou" para quem já propôs; e o prazo é o que o avaliador declarou.
    const [{ data: des }, { data: cred }] = await Promise.all([
      c.admin.from("vistoria_designacoes").select("resposta").eq("pedido_id", c.p.id).eq("avaliador_id", c.p.avaliador_id!).maybeSingle(),
      c.admin.from("avaliadores_credenciamento").select("prazo_resposta_horas").eq("id", c.p.avaliador_id!).maybeSingle(),
    ]);
    const horas = Number((cred as { prazo_resposta_horas?: number | null } | null)?.prazo_resposta_horas) || PRAZO_RESPOSTA_PADRAO_HORAS;
    return { ok: false, erro: erroAoPropor((des as { resposta?: string | null } | null)?.resposta ?? undefined, horas) };
  }
  await c.admin.from("vistoria_pedidos").update({ valor_proposto: v.valor, prazo_proposto_dias: v.prazoDias, prazo_laudo_dias_uteis: v.prazoDias, proposta_em: agora, atualizado_em: agora }).eq("id", c.p.id);
  await avisar(c.admin, c.p.owner_id, "vistoria_designado_dono", rotaDono(c.p.property_id), { pedidoId: c.p.id, propertyId: c.p.property_id });
  revalidatePath(ROTA_AVALIADOR);
  revalidatePath(`/dashboard/imoveis/${c.p.property_id}/nivel`);
  return { ok: true, mensagem: v.foraDaFaixa ? "Proposta enviada. O valor está fora da faixa de referência; o proprietário verá essa sinalização." : "Proposta enviada ao proprietário." };
}

async function comoDonoDoPedido(pedidoId: string) {
  if (!(await vistoriaAtiva())) return null;
  const s = await sessao();
  if (!s) return null;
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, owner_id, property_id, status, avaliador_id, proposta_em, proposta_aceita_em, escolhido_em, teste").eq("id", pedidoId).maybeSingle();
  if (!p || p.owner_id !== s.userId || p.status !== "designado" || !p.proposta_em || p.proposta_aceita_em) return null;
  return { ...s, p };
}

/** O dono aceita o valor e o prazo propostos: só depois disso a visita pode ser agendada. */
export async function aceitarProposta(form: FormData): Promise<Res> {
  const c = await comoDonoDoPedido(String(form.get("pedidoId") ?? ""));
  if (!c) return SEM_ACESSO;
  // E1142: passadas as 72 h do dono, o aceite é recusado — a rotina devolve o pedido, mas até ela correr o botão
  // continua na tela. Nada é gravado e o avaliador não é avisado.
  if (aceiteForaDoPrazo({ propostaEm: c.p.proposta_em as string | null, teste: c.p.teste === true, escolhidoEm: (c.p.escolhido_em as string | null) ?? null }, new Date())) {
    return { ok: false, erro: ERRO_ACEITE_FORA_DO_PRAZO };
  }
  const agora = new Date().toISOString();
  await c.admin.from("vistoria_pedidos").update({ proposta_aceita_em: agora, atualizado_em: agora }).eq("id", c.p.id).is("proposta_aceita_em", null);
  const { data: cred } = await c.admin.from("avaliadores_credenciamento").select("parceiros(user_id)").eq("id", c.p.avaliador_id!).maybeSingle();
  // E1153: o aviso próprio do aceite, que leva às Visitas. Antes saía "visita agendada", sem haver visita: o sino só
  // mostra esse aviso quando o pedido tem data (E1128), e o avaliador ficava sem saber do aceite.
  await avisar(c.admin, (cred?.parceiros as unknown as { user_id: string } | null)?.user_id, "vistoria_proposta_aceita", `${ROTA_AVALIADOR}#agenda`, { pedidoId: c.p.id, propertyId: c.p.property_id });
  revalidatePath(`/dashboard/imoveis/${c.p.property_id}/nivel`);
  revalidatePath(ROTA_AVALIADOR);
  return { ok: true, mensagem: CONFIRMACAO_DO_ACEITE };
}

/**
 * O dono não aceita a proposta: o pedido volta à escolha e ele escolhe outro avaliador.
 * E1100: descarta o avaliador escolhido E a proposta dele, sem volta — por isso só com a confirmação explícita da tela
 * (que escreve o que se perde). O envio sem ela é recusado e nada muda.
 */
export async function recusarProposta(form: FormData): Promise<Res> {
  const c = await comoDonoDoPedido(String(form.get("pedidoId") ?? ""));
  if (!c) return SEM_ACESSO;
  if (!trocaConfirmada(form)) return { ok: false, erro: ERRO_TROCA_SEM_CONFIRMAR };
  // E1146: o descarte é do DONO e fica registado como tal na designação (antes ela continuava a dizer "aceita").
  await devolverAoDono(c.admin, c.p.id, c.p.avaliador_id!, "descartada", new Date());
  revalidatePath(`/dashboard/imoveis/${c.p.property_id}/nivel`);
  revalidatePath(ROTA_AVALIADOR);
  return { ok: true, mensagem: "Proposta recusada. Escolha outro avaliador." };
}

export async function agendarVisita(form: FormData): Promise<Res> {
  const pedidoId = String(form.get("pedidoId") ?? "");
  // datetime-local vem sem fuso: é hora de Brasília (o servidor roda em UTC).
  const bruto = String(form.get("quando") ?? "");
  const quando = /[zZ]|[+-]\d\d:\d\d$/.test(bruto) ? new Date(bruto) : (instanteBRT(bruto.slice(0, 10), bruto.slice(11, 16)) ?? new Date(NaN));
  if (Number.isNaN(quando.getTime()) || quando.getTime() < Date.now()) return { ok: false, erro: "Escolha uma data e hora futuras." };
  const s = await sessao();
  if (!s) return SEM_ACESSO;
  const { data: p } = await s.admin
    .from("vistoria_pedidos")
    .select("id, property_id, owner_id, morador_id, status, ocupado, agendado_para, concordancia_pedida_em, concordancia_em, reagendou_dono, reagendou_avaliador, avaliador_id, avaliadores_credenciamento(parceiros(user_id))")
    .eq("id", pedidoId)
    .maybeSingle();
  if (!p) return SEM_ACESSO;
  const avaliadorUser = (p.avaliadores_credenciamento as unknown as { parceiros: { user_id: string } | null } | null)?.parceiros?.user_id;
  const parte = s.userId === p.owner_id ? "dono" : s.userId === avaliadorUser ? "avaliador" : null;
  if (!parte || !["designado", "agendado"].includes(p.status)) return SEM_ACESSO;
  if (parte === "dono" && !(await vistoriaAtiva())) return DESLIGADA;
  const { data: aceita } = await s.admin.from("vistoria_designacoes").select("id").eq("pedido_id", p.id).eq("avaliador_id", p.avaliador_id!).eq("resposta", "aceita").maybeSingle();
  if (!aceita) return { ok: false, erro: "O avaliador ainda não respondeu com o valor e o prazo." };
  const { data: prop } = await s.admin.from("vistoria_pedidos").select("teste, proposta_aceita_em, escolhido_em").eq("id", p.id).maybeSingle();
  // E1101: a mesma regra das telas — só a avaliação de teste do credenciamento agenda sem o aceite do dono.
  if (precisaDoAceiteDoDono({ teste: prop?.teste === true, escolhidoEm: (prop?.escolhido_em as string | null | undefined) ?? null }) && !prop?.proposta_aceita_em) return { ok: false, erro: "O proprietário ainda não aceitou o valor e o prazo propostos." };
  const reagendando = !!p.agendado_para;
  if (reagendando) {
    const r = podeReagendar(p.agendado_para!, new Date(), parte === "dono" ? p.reagendou_dono : p.reagendou_avaliador);
    if (!r.ok) return { ok: false, erro: r.motivo };
  }
  const agora = new Date().toISOString();
  // E1160 (6): o e-mail do reagendamento diz "nova data" e a anterior — lida aqui, antes de a gravação a substituir.
  // E1173: a data proposta depois de o morador recusar também é "nova data" para ele (o e-mail não repete o da primeira
  // proposta). Não é reagendamento: não há data anterior a dizer, e ninguém gasta a vez.
  const depoisDaRecusa = concordanciaRecusada({ status: p.status, ocupado: p.ocupado, agendadoPara: p.agendado_para, concordanciaPedidaEm: p.concordancia_pedida_em, concordanciaEm: p.concordancia_em });
  const troca = { reagendada: reagendando || depoisDaRecusa, visitaAnterior: reagendando ? p.agendado_para : null };
  await s.admin
    .from("vistoria_pedidos")
    .update({
      agendado_para: quando.toISOString(),
      status: p.ocupado ? "designado" : "agendado",
      concordancia_em: null,
      concordancia_pedida_em: p.ocupado ? agora : null,
      lembrete_d1_em: null,
      atualizado_em: agora,
      ...(reagendando ? (parte === "dono" ? { reagendou_dono: true } : { reagendou_avaliador: true }) : {}),
    })
    .eq("id", p.id);
  // E1173: há data nova — o "o morador não concordou com a data" que as partes leram deixa de valer.
  await resolverAvisosDaRecusa(s.admin, p.id);
  if (p.ocupado) await avisar(s.admin, p.morador_id, "vistoria_concordancia", rotaMorador(p.id), { pedidoId: p.id, propertyId: p.property_id, ...troca });
  else {
    await avisar(s.admin, p.owner_id, "vistoria_agendada", rotaDono(p.property_id), { pedidoId: p.id, propertyId: p.property_id, ...troca });
    await avisar(s.admin, avaliadorUser, "vistoria_agendada", ROTA_AVALIADOR, { pedidoId: p.id, propertyId: p.property_id, ...troca });
  }
  revalidatePath(ROTA_AVALIADOR);
  revalidatePath(`/dashboard/imoveis/${p.property_id}/nivel`);
  return { ok: true, mensagem: p.ocupado ? "Data proposta. A visita fica confirmada quando o morador concordar." : "Visita agendada." };
}

/** O morador concorda com a data (1 toque). Sem a concordância, a visita não acontece. */
export async function concordarVisita(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return SEM_ACESSO;
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, property_id, owner_id, morador_id, ocupado, agendado_para, status, avaliadores_credenciamento(parceiros(user_id))").eq("id", String(form.get("pedidoId") ?? "")).maybeSingle();
  if (!p || p.morador_id !== s.userId || !p.ocupado || !p.agendado_para || p.status !== "designado") return SEM_ACESSO;
  // E1171: a chave é a do pedido (a sessão do morador, ou o dono do pedido no piloto) — nunca só a da conta do morador.
  if (!(await vistoriaAtivaParaOMorador(s.admin, p.owner_id))) return DESLIGADA;
  await s.admin.from("vistoria_pedidos").update({ concordancia_em: new Date().toISOString(), status: "agendado", atualizado_em: new Date().toISOString() }).eq("id", p.id);
  // E1173: ela respondeu — o aviso "Concorda com a visita?" sai do sino. Antes dos avisos novos, que ficam.
  await resolverAvisosDaVisita(s.admin, p.id);
  await avisar(s.admin, p.owner_id, "vistoria_agendada", rotaDono(p.property_id), { pedidoId: p.id, propertyId: p.property_id });
  await avisar(s.admin, (p.avaliadores_credenciamento as unknown as { parceiros: { user_id: string } | null } | null)?.parceiros?.user_id, "vistoria_agendada", ROTA_AVALIADOR, { pedidoId: p.id, propertyId: p.property_id });
  revalidatePath(rotaMorador(p.id));
  return { ok: true, mensagem: "Obrigado. A visita está confirmada." };
}

/**
 * E1173: o morador NÃO concorda com a data proposta. As guardas são as do "Concordo". A data sai do pedido e o pedido de
 * concordância fica (é o que as telas leem como "não concordou"); o dono e o avaliador são avisados, com a data
 * recusada. Não é um reagendamento: a data seguinte é um "Agendar" novo, sem gastar a vez de ninguém.
 */
export async function recusarDataDaVisita(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return SEM_ACESSO;
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, property_id, owner_id, morador_id, ocupado, agendado_para, status, avaliadores_credenciamento(parceiros(user_id))").eq("id", String(form.get("pedidoId") ?? "")).maybeSingle();
  if (!p || p.morador_id !== s.userId || !p.ocupado || !p.agendado_para || p.status !== "designado") return SEM_ACESSO;
  if (!(await vistoriaAtivaParaOMorador(s.admin, p.owner_id))) return DESLIGADA;
  const agora = new Date().toISOString();
  // Só grava se o pedido ainda espera a resposta dela (dois toques, ou a data trocada entretanto, não gravam nada).
  const { data: gravou } = await s.admin
    .from("vistoria_pedidos")
    .update(gravacaoDaRecusa(agora))
    .eq("id", p.id)
    .eq("status", "designado")
    .not("agendado_para", "is", null)
    .select("id");
  if (!gravou?.length) return SEM_ACESSO;
  await resolverAvisosDaVisita(s.admin, p.id);
  await avisar(s.admin, p.owner_id, "vistoria_concordancia_recusada", rotaDono(p.property_id), { pedidoId: p.id, propertyId: p.property_id, papel: "dono", visitaAnterior: p.agendado_para });
  await avisar(s.admin, (p.avaliadores_credenciamento as unknown as { parceiros: { user_id: string } | null } | null)?.parceiros?.user_id, "vistoria_concordancia_recusada", ROTA_AVALIADOR, { pedidoId: p.id, propertyId: p.property_id, papel: "avaliador", visitaAnterior: p.agendado_para });
  revalidatePath(rotaMorador(p.id));
  revalidatePath(ROTA_AVALIADOR);
  revalidatePath(`/dashboard/imoveis/${p.property_id}/nivel`);
  return { ok: true, mensagem: TEXTO_RECUSA_PARA_O_MORADOR };
}

/**
 * Ausência na visita agendada. Avaliador ausente (registrado pelo dono ou pelo admin): o pedido volta ao dono para escolher outro avaliador,
 * sem custo ao dono, e a ausência conta para os critérios públicos de qualidade (revisão humana, nunca suspensão automática). Dono ou morador ausente (registrado pelo avaliador): o pedido
 * fica "ausencia" e nova visita é novo pedido pela tabela.
 */
export async function registrarAusencia(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return SEM_ACESSO;
  const quem = String(form.get("quem") ?? "") as "dono" | "morador" | "avaliador";
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, property_id, owner_id, status, agendado_para, avaliador_id, avaliadores_credenciamento(parceiros(user_id))").eq("id", String(form.get("pedidoId") ?? "")).maybeSingle();
  if (!p || p.status !== "agendado" || !p.agendado_para || Date.parse(p.agendado_para) > Date.now()) return { ok: false, erro: "A ausência só pode ser registrada depois do horário da visita." };
  const avaliadorUser = (p.avaliadores_credenciamento as unknown as { parceiros: { user_id: string } | null } | null)?.parceiros?.user_id;
  const { data: perfil } = await s.supabase.from("profiles").select("role").eq("id", s.userId).maybeSingle();
  const ehAdmin = perfil?.role === "admin" && (await sessaoAal2(s.supabase));
  // E477: quando quem age é o admin (não o dono nem o avaliador da visita), a conta observadora só lê dado real; dado de teste segue liberado.
  if (ehAdmin && s.userId !== p.owner_id && s.userId !== avaliadorUser) {
    const recusaQa = await recusaObservador(s.userId, { imoveis: [p.property_id as string] });
    if (recusaQa) return { ok: false, erro: recusaQa };
  }
  const c = consequenciaAusencia(quem);
  if (quem === "avaliador") {
    if (!(s.userId === p.owner_id || ehAdmin)) return SEM_ACESSO;
    await avisar(s.admin, avaliadorUser, "vistoria_ausencia", ROTA_AVALIADOR, { pedidoId: p.id, propertyId: p.property_id });
    await avisar(s.admin, p.owner_id, "vistoria_ausencia", rotaDono(p.property_id), { pedidoId: p.id, propertyId: p.property_id });
    await devolverAoDono(s.admin, p.id, p.avaliador_id!, "ausencia", new Date());
    revalidatePath(`/dashboard/imoveis/${p.property_id}/nivel`);
    return { ok: true, mensagem: c.redesignarComPrioridade ? "Ausência do avaliador registrada. Escolha outro avaliador, sem custo extra para você." : undefined };
  }
  if (!(s.userId === avaliadorUser || ehAdmin)) return SEM_ACESSO;
  await s.admin.from("vistoria_pedidos").update({ status: "ausencia", atualizado_em: new Date().toISOString() }).eq("id", p.id);
  // E1128: a visita não vai acontecer neste pedido — os avisos que a anunciavam deixam de valer.
  await resolverAvisosDaVisita(s.admin, p.id);
  await avisar(s.admin, p.owner_id, "vistoria_ausencia", rotaDono(p.property_id), { pedidoId: p.id, propertyId: p.property_id });
  revalidatePath(ROTA_AVALIADOR);
  return { ok: true, mensagem: "Ausência registrada. Uma nova visita é um novo pedido pela tabela." };
}

// ── Pagamento direto (a plataforma só registra) ────────────────────────────────────────────────────────────────
export async function marcarRecebido(form: FormData): Promise<Res> {
  const c = await comoAvaliador(String(form.get("pedidoId") ?? ""));
  if (!c || !["realizada", "laudo_emitido"].includes(c.p.status)) return SEM_ACESSO;
  await c.admin.from("vistoria_pedidos").update({ recebido_marcado_em: new Date().toISOString() }).eq("id", c.p.id).is("recebido_marcado_em", null);
  revalidatePath(ROTA_AVALIADOR);
  return { ok: true };
}

export async function confirmarRecebido(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return SEM_ACESSO;
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, owner_id, property_id, recebido_marcado_em").eq("id", String(form.get("pedidoId") ?? "")).maybeSingle();
  if (!p || p.owner_id !== s.userId || !p.recebido_marcado_em) return SEM_ACESSO;
  await s.admin.from("vistoria_pedidos").update({ recebido_confirmado_em: new Date().toISOString() }).eq("id", p.id).is("recebido_confirmado_em", null);
  revalidatePath(`/dashboard/imoveis/${p.property_id}/nivel`);
  return { ok: true };
}

// ── Avaliação mútua: só conduta ────────────────────────────────────────────────────────────────────────────────
export async function avaliarConduta(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return SEM_ACESSO;
  const { data: p } = await s.admin.from("vistoria_pedidos").select("id, owner_id, property_id, status, avaliador_id, avaliadores_credenciamento(parceiros(user_id))").eq("id", String(form.get("pedidoId") ?? "")).maybeSingle();
  if (!p || p.status !== "laudo_emitido" || !p.avaliador_id) return { ok: false, erro: "A avaliação de conduta abre depois do laudo." };
  const avaliadorUser = (p.avaliadores_credenciamento as unknown as { parceiros: { user_id: string } | null } | null)?.parceiros?.user_id;
  const autor = s.userId === p.owner_id ? "dono" : s.userId === avaliadorUser ? "avaliador" : null;
  if (!autor) return SEM_ACESSO;
  const notas: Record<string, unknown> = {};
  for (const [k, v] of form.entries()) if (k.startsWith("nota_")) notas[k.slice(5)] = v;
  const v = validarConduta(autor, notas, String(form.get("comentario") ?? ""), contemContato);
  if (!v.ok) return { ok: false, erro: v.erro };
  const { error } = await s.admin.from("vistoria_conduta").insert({ pedido_id: p.id, autor, avaliador_id: p.avaliador_id, ...v.notas, comentario: v.texto });
  if (error) {
    if (error.code === "23514") return { ok: false, erro: "A avaliação de conduta fica aberta por 14 dias depois do laudo, e esse prazo terminou." };
    return { ok: false, erro: "Você já avaliou esta visita." };
  }
  // E679-B: cega, como a da estadia. Aparece ao outro lado quando os dois enviam ou quando vencem os 14 dias do laudo.
  await s.admin.rpc("publicar_conduta_avaliador", { p_pedido: p.id });
  revalidatePath(autor === "dono" ? `/dashboard/imoveis/${p.property_id}/nivel` : ROTA_AVALIADOR);
  return { ok: true };
}


/**
 * E682: o avaliador declara os PRÓPRIOS termos — valor, prazo de entrega e em quantas horas responde a um pedido. A lista
 * de escolha do dono mostra isso. A Viva não fixa nem negocia nada; sem resposta no prazo dele, o pedido volta ao dono.
 */
export async function salvarMeusTermos(form: FormData): Promise<Res> {
  if (!(await vistoriaAtiva())) return DESLIGADA;
  const s = await sessao();
  if (!s) return { ok: false, erro: "Entre na sua conta." };
  const lido = lerReais(String(form.get("valor") ?? ""));
  if (!lido.ok) return lido;
  const v = validarTermos({ valor: lido.valor ?? Number.NaN, prazoEntregaDias: Number(form.get("prazoEntregaDias")), prazoRespostaHoras: Number(form.get("prazoRespostaHoras")) });
  if (!v.ok) return v;
  const { data: parc } = await s.admin.from("parceiros").select("id").eq("user_id", s.userId).maybeSingle();
  const { data, error } = await s.admin
    .from("avaliadores_credenciamento")
    .update({ preco_proprio: v.valor, prazo_entrega_dias: v.prazoEntregaDias, prazo_resposta_horas: v.prazoRespostaHoras })
    .or(parc ? `parceiro_id.eq.${parc.id},user_id.eq.${s.userId}` : `user_id.eq.${s.userId}`)
    .in("status", ["em_teste", "ativo"])
    .select("id");
  if (error || !data?.length) return { ok: false, erro: "Só avaliador em teste ou ativo define os próprios termos." };
  revalidatePath(ROTA_AVALIADOR);
  return { ok: true, mensagem: "Termos salvos. O proprietário os vê na lista de escolha." };
}

/**
 * E1099 parte 2 (ORDEM-DUET-458 §2): o avaliador escreve o PRÓPRIO "Sobre" (opcional; vazio apaga e a secção some do
 * perfil público). Só o credenciamento da sessão — nunca o de outro.
 */
export async function salvarMeuSobre(form: FormData): Promise<Res> {
  const s = await sessao();
  if (!s) return { ok: false, erro: "Entre na sua conta." };
  const v = normalizarSobre(String(form.get("sobre") ?? ""));
  if (!v.ok) return v;
  const { data: parc } = await s.admin.from("parceiros").select("id").eq("user_id", s.userId).maybeSingle();
  const { data, error } = await s.admin
    .from("avaliadores_credenciamento")
    .update({ sobre: v.valor })
    .or(parc ? `parceiro_id.eq.${parc.id},user_id.eq.${s.userId}` : `user_id.eq.${s.userId}`)
    .select("id, numero_credenciado");
  if (error || !data?.length) return { ok: false, erro: "Não encontramos o seu credenciamento." };
  revalidatePath(ROTA_AVALIADOR);
  for (const c of data as { numero_credenciado: string | null }[]) if (c.numero_credenciado) revalidatePath(`/avaliadores/${c.numero_credenciado}`);
  return { ok: true, mensagem: v.valor ? "Texto salvo. Ele aparece no seu perfil público." : "Texto apagado. A seção Sobre não aparece no seu perfil." };
}
