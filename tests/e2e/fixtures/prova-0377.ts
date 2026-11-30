/*
  A prova EXECUTADA da 0377 (E1276; lotes 45, 47 e 48; ORDEM-DUET 1504), no molde da t1821. Num banco descartável com a
  forma das tabelas que as avaliações e o chat tocam, as funções TAL COMO as migrações até à 0376 as deixaram (a
  contem_documento da 0354, os três gatilhos das avaliações da 0322/0323 e o trg_mask_body do chat):
   - antes: o CNPJ escrito em 14 dígitos seguidos passa pelas três superfícies das avaliações (a perda da 0354); a forma
     com pontuação só é apanhada por acaso, pela regra do RG;
   - com a 0377 (o aplicar de produção, TAL COMO ESTÁ): as avaliações e as avaliações de parceiro vão para moderação com o
     mesmo motivo do CPF, e a resposta é recusada com o 23514 e a mesma mensagem do CPF; o chat fica exatamente como
     estava (o CNPJ em 14 dígitos continua a passar no chat; o CPF e o RG continuam recusados em todas as superfícies);
   - a alternativa do CNPJ da 0377, sozinha (sem a regra do RG), apanha as duas formas;
   - o rollback repõe os três gatilhos letra a letra, apaga a função nova e o registo, e o aplicar corre de novo.
*/
import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { noBanco } from "./prova-0374.ts";

export const CNPJ_DIGITOS = "o CNPJ da empresa é 12345678000195, pode conferir";
export const CNPJ_PONTUADO = "o CNPJ da empresa é 12.345.678/0001-95, pode conferir";
export const CPF = "meu CPF é 529.982.247-25";
export const RG = "RG 12.345.678-9";
const LIMPO = "Estadia ótima, tudo como no anúncio.";

type Superficie = string | null;
export type ProvaDa0377 = {
  antes: Record<string, Superficie>;
  aplica: { erroMigracao: string | null; erro: string | null; reaplica: string | null; registos: number; nome: string | null };
  depois: Record<string, Superficie> & { erro?: string };
  /** A expressão do CNPJ da 0377, sozinha (sem a regra do RG), contra as duas formas. */
  alternativa: { pontuado: boolean; digitos: boolean; cpf: boolean; limpo: boolean };
  rollback: { erro: string | null; gatilhosDeHoje: boolean; funcaoNova: boolean; registos: number; aplicaDeNovo: string | null };
};

/** A última definição de uma função nas migrações até à 0376, TAL COMO ESTÁ (o bloco create or replace … $$;). */
export function ultimaDefinicao(nome: string, ate = "0376"): string {
  let achada: string | null = null;
  for (const f of readdirSync("supabase/migrations").filter((x) => x.endsWith(".sql") && x.slice(0, 4) <= ate).sort()) {
    const texto = readFileSync(`supabase/migrations/${f}`, "utf8");
    const re = new RegExp(`create or replace function public\\.${nome}\\([\\s\\S]*?\\n\\$\\$;`, "g");
    for (const m of texto.matchAll(re)) achada = m[0];
  }
  if (!achada) throw new Error(`sem definição de ${nome}`);
  return achada;
}

/** A expressão do CNPJ que a 0377 junta (o literal depois de "t ~" na contem_documento_avaliacao). */
export function alternativaDoCnpj(mig: string): string {
  const corpo = /create or replace function public\.contem_documento_avaliacao\(t text\)[\s\S]*?\n\$\$;/.exec(mig)?.[0] ?? "";
  const m = /t ~ ('(?:[^']|'')*')/.exec(corpo);
  if (!m) throw new Error("a 0377 não tem a alternativa do CNPJ na contem_documento_avaliacao");
  return m[1];
}

const ids = {
  dono: "61111111-1111-4111-8111-111111111111",
  morador: "61111111-1111-4111-8111-111111111112",
  imovel: "62222222-2222-4222-8222-222222222222",
  contrato: "63333333-3333-4333-8333-333333333333",
  parceiroUser: "64444444-4444-4444-8444-444444444444",
  parceiro: "65555555-5555-4555-8555-555555555555",
  pedido: "66666666-6666-4666-8666-666666666666",
  publicada: "67777777-7777-4777-8777-777777777777",
};

export async function provarA0377(urlDoServidor: string, funcoesDeHoje: string[], mig0377: string, aplicar0377: string, rollback0377: string): Promise<ProvaDa0377> {
  const banco = `prova_0377_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, funcoesDeHoje, mig0377, aplicar0377, rollback0377);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, funcoesDeHoje: string[], mig: string, apl: string, rb: string): Promise<ProvaDa0377> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const definicoes = async () =>
    (await db`select string_agg(regexp_replace(pg_get_functiondef(p.oid), '\\s+', ' ', 'g'), ' | ' order by p.proname) as d
                from pg_proc p where p.pronamespace = 'public'::regnamespace
                 and p.proname in ('avaliacao_valida', 'parceiro_avaliacao_valida', 'avaliacao_resposta_valida', 'trg_mask_body', 'contem_documento')`)[0]?.d as string;
  const funcaoNova = async () => (await db`select count(*)::int as n from pg_proc where proname = 'contem_documento_avaliacao'`)[0].n > 0;
  const registos = async () => db`select name from supabase_migrations.schema_migrations where version = '20261130000377'`;

  // A forma das tabelas que os três gatilhos e o chat leem (as colunas das migrações 0057, 0089, 0129, 0322 e 0323).
  await db.unsafe(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
    create schema if not exists auth;
    create or replace function auth.role() returns text language sql stable as $f$ select 'service_role'::text $f$;
    create or replace function auth.uid() returns uuid language sql stable as $f$ select null::uuid $f$;
    create schema if not exists supabase_migrations;
    create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);
    create table public.properties (id uuid primary key, owner_id uuid not null);
    create table public.contratos (id uuid primary key, property_id uuid not null, tenant_id uuid not null, status text not null, encerrado_em timestamptz);
    create table public.avaliacoes (id uuid primary key default gen_random_uuid(), contrato_id uuid not null, autor_id uuid, alvo_id uuid not null,
      imovel_id uuid, papel_autor text, status text not null default 'rascunho', notas_categorias jsonb not null default '{}'::jsonb,
      recomendaria boolean, etiquetas text[] not null default '{}', comentario_publico text, nota_privada_parte text,
      enviada_em timestamptz, publicada_em timestamptz, moderacao_motivo text);
    create table public.parceiros (id uuid primary key, user_id uuid not null);
    create table public.parceiro_pedidos (id uuid primary key, parceiro_id uuid not null, cliente_id uuid not null, status text not null, concluido_em timestamptz);
    create table public.parceiro_avaliacoes (id uuid primary key default gen_random_uuid(), pedido_id uuid not null, autor_id uuid not null,
      papel_autor text, nota int, texto text, notas_categorias jsonb not null default '{}'::jsonb, etiquetas text[] not null default '{}',
      recomendaria boolean, nota_privada_parte text, nota_privada_viva text, status text not null default 'enviada',
      enviada_em timestamptz, publicada_em timestamptz, moderacao_motivo text);
    create table public.avaliacao_respostas (id uuid primary key default gen_random_uuid(), avaliacao_id uuid, parceiro_avaliacao_id uuid,
      autor_id uuid, texto text not null);
    create table public.messages (id uuid primary key default gen_random_uuid(), body text not null);
  `);
  // As funções de hoje (até à 0376), TAL COMO ESTÃO, e os gatilhos com a declaração das migrações.
  for (const f of funcoesDeHoje) {
    const e = await tentar(f);
    if (e) throw new Error(`uma função de hoje não correu: ${e}\n${f.slice(0, 120)}`);
  }
  await db.unsafe(`
    create trigger avaliacao_valida before insert or update on public.avaliacoes for each row execute function public.avaliacao_valida();
    create trigger avaliacao_resposta_valida before insert on public.avaliacao_respostas for each row execute function public.avaliacao_resposta_valida();
    create trigger parceiro_avaliacao_valida before insert or update on public.parceiro_avaliacoes for each row execute function public.parceiro_avaliacao_valida();
    create trigger messages_mask_contact before insert or update of body on public.messages for each row execute function public.trg_mask_body();
    insert into public.properties (id, owner_id) values ('${ids.imovel}', '${ids.dono}');
    insert into public.contratos (id, property_id, tenant_id, status, encerrado_em) values ('${ids.contrato}', '${ids.imovel}', '${ids.morador}', 'concluido', now() - interval '1 day');
    insert into public.parceiros (id, user_id) values ('${ids.parceiro}', '${ids.parceiroUser}');
    insert into public.parceiro_pedidos (id, parceiro_id, cliente_id, status, concluido_em) values ('${ids.pedido}', '${ids.parceiro}', '${ids.morador}', 'concluido', now() - interval '1 day');
  `);
  const deHoje = await definicoes();
  await db.unsafe(`alter table public.avaliacoes disable trigger avaliacao_valida;
    insert into public.avaliacoes (id, contrato_id, autor_id, alvo_id, status) values ('${ids.publicada}', '${ids.contrato}', '${ids.dono}', '${ids.morador}', 'publicada');
    alter table public.avaliacoes enable trigger avaliacao_valida;`);

  /** O que cada superfície faz com um texto: o estado (moderação ou não) e o motivo, ou o erro com o código. */
  const avaliacao = async (texto: string): Promise<Superficie> => {
    try {
      const [r] = await db`insert into public.avaliacoes (contrato_id, autor_id, alvo_id, status, notas_categorias, recomendaria, comentario_publico)
        values (${ids.contrato}, ${ids.morador}, ${ids.dono}, 'enviada', '{"imovel_como_anuncio":5,"limpeza_chegada":5,"comunicacao":5}'::jsonb, true, ${texto})
        returning status, moderacao_motivo`;
      await db`delete from public.avaliacoes where id <> ${ids.publicada}`;
      return `${r.status}${r.moderacao_motivo ? ` · ${r.moderacao_motivo}` : ""}`;
    } catch (e) {
      return `erro ${(e as { code?: string }).code}`;
    }
  };
  const parceiro = async (texto: string): Promise<Superficie> => {
    try {
      const [r] = await db`insert into public.parceiro_avaliacoes (pedido_id, autor_id, nota, texto, notas_categorias, recomendaria)
        values (${ids.pedido}, ${ids.morador}, 5, ${texto}, '{"qualidade":5,"pontualidade":5,"cuidado_imovel":5}'::jsonb, true)
        returning status, moderacao_motivo`;
      await db`delete from public.parceiro_avaliacoes`;
      return `${r.status}${r.moderacao_motivo ? ` · ${r.moderacao_motivo}` : ""}`;
    } catch (e) {
      return `erro ${(e as { code?: string }).code}`;
    }
  };
  const resposta = async (texto: string): Promise<Superficie> => {
    try {
      await db`insert into public.avaliacao_respostas (avaliacao_id, texto) values (${ids.publicada}, ${texto})`;
      await db`delete from public.avaliacao_respostas`;
      return "gravada";
    } catch (e) {
      return `erro ${(e as { code?: string }).code} · ${(e as Error).message}`;
    }
  };
  const chat = async (texto: string): Promise<Superficie> => {
    try {
      await db`insert into public.messages (body) values (${texto})`;
      await db`delete from public.messages`;
      return "gravada";
    } catch (e) {
      return `erro ${(e as { code?: string }).code} · ${(e as Error).message}`;
    }
  };
  const todas = async (): Promise<Record<string, Superficie>> => {
    const r: Record<string, Superficie> = {};
    for (const [nome, fn] of Object.entries({ avaliacao, parceiro, resposta, chat }))
      for (const [rotulo, texto] of Object.entries({ cnpjDigitos: CNPJ_DIGITOS, cnpjPontuado: CNPJ_PONTUADO, cpf: CPF, rg: RG, limpo: LIMPO })) r[`${nome}.${rotulo}`] = await fn(texto);
    return r;
  };

  // Antes: o estado de hoje.
  const antes = await todas();

  // A 0377: a migração, e o aplicar de produção (que é o que corre), de volta ao estado de hoje entre os dois.
  const erroMigracao = await tentar(mig);
  for (const f of funcoesDeHoje) await db.unsafe(f);
  await tentar("drop function if exists public.contem_documento_avaliacao(text)");
  const erro = await tentar(apl);
  const reaplica = await tentar(apl);
  const reg = await registos();
  const aplica = { erroMigracao, erro, reaplica, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null };

  const depois = await todas().catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }));

  // A alternativa do CNPJ, sozinha.
  const expr = alternativaDoCnpj(mig);
  const casa = async (t: string) => (await db.unsafe(`select ($1::text ~ ${expr}) as c`, [t]))[0].c as boolean;
  const alternativa = { pontuado: await casa(CNPJ_PONTUADO), digitos: await casa(CNPJ_DIGITOS), cpf: await casa(CPF), limpo: await casa(LIMPO) };

  const erroRb = await tentar(rb);
  const rollback = { erro: erroRb, gatilhosDeHoje: (await definicoes()) === deHoje, funcaoNova: await funcaoNova(), registos: (await registos()).length, aplicaDeNovo: await tentar(apl) };
  return { antes, aplica, depois, alternativa, rollback };
}
