import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1308 / 0383 (ORDEM-DUET-1762, dúvida 4; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável) — a prova executada da 0383. Cria um BANCO descartável com a tabela eventos na forma de antes (a da 0067),
  corre a 0383, o aplicar e o rollback de produção TAL COMO ESTÃO e devolve, para cada linha de ensaio, se o banco a
  aceitou. No fim, o banco é apagado.
*/
export type Linha = { tipo: string; caminho: string | null };
export const LINHAS_0383: { nome: string; linha: Linha; aceita: boolean }[] = [
  { nome: "concluir_cadastro pelo código", linha: { tipo: "concluir_cadastro", caminho: "codigo" }, aceita: true },
  { nome: "concluir_cadastro pelo Google", linha: { tipo: "concluir_cadastro", caminho: "google" }, aceita: true },
  { nome: "concluir_cadastro pela Apple", linha: { tipo: "concluir_cadastro", caminho: "apple" }, aceita: true },
  { nome: "concluir_cadastro sem caminho (o de antes)", linha: { tipo: "concluir_cadastro", caminho: null }, aceita: true },
  { nome: "outro evento sem caminho", linha: { tipo: "busca", caminho: null }, aceita: true },
  { nome: "outro evento com caminho", linha: { tipo: "busca", caminho: "codigo" }, aceita: false },
  { nome: "caminho fora da lista", linha: { tipo: "concluir_cadastro", caminho: "facebook" }, aceita: false },
];

export type ProvaDa0383 = {
  erroMigracao: string | null;
  linhas: Record<string, boolean>;
  reaplicar: string | null;
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollback: { erro: string | null; registo: number; coluna: number; linhasAntigas: number };
};

const VERSAO = "20261204000383";
const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  create table public.eventos (
    id bigint generated always as identity primary key,
    tipo text not null,
    criado_em timestamptz not null default now(),
    usuario_id uuid,
    sessao text,
    imovel_id uuid,
    cidade_chave text,
    origem_source text,
    origem_medium text,
    origem_campaign text,
    plataforma text not null default 'web',
    trafego text not null default 'real'
  );
  insert into public.eventos (tipo) values ('concluir_cadastro'), ('busca');
`;

export async function provarA0383(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0383> {
  const banco = `prova_0383_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      const tentar = async (sql: string, args: unknown[] = []): Promise<string | null> => {
        try {
          await db.unsafe(sql, args as never[]);
          return null;
        } catch (e) {
          await db.unsafe("rollback").catch(() => undefined);
          return e instanceof Error ? e.message : String(e);
        }
      };
      await db.unsafe(FORMA_DE_ANTES);
      const erroMigracao = await tentar(migracao);
      const linhas: Record<string, boolean> = {};
      for (const { nome, linha } of LINHAS_0383) {
        linhas[nome] = (await tentar(`insert into public.eventos (tipo, caminho) values ($1, $2)`, [linha.tipo, linha.caminho])) === null;
      }
      const reaplicar = await tentar(migracao);
      const erro1 = await tentar(aplicar);
      const erro2 = await tentar(aplicar);
      const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '${VERSAO}'`);
      const erroRb = await tentar(rollback);
      const contar = async (sql: string) => (await db.unsafe(sql))[0].n as number;
      return {
        erroMigracao,
        linhas,
        reaplicar,
        aplicar: { erro1, erro2, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null },
        rollback: {
          erro: erroRb,
          registo: await contar(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${VERSAO}'`),
          coluna: await contar(`select count(*)::int as n from information_schema.columns where table_name = 'eventos' and column_name = 'caminho'`),
          linhasAntigas: await contar(`select count(*)::int as n from public.eventos`),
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
