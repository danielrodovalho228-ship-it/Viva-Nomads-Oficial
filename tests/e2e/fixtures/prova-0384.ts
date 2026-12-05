import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1316 / 0384 (ORDEM-DUET-1828, decisão 1; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável) — a prova executada da 0384. Cria um BANCO descartável com alertas_busca_envios na forma de antes (a da
  0137), corre a 0384, o aplicar e o rollback de produção TAL COMO ESTÃO e mede o que cada passo deixou. O banco é apagado.
*/
export type ProvaDa0384 = {
  erroMigracao: string | null;
  colunaNula: boolean;
  linhasAntigasSemCorte: number;
  corte: string | null;
  reaplicar: string | null;
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollback: { erro: string | null; registo: number; coluna: number; linhas: number };
};

const VERSAO = "20261205000384";
const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  create table public.alertas_busca_envios (
    busca_id uuid not null,
    imovel_id uuid not null,
    criado_em timestamptz not null default now(),
    enviado_em timestamptz,
    primary key (busca_id, imovel_id)
  );
  insert into public.alertas_busca_envios (busca_id, imovel_id, enviado_em) values
    (gen_random_uuid(), gen_random_uuid(), now()),
    (gen_random_uuid(), gen_random_uuid(), null);
`;

export async function provarA0384(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0384> {
  const banco = `prova_0384_${randomBytes(4).toString("hex")}`;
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
      const contar = async (sql: string) => (await db.unsafe(sql))[0].n as number;
      await db.unsafe(FORMA_DE_ANTES);
      const erroMigracao = await tentar(migracao);
      const nula = await db.unsafe(`select is_nullable from information_schema.columns where table_name = 'alertas_busca_envios' and column_name = 'cortado_em'`);
      const linhasAntigasSemCorte = await contar(`select count(*)::int as n from public.alertas_busca_envios where cortado_em is null`);
      // O corte como o servidor o grava: enviado_em e cortado_em no mesmo instante, na linha pendente.
      const corte = await tentar(`update public.alertas_busca_envios set enviado_em = now(), cortado_em = now() where enviado_em is null`);
      const reaplicar = await tentar(migracao);
      const erro1 = await tentar(aplicar);
      const erro2 = await tentar(aplicar);
      const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '${VERSAO}'`);
      const erroRb = await tentar(rollback);
      return {
        erroMigracao,
        colunaNula: nula[0]?.is_nullable === "YES",
        linhasAntigasSemCorte,
        corte,
        reaplicar,
        aplicar: { erro1, erro2, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null },
        rollback: {
          erro: erroRb,
          registo: await contar(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${VERSAO}'`),
          coluna: await contar(`select count(*)::int as n from information_schema.columns where table_name = 'alertas_busca_envios' and column_name = 'cortado_em'`),
          linhas: await contar(`select count(*)::int as n from public.alertas_busca_envios`),
        },
      };
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}
