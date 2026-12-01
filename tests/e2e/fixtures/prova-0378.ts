import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1283 / 0378 (lotes 58 e 62; regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a
  prova executada da 0378. Cria um BANCO descartável, monta a mask_contact NA FORMA DE ANTES (o corpo da 0287, lido do
  próprio ficheiro da 0287) e corre lá a 0378, o aplicar e o rollback de produção TAL COMO ESTÃO. Para cada texto
  devolve a saída da máscara ANTES e DEPOIS da 0378 — o teste compara com a guarda do servidor (a paridade) e confere
  que, fora do número de documento, nada muda (o mesmo texto de saída antes e depois). No fim, o banco é apagado.
*/
export type ProvaDa0378 = {
  erroMigracao: string | null;
  antes: Record<string, string>;
  depois: Record<string, string>;
  reaplicar: string | null;
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null; depois: Record<string, string> };
  rollback: { erro: string | null; registo: number; saida: Record<string, string> };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** O corpo da mask_contact da 0287 (a forma de antes), tirado do ficheiro da própria 0287. */
export function maskDa0287(migracao0287: string): string {
  const i = migracao0287.indexOf("create or replace function public.mask_contact");
  const j = migracao0287.indexOf("$$;", i) + 3;
  return migracao0287.slice(i, j);
}

export async function provarA0378(urlDoServidor: string, m0287: string, migracao: string, aplicar: string, rollback: string, textos: string[]): Promise<ProvaDa0378> {
  const banco = `prova_0378_${randomBytes(4).toString("hex")}`;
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
      const saidas = async (): Promise<Record<string, string>> => {
        const out: Record<string, string> = {};
        for (const t of textos) out[t] = (await db.unsafe(`select public.mask_contact($1) as s`, [t] as never[]))[0].s as string;
        return out;
      };
      await db.unsafe(`create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);`);
      await db.unsafe(maskDa0287(m0287));
      const antes = await saidas();
      const erroMigracao = await tentar(migracao);
      const depois = await saidas();
      const reaplicar = await tentar(migracao);
      const erro1 = await tentar(aplicar);
      const erro2 = await tentar(aplicar);
      const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261201000378'`);
      const aplicarR = { erro1, erro2, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null, depois: await saidas() };
      const erroRb = await tentar(rollback);
      const rollbackR = {
        erro: erroRb,
        registo: (await db.unsafe(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '20261201000378'`))[0].n as number,
        saida: await saidas(),
      };
      return { erroMigracao, antes, depois, reaplicar, aplicar: aplicarR, rollback: rollbackR };
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}
