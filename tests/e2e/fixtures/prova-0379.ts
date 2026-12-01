import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1284 / 0379 (ORDENS-DUET 1604 e 1605; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável) — a prova executada da 0379, no desenho da prova-0367. Cria um BANCO descartável no servidor do
  laboratório, monta lá pagamentos_bloco com a política de inserção do dono NA FORMA DA 0367 (a última que a definiu) e
  corre lá os arquivos da 0379, do aplicar e do rollback de produção TAL COMO ESTÃO. No fim, o banco é apagado.
  contratos, properties e contrato_blocos são mínimos (as colunas que a política lê, com as duas assinaturas); auth.uid()
  lê a sessão de um parâmetro (vn.uid), para a política correr como corre com o dono logado.
  Os casos (inserção do dono, como authenticated):
   - antes da 0379: o dono regista num contrato sem assinaturas (o buraco que o E1284 fecha);
   - depois: sem nenhuma, só a do dono ou só a do morador → recusado; com as duas → entra (valor mensal e caução);
     num contrato de outro dono, mesmo assinado → recusado (o resto da política continua);
   - reaplicar a 0379 não dá erro; o aplicar de produção aplica e reaplica, registando-se uma só vez com o nome certo;
   - o service_role (dono da tabela, sem RLS) continua a gravar sem as assinaturas (leitura conservadora aprovada);
   - rollback: a política volta, texto a texto, à da 0367 (pg_policies antes = depois), o dono volta a poder registar
     sem as assinaturas, e o registo da 0379 sai.
*/

const DONO = "00000000-0000-4000-8000-0000000e1284";
const OUTRO = "00000000-0000-4000-8000-0000000e1285";

const FORMA_DA_0367 = `
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  end $r$;
  create schema if not exists auth;
  create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('vn.uid', true), '')::uuid $f$;
  grant usage on schema auth to authenticated;
  grant execute on function auth.uid() to authenticated;
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  delete from supabase_migrations.schema_migrations;
  drop table if exists public.pagamentos_bloco, public.contrato_blocos, public.contratos, public.properties;
  create table public.properties (id uuid primary key, owner_id uuid not null);
  create table public.contratos (
    id uuid primary key,
    property_id uuid not null references public.properties (id),
    assinado_proprietario_em timestamptz,
    assinado_inquilino_em timestamptz
  );
  create table public.contrato_blocos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos (id) on delete cascade,
    numero_bloco int not null
  );
  create table public.pagamentos_bloco (
    id uuid primary key default gen_random_uuid(),
    bloco_id uuid references public.contrato_blocos (id) on delete cascade,
    contrato_id uuid not null references public.contratos (id) on delete cascade,
    tipo text not null default 'aluguel' check (tipo in ('aluguel','caucao')),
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
  alter policy "proprietário registra recebimento" on public.pagamentos_bloco
    with check (
      marcado_por = (select auth.uid())
      and coalesce(confirmado_pelo_inquilino, false) = false
      and confirmado_em is null
      and anulado_em is null
      and exists (
        select 1 from public.contratos c
          join public.properties p on p.id = c.property_id
         where c.id = pagamentos_bloco.contrato_id and p.owner_id = (select auth.uid())
      )
      and (
        (tipo = 'caucao' and bloco_id is null)
        or (tipo in ('aluguel', 'caucao') and exists (
          select 1 from public.contrato_blocos b
           where b.id = pagamentos_bloco.bloco_id and b.contrato_id = pagamentos_bloco.contrato_id
        ))
      )
    );
  grant usage on schema public to authenticated;
  grant select on public.properties, public.contratos, public.contrato_blocos to authenticated;
  grant select, insert on public.pagamentos_bloco to authenticated;
`;

export type Assinatura = "nenhuma" | "so_dono" | "so_morador" | "as_duas";
export type ProvaDa0379 = {
  antes: { semAssinaturas: string | null };
  migracao: { erro: string | null; reaplicar: string | null };
  depois: Record<Assinatura, string | null> & { caucaoAsDuas: string | null; outroDonoAsDuas: string | null; serviceRoleSemAssinaturas: string | null };
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null; depoisNenhuma: string | null; depoisSoDono: string | null; depoisSoMorador: string | null; depoisAsDuas: string | null };
  rollback: { erro: string | null; politicaIgualA0367: boolean; semAssinaturas: string | null; registo: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

export async function provarA0379(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0379> {
  const banco = `prova_0379_${randomBytes(4).toString("hex")}`;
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

async function osCasos(db: postgres.Sql, mig: string, apl: string, rb: string): Promise<ProvaDa0379> {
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
  const ASSINOU = "2026-12-01T10:00:00Z";

  /** Refaz o universo e cria um contrato (do dono ou de outro) com as assinaturas pedidas; devolve contrato e bloco. */
  const universo = async () => db.unsafe(FORMA_DA_0367);
  const contrato = async (a: Assinatura, dono = DONO): Promise<{ c: string; b: string }> => {
    const prop = (await db.unsafe(`insert into public.properties (id, owner_id) values (gen_random_uuid(), $1) returning id`, [dono]))[0].id as string;
    const p = a === "so_dono" || a === "as_duas" ? ASSINOU : null;
    const m = a === "so_morador" || a === "as_duas" ? ASSINOU : null;
    const c = (await db.unsafe(`insert into public.contratos (id, property_id, assinado_proprietario_em, assinado_inquilino_em) values (gen_random_uuid(), $1, $2, $3) returning id`, [prop, p, m]))[0].id as string;
    const b = (await db.unsafe(`insert into public.contrato_blocos (contrato_id, numero_bloco) values ($1, 1) returning id`, [c]))[0].id as string;
    return { c, b };
  };
  /** O dono logado (authenticated, auth.uid() = DONO) regista um pagamento: null = entrou; senão, a mensagem do erro. */
  const comoDono = (x: { c: string; b: string }, tipo: "aluguel" | "caucao" = "aluguel") =>
    tentar(
      `begin; set local role authenticated; set local vn.uid = ${lit(DONO)};
       insert into public.pagamentos_bloco (bloco_id, contrato_id, tipo, valor, data_pagamento, marcado_por)
       values (${lit(x.b)}, ${lit(x.c)}, ${lit(tipo)}, 1000, '2026-12-20', ${lit(DONO)});
       commit;`,
    );
  const politica = async (): Promise<string> =>
    String((await db.unsafe(`select with_check from pg_policies where schemaname = 'public' and tablename = 'pagamentos_bloco' and policyname = 'proprietário registra recebimento'`))[0]?.with_check ?? "");

  // Antes da 0379: o buraco.
  await universo();
  const politica0367 = await politica();
  const antes = { semAssinaturas: await comoDono(await contrato("nenhuma")) };

  // Depois da 0379.
  const erroMig = await tentar(mig);
  const reaplicar = await tentar(mig);
  const depois = {
    nenhuma: await comoDono(await contrato("nenhuma")),
    so_dono: await comoDono(await contrato("so_dono")),
    so_morador: await comoDono(await contrato("so_morador")),
    as_duas: await comoDono(await contrato("as_duas")),
    caucaoAsDuas: await comoDono(await contrato("as_duas"), "caucao"),
    outroDonoAsDuas: await comoDono(await contrato("as_duas", OUTRO)),
    serviceRoleSemAssinaturas: await (async () => {
      const x = await contrato("nenhuma");
      return tentar(`insert into public.pagamentos_bloco (bloco_id, contrato_id, tipo, valor, data_pagamento, marcado_por) values (${lit(x.b)}, ${lit(x.c)}, 'aluguel', 1000, '2026-12-20', ${lit(DONO)})`);
    })(),
  };

  // O aplicar de produção, sobre a forma da 0367.
  await universo();
  const erro1 = await tentar(apl);
  const erro2 = await tentar(apl);
  const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261201000379'`);
  const aplicar = {
    erro1,
    erro2,
    registos: reg.length,
    nome: (reg[0]?.name as string | undefined) ?? null,
    depoisNenhuma: await comoDono(await contrato("nenhuma")),
    // Apertado depois do produto (mutante "aplicar sem a do morador"): cada assinatura sozinha também no aplicar.
    depoisSoDono: await comoDono(await contrato("so_dono")),
    depoisSoMorador: await comoDono(await contrato("so_morador")),
    depoisAsDuas: await comoDono(await contrato("as_duas")),
  };

  // O rollback, depois do aplicar.
  const erroRb = await tentar(rb);
  const rollback = {
    erro: erroRb,
    politicaIgualA0367: (await politica()) === politica0367,
    semAssinaturas: await comoDono(await contrato("nenhuma")),
    registo: (await db.unsafe(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '20261201000379'`))[0].n as number,
  };

  return { antes, migracao: { erro: erroMig, reaplicar }, depois, aplicar, rollback };
}
