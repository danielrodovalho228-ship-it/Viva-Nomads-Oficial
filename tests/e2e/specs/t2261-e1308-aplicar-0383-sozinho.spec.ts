import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { LINHAS_0383 } from "../fixtures/prova-0383";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T2261 — E1308 / 0383, fecho da Pista 3 (ORDEM-DUET-1765). A produção recebe SÓ o aplicar-0383 (a Action), não a
  migração. A t1839 corre a migração, testa as linhas e só depois corre o aplicar — o mutante em que o aplicar acaba
  sem a regra (p.ex. "drop constraint" no fim) passava-a. Aqui: banco descartável na forma de antes, o aplicar SOZINHO,
  e as mesmas linhas da t1839 contra o banco que fica; o aplicar duas vezes; o registo; o rollback por cima.
  ORDEM-DUET-1766 (acerto 2), executado: com outra sessão a segurar a tabela eventos, o aplicar DESISTE pelo
  lock_timeout (erro de lock timeout em poucos segundos) em vez de ficar à espera — e nada fica aplicado.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const APLICAR = readFileSync("supabase/producao/aplicar-0383.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0383_rollback.sql", "utf8");
const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  create table public.eventos (
    id bigint generated always as identity primary key, tipo text not null, criado_em timestamptz not null default now(),
    usuario_id uuid, sessao text, imovel_id uuid, cidade_chave text, origem_source text, origem_medium text,
    origem_campaign text, plataforma text not null default 'web', trafego text not null default 'real');
  insert into public.eventos (tipo) values ('concluir_cadastro'), ('busca');
`;

test.describe("T2261 — o aplicar-0383 sozinho, como na produção @E1308", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("aplicar sozinho → as linhas da lista; duas vezes; registo; rollback", async () => {
    const banco = `prova_2261_${randomBytes(4).toString("hex")}`;
    const adm = postgres(DB, { max: 1, onnotice: () => undefined });
    await adm.unsafe(`create database ${banco}`);
    const u = new URL(DB);
    u.pathname = `/${banco}`;
    const db = postgres(u.toString(), { max: 1, onnotice: () => undefined });
    const tentar = async (sql: string, args: unknown[] = []) => {
      try {
        await db.unsafe(sql, args as never[]);
        return null;
      } catch (e) {
        await db.unsafe("rollback").catch(() => undefined);
        return e instanceof Error ? e.message : String(e);
      }
    };
    try {
      await db.unsafe(FORMA_DE_ANTES);
      expect(await tentar(APLICAR), "o aplicar corre").toBeNull();
      expect(await tentar(APLICAR), "o aplicar corre de novo").toBeNull();
      for (const { nome, linha, aceita } of LINHAS_0383) {
        const erro = await tentar(`insert into public.eventos (tipo, caminho) values ($1, $2)`, [linha.tipo, linha.caminho]);
        expect.soft(erro === null, `${nome} (${erro ?? "aceite"})`).toBe(aceita);
      }
      const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261204000383'`);
      expect.soft(reg.length, "regista-se uma vez").toBe(1);
      expect.soft(reg[0]?.name as string | undefined).toBe("0383_eventos_caminho_e1308");
      const antes = (await db.unsafe(`select count(*)::int as n from public.eventos`))[0].n as number;
      expect(await tentar(ROLLBACK), "o rollback corre").toBeNull();
      expect.soft((await db.unsafe(`select count(*)::int as n from public.eventos`))[0].n).toBe(antes);
      expect.soft((await db.unsafe(`select count(*)::int as n from information_schema.columns where table_name='eventos' and column_name='caminho'`))[0].n).toBe(0);
    } finally {
      await db.end();
      await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
      await adm.end();
    }
  });
  test("o aplicar desiste pelo lock_timeout quando a tabela está presa (ORDEM-1766)", async () => {
    const banco = `prova_2261l_${randomBytes(4).toString("hex")}`;
    const adm = postgres(DB, { max: 1, onnotice: () => undefined });
    await adm.unsafe(`create database ${banco}`);
    const u = new URL(DB);
    u.pathname = `/${banco}`;
    const a = postgres(u.toString(), { max: 1, onnotice: () => undefined });
    const b = postgres(u.toString(), { max: 1, onnotice: () => undefined });
    try {
      await a.unsafe(FORMA_DE_ANTES);
      let soltar = () => {};
      const preso = new Promise<void>((r) => (soltar = r));
      const segurar = b.begin(async (tx) => {
        await tx.unsafe("lock table public.eventos in access share mode");
        await preso;
      });
      await new Promise((r) => setTimeout(r, 500));
      const t0 = Date.now();
      let erro = "";
      try {
        await a.unsafe(APLICAR);
      } catch (e) {
        erro = e instanceof Error ? e.message : String(e);
        await a.unsafe("rollback").catch(() => undefined);
      }
      const ms = Date.now() - t0;
      soltar();
      await segurar;
      expect(erro, "o aplicar desiste pelo lock_timeout").toMatch(/lock timeout/i);
      expect(ms, `desistiu em ${ms} ms`).toBeGreaterThanOrEqual(4_000);
      expect(ms).toBeLessThan(15_000);
      expect((await a.unsafe(`select count(*)::int as n from information_schema.columns where table_name='eventos' and column_name='caminho'`))[0].n, "nada aplicado").toBe(0);
      expect((await a.unsafe(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '20261204000383'`))[0].n).toBe(0);
    } finally {
      await a.end();
      await b.end();
      await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
      await adm.end();
    }
  });
});
