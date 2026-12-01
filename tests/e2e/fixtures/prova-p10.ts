import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/*
  P10 (E1284; ORDENS-DUET 1608, 1609 e 1625) — a trava EXECUTADA da garantia por construção que mantém viva a decisão do
  coordenador de não mudar a política de confirmação pelo morador: NÃO PODE EXISTIR um pagamento por confirmar num
  contrato sem as duas assinaturas. A garantia vem de três peças, provadas juntas num banco descartável:
    1. o pagamento só nasce depois das duas assinaturas (a política de inserção do dono, 0379);
    2. uma assinatura não se desfaz: nenhuma parte (authenticated) consegue apagar ou mudar as assinaturas do contrato
       (contratos só tem a política de leitura; a 0057 tirou "partes atualizam contrato");
    3. por isso, a confirmação pelo morador ("inquilino confirma pagamento", 0057, sem olhar as assinaturas) só encontra
       pagamentos de contratos assinados pelas duas partes.
  As políticas são lidas da sua ÚLTIMA definição nas migrações do repositório (não copiadas): uma migração nova que as
  mude entra na prova sozinha. O resto do esquema é mínimo (as colunas que as políticas leem). auth.uid() lê a sessão de
  um parâmetro (vn.uid), para as políticas correrem como correm com a pessoa logada. No fim, o banco é apagado.
*/

const DONO = "00000000-0000-4000-8000-0000000a0010";
const MORADOR = "00000000-0000-4000-8000-0000000a0011";
const ASSINOU = "2026-12-01T10:00:00Z";

/** A última instrução `create|alter policy "nome"` nas migrações do repositório, com o nome do ficheiro. */
export function ultimaDefinicao(nome: string, pasta = "supabase/migrations"): { arquivo: string; sql: string } {
  const re = new RegExp(`(?:create|alter) policy "${nome}"[\\s\\S]*?;`, "g");
  let achado: { arquivo: string; sql: string } | null = null;
  for (const f of readdirSync(pasta).filter((x) => /^\d{4}_.*\.sql$/.test(x)).sort()) {
    const todos = readFileSync(join(pasta, f), "utf8").match(re);
    if (todos?.length) achado = { arquivo: f, sql: todos[todos.length - 1] };
  }
  if (!achado) throw new Error(`a política "${nome}" não está em nenhuma migração`);
  return achado;
}

export type Assinaturas = "nenhuma" | "so_dono" | "so_morador" | "as_duas";
export type ProvaP10 = {
  erroEsquema: string | null;
  /** 1. a inserção do dono e do morador, por estado das assinaturas (null = entrou). */
  inserirDono: Record<Assinaturas, string | null>;
  inserirMorador: string | null;
  /** 2. apagar ou mudar uma assinatura de um contrato assinado: linhas mudadas (0 = recusado) e o estado depois. */
  desfazer: { donoLinhas: number | string; moradorLinhas: number | string; assinaturasDepois: { p: string | null; i: string | null } };
  /** 3. a confirmação pelo morador: quantos pagamentos ele consegue confirmar em contratos sem as duas assinaturas. */
  confirmaveisSemAssinaturas: number;
  /** O caminho feliz: com as duas assinaturas, o dono regista e o morador confirma (linhas confirmadas). */
  felizInserir: string | null;
  felizConfirmadas: number | string;
  /** O dono não confirma pelo morador (linhas). */
  donoConfirma: number | string;
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

export async function provarP10(urlDoServidor: string, politicas: { dono: string; morador: string; contrato: string }, extra = ""): Promise<ProvaP10> {
  const banco = `prova_p10_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, politicas, extra);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, pol: { dono: string; morador: string; contrato: string }, extra: string): Promise<ProvaP10> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;
  const linhas = async (quem: string, texto: string): Promise<number | string> => {
    try {
      const r = await db.begin(async (tx) => {
        await tx.unsafe(`set local role authenticated; set local vn.uid = ${lit(quem)}`);
        return tx.unsafe(texto);
      });
      return r.count;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };
  const comoQuem = (quem: string, texto: string) => tentar(`begin; set local role authenticated; set local vn.uid = ${lit(quem)}; ${texto}; commit;`);

  const erroEsquema = await tentar(`
    do $r$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    end $r$;
    create schema if not exists auth;
    create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('vn.uid', true), '')::uuid $f$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    create table public.properties (id uuid primary key, owner_id uuid not null);
    create table public.contratos (
      id uuid primary key,
      property_id uuid not null references public.properties (id),
      tenant_id uuid not null,
      assinado_proprietario_em timestamptz,
      assinado_inquilino_em timestamptz
    );
    alter table public.contratos enable row level security;
    create table public.contrato_blocos (id uuid primary key default gen_random_uuid(), contrato_id uuid not null references public.contratos (id));
    create table public.pagamentos_bloco (
      id uuid primary key default gen_random_uuid(),
      bloco_id uuid references public.contrato_blocos (id),
      contrato_id uuid not null references public.contratos (id),
      tipo text not null default 'aluguel',
      valor numeric(12,2) not null,
      data_pagamento date not null,
      marcado_por uuid not null,
      confirmado_pelo_inquilino boolean not null default false,
      confirmado_em timestamptz,
      anulado_em timestamptz
    );
    alter table public.pagamentos_bloco enable row level security;
    create policy "pagamento visível às partes" on public.pagamentos_bloco for select using (true);
    create policy "proprietário registra recebimento" on public.pagamentos_bloco for insert with check (true);
    set search_path = public;
    ${pol.contrato}
    ${pol.dono}
    ${pol.morador}
    ${extra}
    grant usage on schema public to authenticated;
    grant select on public.properties, public.contrato_blocos to authenticated;
    -- Como no Supabase: o papel tem os privilégios da tabela; quem decide é a RLS.
    grant select, update on public.contratos to authenticated;
    grant select, insert on public.pagamentos_bloco to authenticated;
    grant update (confirmado_pelo_inquilino) on public.pagamentos_bloco to authenticated;
  `);

  const contrato = async (a: Assinaturas): Promise<{ c: string; b: string }> => {
    const prop = (await db.unsafe(`insert into public.properties (id, owner_id) values (gen_random_uuid(), $1) returning id`, [DONO]))[0].id as string;
    const p = a === "so_dono" || a === "as_duas" ? ASSINOU : null;
    const i = a === "so_morador" || a === "as_duas" ? ASSINOU : null;
    const c = (await db.unsafe(`insert into public.contratos (id, property_id, tenant_id, assinado_proprietario_em, assinado_inquilino_em) values (gen_random_uuid(), $1, $2, $3, $4) returning id`, [prop, MORADOR, p, i]))[0].id as string;
    const b = (await db.unsafe(`insert into public.contrato_blocos (contrato_id) values ($1) returning id`, [c]))[0].id as string;
    return { c, b };
  };
  const registar = (quem: string, x: { c: string; b: string }) =>
    comoQuem(quem, `insert into public.pagamentos_bloco (bloco_id, contrato_id, tipo, valor, data_pagamento, marcado_por) values (${lit(x.b)}, ${lit(x.c)}, 'aluguel', 1000, '2026-12-20', ${lit(quem)})`);

  // 1. O pagamento só nasce depois das duas assinaturas.
  const inserirDono = {} as Record<Assinaturas, string | null>;
  for (const a of ["nenhuma", "so_dono", "so_morador", "as_duas"] as const) inserirDono[a] = await registar(DONO, await contrato(a));
  const inserirMorador = await registar(MORADOR, await contrato("as_duas"));

  // 2. Uma assinatura não se desfaz: as partes não mudam as assinaturas de um contrato assinado.
  const assinado = await contrato("as_duas");
  const donoLinhas = await linhas(DONO, `update public.contratos set assinado_inquilino_em = null where id = ${lit(assinado.c)}`);
  const moradorLinhas = await linhas(MORADOR, `update public.contratos set assinado_proprietario_em = null, assinado_inquilino_em = null where id = ${lit(assinado.c)}`);
  const depois = (await db.unsafe(`select assinado_proprietario_em::text as p, assinado_inquilino_em::text as i from public.contratos where id = $1`, [assinado.c]))[0] as unknown as { p: string | null; i: string | null };

  // 3. O que o morador consegue confirmar em contratos sem as duas assinaturas: nada (nenhum pagamento lá nasceu).
  const confirmaveis = await linhas(
    MORADOR,
    `update public.pagamentos_bloco pb set confirmado_pelo_inquilino = true from public.contratos c
      where c.id = pb.contrato_id and (c.assinado_proprietario_em is null or c.assinado_inquilino_em is null)`,
  );

  // O caminho feliz e o dono a tentar confirmar pelo morador.
  const feliz = await contrato("as_duas");
  const felizInserir = await registar(DONO, feliz);
  const donoConfirma = await linhas(DONO, `update public.pagamentos_bloco set confirmado_pelo_inquilino = true where contrato_id = ${lit(feliz.c)}`);
  const felizConfirmadas = await linhas(MORADOR, `update public.pagamentos_bloco set confirmado_pelo_inquilino = true where contrato_id = ${lit(feliz.c)}`);

  return {
    erroEsquema,
    inserirDono,
    inserirMorador,
    desfazer: { donoLinhas, moradorLinhas, assinaturasDepois: depois },
    confirmaveisSemAssinaturas: typeof confirmaveis === "number" ? confirmaveis : -1,
    felizInserir,
    felizConfirmadas,
    donoConfirma,
  };
}
