import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { FORMA_DE_ANTES } from "./prova-0385";

/*
  E1352 / 0386 (E1349-b, ORDEM-DUET-2011; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável) — a prova executada da 0386. Cria um BANCO descartável com a forma da prova da 0385 (o mesmo caso: A, D
  equipe, E contrato ativo…), corre a 0385, depois a 0386, o aplicar e o rollback de produção TAL COMO ESTÃO, e mede o
  contador motivos_apagar_conta. O banco é apagado.
  Pessoas novas, sem pendências: H, I e J (apagam com motivo, com o mesmo motivo e com um motivo inválido), K (a falha
  no meio, com motivo) e L (apaga pela assinatura antiga depois do rollback).
*/
export type ProvaDa0386 = {
  erro0385: string | null;
  erro0386: string | null;
  colunas: { nome: string; tipo: string }[];
  chave: string[];
  portas: {
    tabela: { papel: string; select: boolean; insert: boolean; update: boolean }[];
    authApagar: boolean;
    anonApagar: boolean;
    servicoApagar: boolean;
    assinaturaAntiga: string | null;
  };
  semMotivo: { erro: string | null; apagada: boolean; linhas: number };
  comMotivo: { erro: string | null; apagada: boolean; linhas: { mes: string; motivo: string; n: number }[]; mesDeBrasilia: string };
  mesmoMotivo: { erro: string | null; n: number };
  repeticao: { erro: string | null; n: number; outro: number; jaApagada: boolean };
  invalido: { erro: string | null; apagada: boolean; total: number; linhas: number };
  recusas: { equipe: string | null; ativo: string | null; total: number };
  falhaNoMeio: { erro: string | null; nomeIntacto: string | null; total: number };
  auditoriaSemMotivo: { colunas: string[]; temMotivo: boolean };
  reaplicar: string | null;
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollback: { erro: string | null; registo: number; nova: string | null; antiga: string | null; apagaPelaAntiga: string | null; tabelaComLinhas: number };
};

const VERSAO = "20261206000386";
const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

const A = "00000000-0000-4000-8000-00000000000a";
const D = "00000000-0000-4000-8000-00000000000d";
const E = "00000000-0000-4000-8000-00000000000e";
const H = "00000000-0000-4000-8000-000000000021";
const I = "00000000-0000-4000-8000-000000000022";
const J = "00000000-0000-4000-8000-000000000023";
const K = "00000000-0000-4000-8000-000000000024";
const L = "00000000-0000-4000-8000-000000000025";

export async function provarA0386(urlDoServidor: string, m0385: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0386> {
  const banco = `prova_0386_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      const tentar = async (sql: string): Promise<string | null> => {
        try {
          await db.unsafe(sql);
          return null;
        } catch (e) {
          await db.unsafe("rollback").catch(() => undefined);
          return e instanceof Error ? e.message : String(e);
        }
      };
      const um = async (sql: string) => (await db.unsafe(sql))[0];
      const contar = async (sql: string) => Number((await um(sql)).n);
      const total = () => contar(`select coalesce(sum(n), 0)::int as n from public.motivos_apagar_conta`);
      const apagada = async (id: string) => (await um(`select apagada_em is not null as a from public.profiles where id = '${id}'`))?.a === true;

      await db.unsafe(FORMA_DE_ANTES);
      await db.unsafe(`insert into public.profiles (id, role, full_name, email) values
        ('${H}', 'tenant', 'Helena', 'h@lab.test'), ('${I}', 'tenant', 'Igor', 'i@lab.test'), ('${J}', 'tenant', 'Joana', 'j@lab.test'),
        ('${K}', 'tenant', 'Kátia', 'k@lab.test'), ('${L}', 'tenant', 'Lucas', 'l@lab.test');`);
      const erro0385 = await tentar(m0385);
      const erro0386 = await tentar(migracao);

      const colunas = (
        await db.unsafe(`select column_name as nome, data_type as tipo from information_schema.columns
          where table_schema = 'public' and table_name = 'motivos_apagar_conta' order by ordinal_position`)
      ).map((r) => ({ nome: r.nome as string, tipo: r.tipo as string }));
      const chave = (
        await db.unsafe(`select a.attname as c from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
          where i.indrelid = 'public.motivos_apagar_conta'::regclass and i.indisprimary order by a.attname`).catch(() => [])
      ).map((r) => r.c as string);
      const tabela = [];
      for (const papel of ["anon", "authenticated", "service_role"]) {
        const r = await um(`select has_table_privilege('${papel}', 'public.motivos_apagar_conta', 'select') as s,
          has_table_privilege('${papel}', 'public.motivos_apagar_conta', 'insert') as i,
          has_table_privilege('${papel}', 'public.motivos_apagar_conta', 'update') as u`).catch(() => ({ s: true, i: true, u: true }));
        tabela.push({ papel, select: r.s as boolean, insert: r.i as boolean, update: r.u as boolean });
      }
      const pode = async (papel: string) =>
        ((await um(`select has_function_privilege('${papel}', 'public.apagar_conta(uuid, text)', 'execute') as p`).catch(() => ({ p: null })))?.p ?? null) as boolean;
      const portas = {
        tabela,
        authApagar: await pode("authenticated"),
        anonApagar: await pode("anon"),
        servicoApagar: await pode("service_role"),
        assinaturaAntiga: ((await um(`select to_regprocedure('public.apagar_conta(uuid)')::text as f`))?.f as string) ?? null,
      };

      // Sem motivo (a chamada só com o alvo, como a de antes): apaga e não conta.
      const semMotivo = {
        erro: await tentar(`select public.apagar_conta('${A}')`),
        apagada: await apagada(A),
        linhas: await contar(`select count(*)::int as n from public.motivos_apagar_conta`),
      };
      // Com motivo: +1 no mês (de Brasília) desse motivo.
      const erroH = await tentar(`select public.apagar_conta('${H}', 'taxa_ou_preco')`);
      const comMotivo = {
        erro: erroH,
        apagada: await apagada(H),
        linhas: (await db.unsafe(`select mes::text as mes, motivo, n from public.motivos_apagar_conta order by motivo`).catch(() => [])).map((r) => ({
          mes: r.mes as string,
          motivo: r.motivo as string,
          n: r.n as number,
        })),
        mesDeBrasilia: (await um(`select date_trunc('month', now() at time zone 'America/Sao_Paulo')::date::text as m`)).m as string,
      };
      const nTaxa = () => contar(`select coalesce(sum(n), 0)::int as n from public.motivos_apagar_conta where motivo = 'taxa_ou_preco'`);
      const mesmoMotivo = { erro: await tentar(`select public.apagar_conta('${I}', 'taxa_ou_preco')`), n: await nTaxa() };
      // A repetição (conta já apagada) não conta outra vez, nem com outro motivo.
      let jaApagada = false;
      let erroRep: string | null = null;
      try {
        jaApagada = (await um(`select public.apagar_conta('${H}', 'taxa_ou_preco') as r`)).r?.ja_apagada === true;
      } catch (e) {
        erroRep = e instanceof Error ? e.message : String(e);
      }
      erroRep ??= await tentar(`select public.apagar_conta('${H}', 'outro')`);
      const repeticao = {
        erro: erroRep,
        n: await nTaxa(),
        outro: await contar(`select count(*)::int as n from public.motivos_apagar_conta where motivo = 'outro'`),
        jaApagada,
      };
      // Motivo inválido: ignorado, a conta apaga-se.
      const antesInvalido = await total();
      const erroJ = await tentar(`select public.apagar_conta('${J}', 'xpto')`);
      const invalido = {
        erro: erroJ,
        apagada: await apagada(J),
        total: (await total()) - antesInvalido,
        linhas: await contar(`select count(*)::int as n from public.motivos_apagar_conta where motivo <> 'taxa_ou_preco'`),
      };
      // As recusas não contam.
      const antesRecusas = await total();
      const recusas = {
        equipe: await tentar(`select public.apagar_conta('${D}', 'outro')`),
        ativo: await tentar(`select public.apagar_conta('${E}', 'outro')`),
        total: (await total()) - antesRecusas,
      };
      // A falha no fim da transação desfaz também o contador.
      await db.unsafe(`create function public.falha_prova() returns trigger language plpgsql as $f$ begin raise exception 'falha no meio'; end $f$;
        create trigger falha_prova before insert on public.contas_apagadas for each row execute function public.falha_prova();`);
      const antesFalha = await total();
      const falhaNoMeio = {
        erro: await tentar(`select public.apagar_conta('${K}', 'outro')`),
        nomeIntacto: ((await um(`select full_name from public.profiles where id = '${K}'`))?.full_name as string) ?? null,
        total: (await total()) - antesFalha,
      };
      await db.unsafe(`drop trigger falha_prova on public.contas_apagadas; drop function public.falha_prova();`);
      // contas_apagadas nunca recebe o motivo.
      const auditoriaSemMotivo = {
        colunas: (
          await db.unsafe(`select column_name as c from information_schema.columns where table_schema = 'public' and table_name = 'contas_apagadas' order by 1`)
        ).map((r) => r.c as string),
        temMotivo: (await contar(`select count(*)::int as n from public.contas_apagadas c where row_to_json(c)::text ~ '(taxa_ou_preco|xpto|motivo)'`)) > 0,
      };

      const reaplicar = await tentar(migracao);
      const erro1 = await tentar(aplicar);
      const erro2 = await tentar(aplicar);
      const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '${VERSAO}'`);
      const erroRb = await tentar(rollback);
      const rb = {
        erro: erroRb,
        registo: await contar(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${VERSAO}'`),
        nova: ((await um(`select to_regprocedure('public.apagar_conta(uuid, text)')::text as f`))?.f as string) ?? null,
        antiga: ((await um(`select to_regprocedure('public.apagar_conta(uuid)')::text as f`))?.f as string) ?? null,
        apagaPelaAntiga: await tentar(`select public.apagar_conta('${L}')`),
        tabelaComLinhas: await contar(`select count(*)::int as n from information_schema.tables where table_name = 'motivos_apagar_conta'`),
      };
      return {
        erro0385,
        erro0386,
        colunas,
        chave,
        portas,
        semMotivo,
        comMotivo,
        mesmoMotivo,
        repeticao,
        invalido,
        recusas,
        falhaNoMeio,
        auditoriaSemMotivo,
        reaplicar,
        aplicar: { erro1, erro2, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null },
        rollback: rb,
      };
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}
