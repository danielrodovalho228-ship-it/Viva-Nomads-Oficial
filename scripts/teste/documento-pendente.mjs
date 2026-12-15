#!/usr/bin/env node
/*
  T-DOC (Gerente, 14/12): a perna dos portões do tests/e2e/specs/t9-documentos.spec.ts (o checklist habilita o
  Aprovar; o motivo habilita a Recusa) não corre porque a base de TESTE não tem documento pendente. Este passo deixa
  UM documento pendente que o T-DOC consegue exercer:
    - do dono do elenco com CPF válido (paulo.essencial): sem ele, o cartão nasce com aprovar-bloqueado
      (motivoBloqueioAprovacao) e o T-DOC deixa-o de fora;
    - SEM imóvel: não recalcula a faixa de ninguém (o gatilho qualification_checklists_faixa_dono procura o dono pelo
      imóvel) nem acende "Documento do imóvel em análise" nas pendências do dono (lidas por imóvel);
    - sem ficheiro, sem conferência, com a marca da semente no formulário.
  O T-DOC não grava decisão, por isso o pendente fica para as corridas seguintes.

  Cercas: só o banco de TESTE_SUPABASE_URL (nunca o de produção, comparado com PRODUCAO_SUPABASE_HOST); só insere,
  nunca actualiza nem apaga. Idempotente: com um pendente sem imóvel do mesmo dono, nada escreve.

  Uso (o workflow semear-teste.yml, com documento_pendente_t9 = true):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    node scripts/teste/documento-pendente.mjs
*/
import { fileURLToPath } from "node:url";
import { DOMINIO_TESTE, travaDaSemente } from "./elenco.mjs";
import { motivoBloqueioAprovacao } from "../../src/lib/documento-pessoa.ts";

/** O dono do documento pendente: a persona do elenco com CPF válido. */
export const DONO_DO_PENDENTE = `paulo.essencial@${DOMINIO_TESTE}`;
/** A marca no formulário, para se saber de onde veio a linha. */
export const MARCA_DA_SEMENTE = Object.freeze({ semente: "t9-portoes-documento" });

/** As recusas (vazio = pode correr): a trava da semente (banco de testes, nunca produção) e a chave de serviço. */
export function travaDoPendente(env) {
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  return erros;
}

/** PURO. Inserir (com a linha), nada (já há pendente sem imóvel do dono) ou erro (com o motivo). */
export function planoDoPendente({ dono, pendentes, agora }) {
  if (!dono) return { acao: "erro", motivo: `a conta ${DONO_DO_PENDENTE} não existe` };
  if (dono.role !== "owner") return { acao: "erro", motivo: "a conta do pendente não é de proprietário" };
  if (motivoBloqueioAprovacao(dono)) return { acao: "erro", motivo: "o dono não tem CPF válido: o cartão nasceria com a aprovação bloqueada" };
  if ((pendentes ?? []).length) return { acao: "nada" };
  return {
    acao: "inserir",
    linha: {
      owner_id: dono.id,
      property_id: null,
      document_status: "pending",
      document_path: null,
      document_uploaded_at: agora.toISOString(),
      conferencia: null,
      conferido_por: null,
      revisao_ate: null,
      formulario: { ...MARCA_DA_SEMENTE },
    },
  };
}

/** Garante o pendente pelo porto. Devolve "criado" ou "ja-existe"; lança com o motivo em qualquer recusa. */
export async function garantirDocumentoPendente(porto, agora = new Date()) {
  const dono = await porto.acharDono(DONO_DO_PENDENTE);
  const pendentes = dono ? await porto.lerPendentesSemImovel(dono.id) : [];
  const plano = planoDoPendente({ dono, pendentes, agora });
  if (plano.acao === "nada") return "ja-existe";
  if (plano.acao === "erro") throw new Error(plano.motivo);
  const id = await porto.inserir(plano.linha);
  if (!id) throw new Error("a inserção não devolveu a linha");
  return "criado";
}

function portoSupabase(admin) {
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message}`);
  };
  return {
    async acharDono(email) {
      const { data, error } = await admin.from("profiles").select("id, role, person_type, cpf, cnpj, company_name, cpf_representante").eq("email", email).maybeSingle();
      falha("achar o dono", error);
      return data;
    },
    async lerPendentesSemImovel(ownerId) {
      const { data, error } = await admin.from("qualification_checklists").select("id").eq("owner_id", ownerId).is("property_id", null).eq("document_status", "pending");
      falha("ler os pendentes", error);
      return data ?? [];
    },
    async inserir(linha) {
      const { data, error } = await admin.from("qualification_checklists").insert(linha).select("id").maybeSingle();
      falha("inserir o pendente", error);
      return data?.id ?? null;
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDoPendente(env);
  for (const e of erros) console.error(`::error::documento pendente: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await garantirDocumentoPendente(portoSupabase(admin));
    console.log(r === "criado" ? "✅ documento pendente criado (sem imóvel, para os portões do T-DOC)" : "✓ já havia um documento pendente sem imóvel: nada escrito");
  } catch (e) {
    console.error(`::error::documento pendente: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
