import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  Check-in, tela 5 / 0421 (regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — no
  desenho da prova 0369. Cria um BANCO descartável no servidor Postgres, monta lá a vistoria NA FORMA DE ANTES DA 0421
  (0110 + 0201 + 0369: conferências, itens, a trava da conferência fechada) com uma conferência que já existia, e corre
  lá a 0421, o aplicar e o rollback de produção TAL COMO ESTÃO. No fim, o banco é apagado.
  Cada caso devolve o erro do banco (ou null): a spec afirma quem passa e quem é recusado.
*/
const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  create schema if not exists auth;
  create table if not exists auth.users (id uuid primary key);
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $r$;
  create table public.contratos (id uuid primary key default gen_random_uuid());
  create table public.conferencias (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos (id) on delete cascade,
    tipo text not null check (tipo in ('entrada', 'saida')),
    criada_em timestamptz not null default now(),
    fechada_em timestamptz,
    prazo_em timestamptz,
    unique (contrato_id, tipo)
  );
  create table public.conferencia_itens (
    id uuid primary key default gen_random_uuid(),
    conferencia_id uuid not null references public.conferencias (id) on delete cascade,
    parte text not null check (parte in ('proprietario', 'inquilino')),
    comodo text not null,
    descricao text not null,
    foto_path text,
    criado_em timestamptz not null default now()
  );
  create or replace function public.conferencia_fechada_trava() returns trigger
  language plpgsql set search_path = public as $$
  declare
    cid uuid := coalesce(new.conferencia_id, old.conferencia_id);
  begin
    if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
      return old;
    end if;
    if exists (select 1 from public.conferencias c where c.id = cid and c.fechada_em is not null) then
      raise exception 'Conferência fechada: nada muda depois do fechamento.' using errcode = '42501';
    end if;
    return coalesce(new, old);
  end;
  $$;
`;

export type ProvaDa0421 = {
  migracao: { erro: string | null; regimeDeAntes: string | null };
  reaplicar: { erro: string | null };
  aplicar: { erro1: string | null; erro2: string | null; registos: number };
  regime: { mudar: string | null; invalido: string | null; nova: string | null; novaRegime: string | null };
  entrada: Record<string, string | null>;
  saida: Record<string, string | null>;
  fecho: { respostas: number; itens: number; cascata: string | null; restam: number };
  rollback: { erro: string | null; tabela: boolean; coluna: boolean; registo: number; conferencias: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** Corre a 0421, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0421(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0421> {
  const banco = `prova_0421_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, migracao, aplicar, rollback);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0421> {
  const erro = async (s: string): Promise<string | null> => {
    try {
      await db.unsafe(s);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };
  const um = async <T>(s: string): Promise<T | null> => ((await db.unsafe(s)) as unknown as T[])[0] ?? null;

  await db.unsafe(FORMA_DE_ANTES);
  const k = (await um<{ id: string }>(`insert into public.contratos default values returning id`))!.id;
  const antiga = (await um<{ id: string }>(`insert into public.conferencias (contrato_id, tipo) values ('${k}', 'entrada') returning id`))!.id;
  await db.unsafe(`insert into public.conferencia_itens (conferencia_id, parte, comodo, descricao) values ('${antiga}', 'inquilino', 'Sala', 'Sofá')`);

  const r: ProvaDa0421 = {
    migracao: { erro: await erro(migracao), regimeDeAntes: (await um<{ regime: string }>(`select regime from public.conferencias where id = '${antiga}'`))?.regime ?? null },
    reaplicar: { erro: await erro(migracao) },
    aplicar: { erro1: await erro(aplicar), erro2: await erro(aplicar), registos: 0 },
    regime: { mudar: null, invalido: null, nova: null, novaRegime: null },
    entrada: {},
    saida: {},
    fecho: { respostas: 0, itens: 0, cascata: null, restam: 0 },
    rollback: { erro: null, tabela: true, coluna: true, registo: 1, conferencias: 0 },
  };
  r.aplicar.registos = Number((await um<{ n: number }>(`select count(*)::int n from supabase_migrations.schema_migrations where name = '0421_conferencia_respostas_por_item'`))?.n ?? 0);

  // O regime: nunca muda; só os dois valores; a conferência nova sem regime nasce na Opção B.
  r.regime.mudar = await erro(`update public.conferencias set regime = 'item_a_item' where id = '${antiga}'`);
  const k2 = (await um<{ id: string }>(`insert into public.contratos default values returning id`))!.id;
  r.regime.invalido = await erro(`insert into public.conferencias (contrato_id, tipo, regime) values ('${k2}', 'entrada', 'outro')`);
  r.regime.nova = await erro(`insert into public.conferencias (contrato_id, tipo) values ('${k2}', 'saida')`);
  r.regime.novaRegime = (await um<{ regime: string }>(`select regime from public.conferencias where contrato_id = '${k2}' and tipo = 'saida'`))?.regime ?? null;

  // Entrada item a item: o morador captura, o proprietário confere.
  const k3 = (await um<{ id: string }>(`insert into public.contratos default values returning id`))!.id;
  const ent = (await um<{ id: string }>(`insert into public.conferencias (contrato_id, tipo, regime) values ('${k3}', 'entrada', 'item_a_item') returning id`))!.id;
  const sai = (await um<{ id: string }>(`insert into public.conferencias (contrato_id, tipo, regime) values ('${k3}', 'saida', 'item_a_item') returning id`))!.id;
  const item = async (conf: string, parte: string) =>
    (await um<{ id: string }>(`insert into public.conferencia_itens (conferencia_id, parte, comodo, descricao) values ('${conf}', '${parte}', 'Cozinha', 'Pia') returning id`))!.id;
  const [iM1, iM2, iM3, iM4, iP] = [await item(ent, "inquilino"), await item(ent, "inquilino"), await item(ent, "inquilino"), await item(ent, "inquilino"), await item(ent, "proprietario")];
  const iAntiga = (await um<{ id: string }>(`select id from public.conferencia_itens where conferencia_id = '${antiga}'`))!.id;
  const resp = (conf: string, it: string, parte: string, decisao = "confere", motivo = "null", foto = "null") =>
    erro(`insert into public.conferencia_item_respostas (conferencia_id, item_id, parte, decisao, motivo, foto_path) values ('${conf}', '${it}', '${parte}', '${decisao}', ${motivo}, ${foto})`);

  r.entrada.confere = await resp(ent, iM1, "proprietario");
  r.entrada.segundaVez = await resp(ent, iM1, "proprietario", "contesta", "'mudei'");
  r.entrada.contestaComFoto = await resp(ent, iM2, "proprietario", "contesta", "'risco na porta'", "'u1/f.jpg'");
  r.entrada.ladoErrado = await resp(ent, iM3, "inquilino");
  r.entrada.itemDoProprioLado = await resp(ent, iP, "proprietario");
  r.entrada.itemDeOutraConferencia = await resp(ent, iAntiga, "proprietario");
  r.entrada.regimeOpcaoB = await resp(antiga, iAntiga, "proprietario");
  r.entrada.contestaSemMotivo = await resp(ent, iM3, "proprietario", "contesta", "'  '");
  r.entrada.confereComMotivo = await resp(ent, iM3, "proprietario", "confere", "'ok'");
  r.entrada.fotoForaDaPasta = await resp(ent, iM3, "proprietario", "contesta", "'x'", "'../f.jpg'");
  r.entrada.mudarResposta = await erro(`update public.conferencia_item_respostas set motivo = 'outro' where item_id = '${iM2}'`);
  r.entrada.apagarResposta = await erro(`delete from public.conferencia_item_respostas where item_id = '${iM1}'`);
  r.entrada.mudarItemRespondido = await erro(`update public.conferencia_itens set descricao = 'outra' where id = '${iM1}'`);
  r.entrada.apagarItemRespondido = await erro(`delete from public.conferencia_itens where id = '${iM1}'`);
  r.entrada.mudarItemAberto = await erro(`update public.conferencia_itens set descricao = 'outra' where id = '${iM3}'`);
  await db.unsafe(`update public.conferencias set prazo_em = now() - interval '1 minute' where id = '${ent}'`);
  r.entrada.depoisDoPrazo = await resp(ent, iM3, "proprietario");
  await db.unsafe(`update public.conferencias set prazo_em = now() + interval '1 hour' where id = '${ent}'`);
  r.entrada.dentroDoPrazo = await resp(ent, iM3, "proprietario");
  await db.unsafe(`update public.conferencias set fechada_em = now() where id = '${ent}'`);
  r.entrada.fechada = await resp(ent, iM4, "proprietario");

  // Saída item a item: o proprietário captura, o morador confere.
  const sP = await item(sai, "proprietario");
  const sM = await item(sai, "inquilino");
  r.saida.confereMorador = await resp(sai, sP, "inquilino");
  r.saida.proprietarioNaoResponde = await resp(sai, sM, "proprietario");

  r.fecho.respostas = Number((await um<{ n: number }>(`select count(*)::int n from public.conferencia_item_respostas`))?.n ?? 0);
  r.fecho.itens = Number((await um<{ n: number }>(`select count(*)::int n from public.conferencia_itens`))?.n ?? 0);
  // A cascata do contrato apagado leva conferências, itens e respostas (nenhuma trava a impede).
  r.fecho.cascata = await erro(`delete from public.contratos where id = '${k3}'`);
  r.fecho.restam = Number((await um<{ n: number }>(`select count(*)::int n from public.conferencia_item_respostas`))?.n ?? 0);

  r.rollback.erro = await erro(rollback);
  r.rollback.tabela = !!(await um<{ t: string | null }>(`select to_regclass('public.conferencia_item_respostas')::text t`))?.t;
  r.rollback.coluna = Number((await um<{ n: number }>(`select count(*)::int n from information_schema.columns where table_name = 'conferencias' and column_name = 'regime'`))?.n ?? 0) > 0;
  r.rollback.registo = Number((await um<{ n: number }>(`select count(*)::int n from supabase_migrations.schema_migrations where version = '20261215000421'`))?.n ?? 0);
  r.rollback.conferencias = Number((await um<{ n: number }>(`select count(*)::int n from public.conferencias`))?.n ?? 0);
  return r;
}
