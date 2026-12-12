import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  ORDEM-2403, adendo / 0390 (regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a
  prova executada da 0390. Cria um BANCO descartável com os papéis e os privilégios por omissão do Supabase (tudo para
  anon, authenticated e service_role nas tabelas novas: é isso que o revoke tem de desfazer) e a tabela leads, corre a
  0390, o aplicar e o rollback de produção TAL COMO ESTÃO, e mede:
   - a tabela é fechada: anon e authenticated sem nada; o service_role só lê e insere (sem UPDATE nem DELETE); RLS ligado;
   - como service_role: a cópia grava-se; repetir o aceite (on conflict do nothing) não a troca; mudar um valor é recusado;
   - as recusas do banco: aluguel 0, condomínio negativo, limpeza que não é objeto;
   - a cópia sai com a candidatura (cascade);
   - reaplicar não muda nada e regista-se uma vez; o rollback tira a tabela e o registo.
  No fim, o banco é apagado.
*/
export type ProvaDa0390 = {
  erroMigracao: string | null;
  rls: boolean;
  papeis: { papel: string; select: boolean; insert: boolean; update: boolean; delete: boolean }[];
  grava: { erro: string | null; linha: Record<string, unknown> | null };
  repetir: { erro: string | null; aluguel: number };
  mudar: { update: string | null; delete: string | null; aluguel: number };
  recusas: { aluguelZero: string | null; condominioNegativo: string | null; limpezaNaoObjeto: string | null };
  cascata: number;
  reaplicar: { erroMigracao: string | null; erroAplicar1: string | null; erroAplicar2: string | null; registos: number; linhas: number; servicoAltera: boolean; autenticadoLe: boolean };
  rollback: { erro: string | null; tabela: string | null; registos: number };
};

const VERSAO = "20261211000390";
const LEAD = "00000000-0000-4000-8000-000000000390";
const OUTRA = "00000000-0000-4000-8000-000000000391";
const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

const BASE = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  end $$;
  grant usage on schema public to anon, authenticated, service_role;
  -- Os privilégios por omissão do Supabase: toda tabela nova nasce aberta aos três papéis.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  create table public.leads (id uuid primary key, status text not null default 'accepted');
`;

export async function provarA0390(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0390> {
  const banco = `prova_0390_${randomBytes(4).toString("hex")}`;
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
          await db.unsafe("reset role").catch(() => undefined);
          return e instanceof Error ? e.message : String(e);
        }
      };
      const um = async (sql: string) => (await db.unsafe(sql))[0];
      const comoServico = (sql: string) => tentar(`set role service_role; ${sql}; reset role;`);
      const aluguel = async () => Number((await um(`select aluguel_mensal from public.valores_do_aceite where lead_id = '${LEAD}'`))?.aluguel_mensal ?? -1);

      await db.unsafe(BASE);
      await db.unsafe(`insert into public.leads (id) values ('${LEAD}'), ('${OUTRA}')`);
      const erroMigracao = await tentar(migracao);

      const rls = (await um(`select relrowsecurity as r from pg_class where oid = 'public.valores_do_aceite'::regclass`))?.r === true;
      const papeis = [];
      for (const papel of ["anon", "authenticated", "service_role"]) {
        const r = await um(`select
          has_table_privilege('${papel}', 'public.valores_do_aceite', 'select') as s,
          has_table_privilege('${papel}', 'public.valores_do_aceite', 'insert') as i,
          has_table_privilege('${papel}', 'public.valores_do_aceite', 'update') as u,
          has_table_privilege('${papel}', 'public.valores_do_aceite', 'delete') as d`);
        papeis.push({ papel, select: r.s as boolean, insert: r.i as boolean, update: r.u as boolean, delete: r.d as boolean });
      }

      // O aceite da candidatura: a cópia do anúncio (2.400 + 350 + 200 + 2 limpezas de 90).
      const erroGrava = await comoServico(`insert into public.valores_do_aceite (lead_id, aluguel_mensal, condominio, contas_fixas, limpeza_estadia)
        values ('${LEAD}', 2400, 350, 200, '{"porMes": 2, "inclui": "", "valorMes": 180}')`);
      const linha = (await um(`select aluguel_mensal::float8 as aluguel, condominio::float8 as condominio, contas_fixas::float8 as contas,
        limpeza_estadia, aceito_em is not null as com_hora from public.valores_do_aceite where lead_id = '${LEAD}'`)) ?? null;
      // O mesmo aceite outra vez, com o anúncio já editado (o que o servidor faz: upsert com ignoreDuplicates).
      const erroRepetir = await comoServico(`insert into public.valores_do_aceite (lead_id, aluguel_mensal) values ('${LEAD}', 3100)
        on conflict (lead_id) do nothing`);
      const repetir = { erro: erroRepetir, aluguel: await aluguel() };
      const mudar = {
        update: await comoServico(`update public.valores_do_aceite set aluguel_mensal = 3100 where lead_id = '${LEAD}'`),
        delete: await comoServico(`delete from public.valores_do_aceite where lead_id = '${LEAD}'`),
        aluguel: await aluguel(),
      };
      const recusas = {
        aluguelZero: await comoServico(`insert into public.valores_do_aceite (lead_id, aluguel_mensal) values ('${OUTRA}', 0)`),
        condominioNegativo: await comoServico(`insert into public.valores_do_aceite (lead_id, aluguel_mensal, condominio) values ('${OUTRA}', 2000, -1)`),
        limpezaNaoObjeto: await comoServico(`insert into public.valores_do_aceite (lead_id, aluguel_mensal, limpeza_estadia) values ('${OUTRA}', 2000, '[1]')`),
      };
      await db.unsafe(`insert into public.valores_do_aceite (lead_id, aluguel_mensal) values ('${OUTRA}', 2000)`);
      await db.unsafe(`delete from public.leads where id = '${OUTRA}'`);
      const cascata = Number((await um(`select count(*)::int as n from public.valores_do_aceite where lead_id = '${OUTRA}'`)).n);

      const reaplicar = {
        erroMigracao: await tentar(migracao),
        erroAplicar1: await tentar(aplicar),
        erroAplicar2: await tentar(aplicar),
        registos: Number((await um(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${VERSAO}' and name = '0390_valores_do_aceite'`)).n),
        linhas: Number((await um(`select count(*)::int as n from public.valores_do_aceite`)).n),
        // O aplicar de produção (o que corre de verdade) deixa a tabela tão fechada como a migração.
        servicoAltera: (await um(`select has_table_privilege('service_role', 'public.valores_do_aceite', 'update') or has_table_privilege('service_role', 'public.valores_do_aceite', 'delete') as x`)).x as boolean,
        autenticadoLe: (await um(`select has_table_privilege('authenticated', 'public.valores_do_aceite', 'select') or has_table_privilege('anon', 'public.valores_do_aceite', 'select') as x`)).x as boolean,
      };
      const rb = {
        erro: await tentar(rollback),
        tabela: ((await um(`select to_regclass('public.valores_do_aceite')::text as t`))?.t as string | null) ?? null,
        registos: Number((await um(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${VERSAO}'`)).n),
      };

      return {
        erroMigracao,
        rls,
        papeis,
        grava: { erro: erroGrava, linha: linha ? { ...linha } : null },
        repetir,
        mudar,
        recusas,
        cascata,
        reaplicar,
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

/** O que falha na prova (vazio = passa). */
export function falhasDa0390(p: ProvaDa0390): string[] {
  const f: string[] = [];
  const se = (cond: boolean, msg: string) => cond || f.push(msg);
  se(p.erroMigracao === null, `a 0390 aplica-se (${p.erroMigracao})`);
  se(p.rls, "RLS ligado na valores_do_aceite");
  for (const papel of ["anon", "authenticated"]) {
    const r = p.papeis.find((x) => x.papel === papel);
    se(!!r && !r.select && !r.insert && !r.update && !r.delete, `${papel} sem nada na tabela (${JSON.stringify(r)})`);
  }
  const s = p.papeis.find((x) => x.papel === "service_role");
  se(!!s && s.select && s.insert && !s.update && !s.delete, `o service_role só lê e insere (${JSON.stringify(s)})`);
  se(p.grava.erro === null, `o service_role grava a cópia (${p.grava.erro})`);
  const l = p.grava.linha as { aluguel?: number; condominio?: number; contas?: number; limpeza_estadia?: { valorMes?: number }; com_hora?: boolean } | null;
  se(l?.aluguel === 2400 && l?.condominio === 350 && l?.contas === 200 && l?.limpeza_estadia?.valorMes === 180 && l?.com_hora === true, `a cópia guarda os quatro valores e a hora (${JSON.stringify(l)})`);
  se(p.repetir.erro === null && p.repetir.aluguel === 2400, `repetir o aceite não troca a cópia (${JSON.stringify(p.repetir)})`);
  se(/permission denied/i.test(p.mudar.update ?? ""), `mudar um valor é recusado (${p.mudar.update})`);
  se(/permission denied/i.test(p.mudar.delete ?? ""), `apagar a cópia é recusado (${p.mudar.delete})`);
  se(p.mudar.aluguel === 2400, `a cópia fica igual (${p.mudar.aluguel})`);
  se(/check/i.test(p.recusas.aluguelZero ?? ""), `aluguel 0 recusado (${p.recusas.aluguelZero})`);
  se(/check/i.test(p.recusas.condominioNegativo ?? ""), `condomínio negativo recusado (${p.recusas.condominioNegativo})`);
  se(/check/i.test(p.recusas.limpezaNaoObjeto ?? ""), `limpeza que não é objeto recusada (${p.recusas.limpezaNaoObjeto})`);
  se(p.cascata === 0, `a cópia sai com a candidatura (ficaram ${p.cascata})`);
  se(p.reaplicar.erroMigracao === null && p.reaplicar.erroAplicar1 === null && p.reaplicar.erroAplicar2 === null, `reaplicar corre (${JSON.stringify(p.reaplicar)})`);
  se(p.reaplicar.registos === 1, `o aplicar regista-se uma vez (${p.reaplicar.registos})`);
  se(p.reaplicar.linhas === 1, `reaplicar não mexe nas cópias (${p.reaplicar.linhas})`);
  se(!p.reaplicar.servicoAltera && !p.reaplicar.autenticadoLe, `depois do aplicar a tabela continua fechada (${JSON.stringify(p.reaplicar)})`);
  se(p.rollback.erro === null && p.rollback.tabela === null && p.rollback.registos === 0, `o rollback tira a tabela e o registo (${JSON.stringify(p.rollback)})`);
  return f;
}
