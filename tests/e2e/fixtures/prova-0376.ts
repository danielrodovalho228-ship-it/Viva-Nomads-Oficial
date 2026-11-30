/*
  A prova EXECUTADA da 0376 (E1265; ORDEM-DUET 1462), no molde da t1820. Num banco descartável com a forma das tabelas que
  a anulação toca (o pagamento, o documento, a trilha), a guarda de imutabilidade do documento TAL COMO o aplicar-0374
  de produção a deixou e a anular_pagamento do aplicar-0368 de produção:
   - antes (o estado de produção desde a 0374): a anulação pela Central falha com 42501 e não muda nada (uma operação só);
     gravar o envio de um documento também falha;
   - com a 0376 (o aplicar de produção, TAL COMO ESTÁ): a anulação anula o registro, o documento e grava o evento; o envio
     grava; e as guardas da imutabilidade continuam todas (o número, o valor, a anulação desfeita ou regravada, o
     encerramento trocado);
   - o rollback repõe a função da 0374, letra a letra, tira o registo, e o aplicar corre de novo.
*/
import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { noBanco } from "./prova-0374.ts";

export type ProvaDa0376 = {
  antes: { anular: string | null; pagamentoAnulado: boolean; documentoAnulado: boolean; eventos: number; envio: string | null };
  aplica: { erroMigracao: string | null; erro: string | null; reaplica: string | null; registos: number; nome: string | null };
  depois: {
    erro?: string;
    anular: { ok?: boolean; documento?: string | null };
    pagamento: { anulado: boolean; motivo: string | null };
    documento: { anulado: boolean; motivo: string | null };
    eventos: { caminho: unknown; chamado: unknown; documento: unknown }[];
    envio: string | null;
    guardas: Record<string, string | null>;
    outraVez: { ok?: boolean };
  };
  rollback: { erro: string | null; funcaoDa0374: boolean; registos: number; aplicaDeNovo: string | null };
};

const ids = {
  contrato: "51111111-1111-4111-8111-111111111111",
  outro: "51111111-1111-4111-8111-111111111112",
  pagamento: "52222222-2222-4222-8222-222222222222",
  semDoc: "52222222-2222-4222-8222-222222222223",
  documento: "53333333-3333-4333-8333-333333333333",
  outroDoc: "53333333-3333-4333-8333-333333333334",
  admin: "54444444-4444-4444-8444-444444444444",
};

/** A função de imutabilidade de um aplicar de produção, TAL COMO ESTÁ (o bloco create or replace … $$;). */
export function funcaoDaImutabilidade(aplicar: string): string {
  const m = /create or replace function public\.documentos_fiscais_imutavel\(\)[\s\S]*?\n\$\$;/.exec(aplicar);
  if (!m) throw new Error("o aplicar não tem a documentos_fiscais_imutavel");
  return m[0];
}

export async function provarA0376(urlDoServidor: string, aplicar0374: string, aplicar0368: string, mig0376: string, aplicar0376: string, rollback0376: string): Promise<ProvaDa0376> {
  const banco = `prova_0376_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, aplicar0374, aplicar0368, mig0376, aplicar0376, rollback0376);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, apl0374: string, apl0368: string, mig: string, apl: string, rb: string): Promise<ProvaDa0376> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const codigo = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      return String((e as { code?: string }).code ?? e);
    }
  };
  const definicao = async () => (await db`select regexp_replace(pg_get_functiondef('public.documentos_fiscais_imutavel()'::regprocedure), '\\s+', ' ', 'g') as d`)[0]?.d as string;
  const registos = async () => db`select name from supabase_migrations.schema_migrations where version = '20261129000376'`;

  // A forma das tabelas que a anulação toca (as colunas das migrações 0029, 0074, 0083, 0180, 0182, 0198 e 0374).
  await db.unsafe(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
    create schema if not exists supabase_migrations;
    create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);
    create table public.contratos (id uuid primary key);
    create table public.pagamentos_bloco (id uuid primary key, contrato_id uuid not null references public.contratos (id), tipo text not null,
      valor numeric(12, 2) not null, confirmado_pelo_inquilino boolean not null default false, anulado_em timestamptz, anulado_motivo text);
    create table public.documentos_fiscais (id uuid primary key, tipo text not null, numero text not null unique, contrato_id uuid, pagamento_id uuid,
      acerto_id uuid, owner_id uuid, tenant_id uuid, valor numeric(12, 2) not null default 0, enviado_em timestamptz,
      envio jsonb not null default '[]'::jsonb, anulado_em timestamptz, anulado_motivo text, encerramento_contrato_id uuid);
    create table public.contrato_eventos (id uuid primary key default gen_random_uuid(), contrato_id uuid not null, tipo text not null,
      autor_id uuid, dados jsonb not null default '{}'::jsonb, criado_em timestamptz not null default now());
  `);
  // A guarda de produção desde a 0374, e a anulação do aplicar-0368, TAL COMO ESTÃO.
  await db.unsafe(funcaoDaImutabilidade(apl0374));
  await db.unsafe("create trigger documentos_fiscais_imutavel before update on public.documentos_fiscais for each row execute function public.documentos_fiscais_imutavel()");
  const e0368 = await tentar(apl0368);
  if (e0368) throw new Error(`o aplicar-0368 não correu: ${e0368}`);
  const da0374 = await definicao();

  const semear = () =>
    db.unsafe(`
      alter table public.documentos_fiscais disable trigger documentos_fiscais_imutavel;
      delete from public.contrato_eventos; delete from public.documentos_fiscais; delete from public.pagamentos_bloco; delete from public.contratos;
      alter table public.documentos_fiscais enable trigger documentos_fiscais_imutavel;
      insert into public.contratos (id) values ('${ids.contrato}'), ('${ids.outro}');
      insert into public.pagamentos_bloco (id, contrato_id, tipo, valor, confirmado_pelo_inquilino) values
        ('${ids.pagamento}', '${ids.contrato}', 'aluguel', 3360, true), ('${ids.semDoc}', '${ids.contrato}', 'aluguel', 100, true);
      insert into public.documentos_fiscais (id, tipo, numero, contrato_id, pagamento_id, valor) values
        ('${ids.documento}', 'recibo_aluguel', 'REC-2026-000110', '${ids.contrato}', '${ids.pagamento}', 3360),
        ('${ids.outroDoc}', 'recibo_aluguel', 'REC-2026-000111', '${ids.contrato}', null, 10);
    `);
  const anularPelaCentral = () => db`select public.anular_pagamento(${ids.pagamento}::uuid, 'motivo da Central', ${ids.admin}::uuid, 'central', 'VN-000110') as r`.then((x) => x[0].r as { ok?: boolean; documento?: string | null });
  const gravarEnvio = `update public.documentos_fiscais set envio = '[{"papel":"locador","status":"enviado"}]'::jsonb, enviado_em = now() where id = '${ids.outroDoc}'`;
  const pagamento = async () => {
    const [p] = await db`select anulado_em, anulado_motivo from public.pagamentos_bloco where id = ${ids.pagamento}`;
    return { anulado: !!p?.anulado_em, motivo: (p?.anulado_motivo as string | null) ?? null };
  };
  const documento = async () => {
    const [d] = await db`select anulado_em, anulado_motivo from public.documentos_fiscais where id = ${ids.documento}`;
    return { anulado: !!d?.anulado_em, motivo: (d?.anulado_motivo as string | null) ?? null };
  };
  const eventos = async () => ((await db`select dados from public.contrato_eventos where contrato_id = ${ids.contrato} and tipo = 'pagamento_anulado'`) as unknown as { dados: Record<string, unknown> }[]).map((e) => ({ caminho: e.dados.caminho, chamado: e.dados.chamado, documento: e.dados.documento }));

  // Antes: o estado de produção desde a 0374.
  await semear();
  const anularAntes = await codigo(`select public.anular_pagamento('${ids.pagamento}'::uuid, 'motivo da Central', '${ids.admin}'::uuid, 'central', 'VN-000110')`);
  const antes = { anular: anularAntes, pagamentoAnulado: (await pagamento()).anulado, documentoAnulado: (await documento()).anulado, eventos: (await eventos()).length, envio: await codigo(gravarEnvio) };

  // A 0376: a migração, e o aplicar de produção (que é o que corre), de volta à 0374 entre os dois.
  const erroMigracao = await tentar(mig);
  await db.unsafe(funcaoDaImutabilidade(apl0374));
  const erro = await tentar(apl);
  const reaplica = await tentar(apl);
  const reg = await registos();
  const aplica = { erroMigracao, erro, reaplica, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null };

  const depois = await (async (): Promise<ProvaDa0376["depois"]> => {
    await semear();
    const anular = await anularPelaCentral();
    const r = { anular, pagamento: await pagamento(), documento: await documento(), eventos: await eventos(), envio: await codigo(gravarEnvio) };
    // As guardas da imutabilidade continuam todas.
    const guardas: Record<string, string | null> = {
      "o número": await codigo(`update public.documentos_fiscais set numero = 'REC-2026-999999' where id = '${ids.outroDoc}'`),
      "o valor": await codigo(`update public.documentos_fiscais set valor = 1 where id = '${ids.outroDoc}'`),
      "a anulação desfeita": await codigo(`update public.documentos_fiscais set anulado_em = null where id = '${ids.documento}'`),
      "a anulação regravada": await codigo(`update public.documentos_fiscais set anulado_motivo = 'outro motivo' where id = '${ids.documento}'`),
      "o encerramento posto": await codigo(`update public.documentos_fiscais set encerramento_contrato_id = '${ids.contrato}' where id = '${ids.outroDoc}'`),
      "o encerramento trocado": await codigo(`update public.documentos_fiscais set encerramento_contrato_id = '${ids.outro}' where id = '${ids.outroDoc}'`),
      "o contrato trocado": await codigo(`update public.documentos_fiscais set contrato_id = '${ids.outro}' where id = '${ids.outroDoc}'`),
      // A mordida do #4284 (M7, ORDEM-DUET 1468): as guardas antigas (0074/0180) das outras quatro ligações.
      "o pagamento trocado": await codigo(`update public.documentos_fiscais set pagamento_id = '${ids.semDoc}' where id = '${ids.documento}'`),
      "o acerto trocado": await codigo(`update public.documentos_fiscais set acerto_id = '${ids.admin}' where id = '${ids.outroDoc}'`),
      "o dono trocado": await codigo(`update public.documentos_fiscais set owner_id = '${ids.admin}' where id = '${ids.outroDoc}'`),
      "o inquilino trocado": await codigo(`update public.documentos_fiscais set tenant_id = '${ids.admin}' where id = '${ids.outroDoc}'`),
    };
    const outraVez = await anularPelaCentral();
    return { ...r, guardas, outraVez };
  })().catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0376["depois"]);

  const erroRb = await tentar(rb);
  const rollback = { erro: erroRb, funcaoDa0374: (await definicao()) === da0374, registos: (await registos()).length, aplicaDeNovo: await tentar(apl) };
  return { antes, aplica, depois, rollback };
}
