#!/usr/bin/env node
/*
  Repor o papel da conta de teste do proprietário (15/12). O t2513 do #4813 (seletor de modo, variante A) corre com
  authFile("proprietario"), alterna morador → proprietário → morador e deixa o papel gravado em morador
  (profiles.papel_ativo). O Início só desenha o InicioDono no modo dono (visao-geral-client.tsx), por isso desde então
  o /dashboard dessa conta mostra o Início do morador em todas as prévias, e o t40:13 e o t8 (T-RASC-2, -6, -4) não
  acham o inicio-dono-principal. Este passo põe a conta de volta no modo proprietário.

  Cercas: só o banco de TESTE_SUPABASE_URL (a trava da semente: nunca o de produção); só a conta de
  TESTES_PROPRIETARIO_EMAIL, e só se for de proprietário; só papel_ativo e preferred_mode, nada mais. (A conta do E2E
  da prévia não tem is_teste: a primeira corrida, 49665514168, recusou-a por isso e nada escreveu. A base já é a de
  testes pela trava da semente.)
  Idempotente: já no modo proprietário, nada escreve. Nunca imprime o e-mail nem hosts.

  Uso (o workflow semear-teste.yml, com repor_papel_proprietario = true):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    TESTES_PROPRIETARIO_EMAIL=… node scripts/teste/repor-papel-proprietario.mjs
*/
import { fileURLToPath } from "node:url";
import { travaDaSemente } from "./elenco.mjs";

/** O modo proprietário, nas duas colunas que o Início lê (papel ativo, fonte única, e o modo preferido). */
export const PAPEL_DO_PROPRIETARIO = Object.freeze({ papel_ativo: "proprietario", preferred_mode: "owner" });

/** As recusas (vazio = pode correr): a trava da semente, a chave de serviço e o e-mail da conta. */
export function travaDoPapel(env) {
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  if (!String(env.TESTES_PROPRIETARIO_EMAIL ?? "").trim()) erros.push("falta TESTES_PROPRIETARIO_EMAIL");
  return erros;
}

/** PURO. Actualizar (só as duas colunas), nada (já está no modo proprietário) ou erro (com o motivo). */
export function planoDoPapel(conta) {
  if (!conta) return { acao: "erro", motivo: "a conta de TESTES_PROPRIETARIO_EMAIL não existe no banco de teste" };
  if (conta.role !== "owner") return { acao: "erro", motivo: "a conta não é de proprietário: recusado" };
  const certo = Object.entries(PAPEL_DO_PROPRIETARIO).every(([k, v]) => conta[k] === v);
  if (certo) return { acao: "nada" };
  return { acao: "actualizar", id: conta.id, campos: { ...PAPEL_DO_PROPRIETARIO } };
}

/** Repõe pelo porto. Devolve "reposto" ou "ja-estava"; lança com o motivo em qualquer recusa. */
export async function reporPapelProprietario(porto, email) {
  const plano = planoDoPapel(await porto.acharConta(email));
  if (plano.acao === "nada") return "ja-estava";
  if (plano.acao === "erro") throw new Error(plano.motivo);
  const n = await porto.actualizar(plano.id, plano.campos);
  if (n !== 1) throw new Error(`a actualização tocou ${n} linhas (esperava 1)`);
  return "reposto";
}

/** O porto real (Supabase): a procura da conta e a actualização das duas colunas. Exportado para os testes da Pista 3 (#4820, 17/12). */
export function portoSupabase(admin) {
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message}`);
  };
  return {
    async acharConta(email) {
      const { data, error } = await admin.from("profiles").select("id, role, papel_ativo, preferred_mode").eq("email", email.trim().toLowerCase()).maybeSingle();
      falha("achar a conta", error);
      return data;
    },
    async actualizar(id, campos) {
      const { data, error } = await admin.from("profiles").update(campos).eq("id", id).eq("role", "owner").select("id");
      falha("actualizar o papel", error);
      return (data ?? []).length;
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDoPapel(env);
  for (const e of erros) console.error(`::error::repor papel: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await reporPapelProprietario(portoSupabase(admin), env.TESTES_PROPRIETARIO_EMAIL);
    console.log(r === "reposto" ? "✅ conta de teste do proprietário reposta no modo proprietário (papel_ativo, preferred_mode)" : "✓ a conta já estava no modo proprietário: nada escrito");
  } catch (e) {
    console.error(`::error::repor papel: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
