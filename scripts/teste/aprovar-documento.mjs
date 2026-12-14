#!/usr/bin/env node
/*
  Z-066 (Gerente, autorização de 13/12): aprovar NA BASE DE TESTE um só documento — o registo
  018f02bc-7670-40a5-a719-b511ea07283f, do imóvel 739c8f39-e4f2-4776-9c88-f0a935e5f34c —, em nome da conta
  equipe.decide@teste.vivanomads.test. Aprovar, nunca recusar. A extensão mínima da semente: grava o mesmo que
  moderarDocumento (src/lib/data/documentos-admin.ts) grava — a decisão de montarDecisaoDocumento, com o revisor = a
  equipe, e a linha "aprovar_documento" no moderacao_log —, com as mesmas travas: o documento pendente e com ficheiro, o
  CPF/CNPJ válido do dono (motivoBloqueioAprovacao), ninguém aprova o próprio documento (erroConflitoInteresse).
  Fica de fora o e-mail ao dono (o aviso da decisão), que vive no servidor do site.

  Cercas: só o banco de TESTE_SUPABASE_URL (nunca o de produção, comparado com PRODUCAO_SUPABASE_HOST); só este
  registo; o update só pelo id e só se ainda pendente. Idempotente: o já aprovado não se toca. Nenhum número de
  documento entra no registo.

  Uso (o workflow semear-teste.yml, com aprovar_documento_z066 = true):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    node scripts/teste/aprovar-documento.mjs
*/
import { fileURLToPath } from "node:url";
import { DOMINIO_TESTE, travaDaSemente } from "./elenco.mjs";
import { montarDecisaoDocumento } from "../../src/lib/data/decisao-documento.ts";
import { motivoBloqueioAprovacao } from "../../src/lib/documento-pessoa.ts";
import { erroConflitoInteresse } from "../../src/lib/moderacao/conflito-interesse.ts";

/** O único documento que este passo aprova (a autorização do Gerente nomeia-o). */
export const ALVO_DOCUMENTO = Object.freeze({ qualId: "018f02bc-7670-40a5-a719-b511ea07283f", propertyId: "739c8f39-e4f2-4776-9c88-f0a935e5f34c" });
/** Em nome de quem: a conta de administração da equipe do elenco (papel admin, não observadora). */
export const APROVADOR = `equipe.decide@${DOMINIO_TESTE}`;

/** As recusas (vazio = pode correr): a trava da semente (banco de testes, nunca produção) e a chave de serviço. */
export function travaDaAprovacao(env) {
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  return erros;
}

/** PURO. O que fazer com a linha lida: aprovar (com a decisão), nada (já aprovado) ou erro (com o motivo). */
export function planoDaAprovacao({ linha, aprovadorId, perfilDono, agora }) {
  if (!linha) return { acao: "erro", motivo: "o registo do documento não existe" };
  if (linha.id !== ALVO_DOCUMENTO.qualId) return { acao: "erro", motivo: "o registo não é o autorizado" };
  if (linha.property_id !== ALVO_DOCUMENTO.propertyId) return { acao: "erro", motivo: "o registo não é do imóvel autorizado" };
  if (linha.document_status === "approved") return { acao: "nada" };
  if (linha.document_status !== "pending") return { acao: "erro", motivo: `o documento não está pendente (${linha.document_status}): não se toca` };
  if (!linha.document_path) return { acao: "erro", motivo: "o documento não tem ficheiro" };
  if (!aprovadorId) return { acao: "erro", motivo: "a conta da equipe não existe" };
  const conflito = erroConflitoInteresse(linha.owner_id, aprovadorId);
  if (conflito) return { acao: "erro", motivo: "o aprovador é o dono do documento" };
  const bloqueio = motivoBloqueioAprovacao(perfilDono);
  if (bloqueio) return { acao: "erro", motivo: bloqueio };
  return { acao: "aprovar", decisao: montarDecisaoDocumento(true, "", aprovadorId, agora) };
}

/** Aprova o documento alvo pelo porto. Devolve "aprovado" ou "ja-aprovado"; lança com o motivo em qualquer recusa. */
export async function aprovarDocumentoDeTeste(porto, agora = new Date()) {
  const linha = await porto.lerLinha(ALVO_DOCUMENTO.qualId);
  const aprovador = await porto.acharAprovador(APROVADOR);
  if (aprovador && aprovador.role !== "admin") throw new Error("a conta da equipe não tem o papel de admin");
  const perfilDono = linha?.owner_id ? await porto.lerPerfilDono(linha.owner_id) : null;
  const plano = planoDaAprovacao({ linha, aprovadorId: aprovador?.id ?? null, perfilDono, agora });
  if (plano.acao === "nada") return "ja-aprovado";
  if (plano.acao === "erro") throw new Error(plano.motivo);
  const n = await porto.aprovar(ALVO_DOCUMENTO.qualId, plano.decisao);
  if (n !== 1) throw new Error(`o update tocou ${n} linhas (esperada 1)`);
  await porto.registarModeracao({ admin_id: aprovador.id, acao: "aprovar_documento", alvo_tipo: "qualificacao", alvo_id: ALVO_DOCUMENTO.qualId, motivo: null });
  return "aprovado";
}

function portoSupabase(admin) {
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message}`);
  };
  return {
    async lerLinha(id) {
      const { data, error } = await admin.from("qualification_checklists").select("id, property_id, owner_id, document_status, document_path").eq("id", id).maybeSingle();
      falha("ler o documento", error);
      return data;
    },
    async acharAprovador(email) {
      const { data, error } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
      falha("achar a equipe", error);
      return data;
    },
    async lerPerfilDono(id) {
      const { data, error } = await admin.from("profiles").select("person_type, cpf, cnpj, company_name, cpf_representante").eq("id", id).maybeSingle();
      falha("ler o perfil do dono", error);
      return data;
    },
    async aprovar(id, decisao) {
      const { data, error } = await admin.from("qualification_checklists").update(decisao).eq("id", id).eq("document_status", "pending").select("id");
      falha("aprovar o documento", error);
      return (data ?? []).length;
    },
    async registarModeracao(r) {
      const { error } = await admin.from("moderacao_log").insert(r);
      falha("registar a moderação", error);
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDaAprovacao(env);
  for (const e of erros) console.error(`::error::aprovar documento: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await aprovarDocumentoDeTeste(portoSupabase(admin));
    console.log(r === "aprovado" ? `✅ documento ${ALVO_DOCUMENTO.qualId} aprovado (em nome da equipe)` : `✓ documento ${ALVO_DOCUMENTO.qualId} já estava aprovado: nada escrito`);
  } catch (e) {
    console.error(`::error::aprovar documento: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
