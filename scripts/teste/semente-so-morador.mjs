#!/usr/bin/env node
/*
  §79/§80 do coordenador (18/12/2026): a conta só de morador, por um passo só dela. A semente geral não serve para isto:
  com as contas já criadas, ela reescreve o perfil de cada conta do elenco (gravarPerfil), mexe no Auth do projeto e
  assina a estadia da Z-067. A prova de fecho das 12:00 depende dessas contas como estão. Este passo só acrescenta a
  conta nova.

  Cercas:
    - só o banco de TESTE_SUPABASE_URL (a trava da semente: nunca o de produção);
    - só a conta CONTA_SO_MORADOR do elenco: cria-a se faltar (Auth + perfil com as marcas do elenco); se já existir,
      não escreve nada e só a confere;
    - nenhuma outra conta, imóvel ou contrato é lido para escrita.
  No fim confere: a conta existe, é só morador (role tenant, sem imóvel, sem contrato como morador) e está marcada como
  de teste. Nunca imprime o e-mail nem hosts.

  Uso (o workflow semear-teste.yml, com semente_so_morador = true):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    node scripts/teste/semente-so-morador.mjs
*/
import { fileURLToPath } from "node:url";
import { CONTA_SO_MORADOR, ELENCO, travaDaSemente } from "./elenco.mjs";

/** A linha do elenco da conta só de morador (a mesma fonte da semente geral). */
export const LINHA_SO_MORADOR = ELENCO.find((c) => c.email === CONTA_SO_MORADOR);

/** As recusas (vazio = pode correr): a trava da semente e a chave de serviço. */
export function travaDoSoMorador(env) {
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  return erros;
}

/** PURO. O que falta para a conta estar certa (vazio = certa): só morador e marcada como de teste. */
export function conferirSoMorador(c) {
  if (!c) return ["a conta só de morador não existe"];
  const erros = [];
  for (const [marca, valor] of Object.entries(LINHA_SO_MORADOR.marcas)) {
    const real = Object.hasOwn(c.perfil ?? {}, marca) ? c.perfil[marca] : "(ausente)";
    if (real !== valor) erros.push(`${marca} é ${JSON.stringify(real)}, devia ser ${JSON.stringify(valor)}`);
  }
  if (c.imoveis !== 0) erros.push(`tem ${c.imoveis} imóvel(is): não é só morador`);
  if (c.contratos !== 0) erros.push(`tem ${c.contratos} contrato(s): a prova pede uma conta sem estadia`);
  return erros;
}

/** Cria a conta se faltar (só ela) e confere-a. Devolve "criada" ou "ja-existia"; lança com os motivos se não conferir. */
export async function semearSoMorador({ porto, senha }) {
  let id = await porto.acharId(CONTA_SO_MORADOR);
  let resultado = "ja-existia";
  if (!id) {
    id = await porto.criarConta({ email: CONTA_SO_MORADOR, senha, nome: LINHA_SO_MORADOR.nome });
    await porto.gravarPerfil(id, { email: CONTA_SO_MORADOR, full_name: LINHA_SO_MORADOR.nome, ...LINHA_SO_MORADOR.marcas });
    resultado = "criada";
  }
  const erros = conferirSoMorador(await porto.lerConta(id));
  if (erros.length) throw new Error(`a conta só de morador não confere: ${erros.join("; ")}`);
  return resultado;
}

/** O porto real (Supabase, chave de serviço do projeto de testes). */
export function portoSupabase(admin) {
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message ?? e}`);
  };
  return {
    async acharId(email) {
      for (let page = 1; ; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        falha("listar contas", error);
        const us = data?.users ?? [];
        const u = us.find((x) => !x.deleted_at && String(x.email ?? "").toLowerCase() === email);
        if (u) return u.id;
        if (us.length < 1000) return null;
      }
    },
    async criarConta({ email, senha, nome }) {
      const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { full_name: nome } });
      falha("criar a conta", error);
      return data.user.id;
    },
    async gravarPerfil(id, marcas) {
      const { error } = await admin.from("profiles").upsert({ id, ...marcas }, { onConflict: "id" });
      falha("gravar o perfil", error);
    },
    async lerConta(id) {
      const { data: perfil, error } = await admin.from("profiles").select("role, is_teste, qa_admin, qa_leitor, recebe_alertas_operacionais").eq("id", id).maybeSingle();
      falha("ler o perfil", error);
      const im = await admin.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", id);
      falha("contar imóveis", im.error);
      const ct = await admin.from("contratos").select("id", { count: "exact", head: true }).eq("tenant_id", id);
      falha("contar contratos", ct.error);
      return { perfil: perfil ?? null, imoveis: im.count ?? 0, contratos: ct.count ?? 0 };
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDoSoMorador(env);
  for (const e of erros) console.error(`::error::conta só de morador: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await semearSoMorador({ porto: portoSupabase(admin), senha: env.TESTE_SENHA });
    console.log(r === "criada" ? "✅ conta só de morador criada" : "✓ a conta só de morador já existia: nada escrito");
    console.log("✓ confere: existe · role tenant · is_teste true · sem marcas de equipe/QA · imóveis 0 · contratos 0 (só morador)");
  } catch (e) {
    console.error(`::error::conta só de morador: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
