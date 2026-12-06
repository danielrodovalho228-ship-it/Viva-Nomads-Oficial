import postgres from "postgres";
import { randomBytes, randomUUID } from "node:crypto";

/*
  E1261 / 0372 (ESPEC-E1261 v11, secções 4.1 e 8; PRONTIDAO-E1261-PR1-v4, secção 3; regra da casa: a trava que afirma
  comportamento é EXECUTADA num banco descartável) — a prova executada da 0372, no desenho da prova 0371. Cria um BANCO
  descartável no servidor Postgres, monta lá as três tabelas NA FORMA DE ANTES DA 0372 (conferencias e conferencia_itens da
  0110; caucao_prazos e caucao_desconto_itens da 0310, com as regras de prova delas), com uma conferência de entrada, um item
  de cada conferência e uma linha de prazos, e corre lá a 0372, o aplicar e o rollback de produção TAL COMO ESTÃO. No fim,
  o banco é apagado. Os três tempos:
   - APLICA: sem erro; as linhas que existiam ficam iguais; as seis colunas novas nascem vazias, com o tipo certo; a regra
     dos caminhos e as ligações à conferência mordem; as políticas e a RLS ficam como estavam;
   - REAPLICA: sem efeito (o mesmo retrato; o registo uma vez);
   - ROLLBACK: com dados nas colunas novas, FALHA sem mudar nada; limpo, repõe tudo e tira o registo; depois, aplica de novo.
  E a função gravar_parecer_caucao (lote 29, ponto 1), corrida de verdade: o parecer sem desconto e com descontos de uma
  vez; o segundo parecer responde "já dado"; a falha na inserção dos itens deixa a linha sem parecer e sem item; dois
  pareceres ao mesmo tempo, por duas ligações, produzem um só; as duas chamadas incoerentes recusam-se na função (22023, F4);
  só o serviço a executa; o rollback tira-a.
*/
export const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  delete from supabase_migrations.schema_migrations;
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $r$;
  create schema if not exists auth;
  drop table if exists public.caucao_desconto_itens, public.caucao_prazos, public.conferencia_itens, public.conferencias, public.contratos, auth.users cascade;
  create table auth.users (id uuid primary key default gen_random_uuid());
  create table public.contratos (id uuid primary key default gen_random_uuid());
  create or replace function public.pode_ver_contrato(c_id uuid) returns boolean language sql stable as $f$ select true $f$;
  create table public.conferencias (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos (id) on delete cascade,
    tipo text not null check (tipo in ('entrada', 'saida')),
    aberta_por uuid references auth.users (id) on delete set null,
    criada_em timestamptz not null default now(),
    unique (contrato_id, tipo)
  );
  create table public.conferencia_itens (
    id uuid primary key default gen_random_uuid(),
    conferencia_id uuid not null references public.conferencias (id) on delete cascade,
    autor_id uuid references auth.users (id) on delete set null,
    parte text not null check (parte in ('proprietario', 'inquilino')),
    comodo text not null check (length(btrim(comodo)) between 1 and 60),
    descricao text not null check (length(btrim(descricao)) between 1 and 300),
    foto_path text check (foto_path is null or foto_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'),
    criado_em timestamptz not null default now()
  );
  alter table public.conferencias enable row level security;
  create policy "conferencias: partes leem" on public.conferencias for select to authenticated using (public.pode_ver_contrato(contrato_id));
  create table public.caucao_prazos (
    contrato_id uuid primary key references public.contratos (id) on delete cascade,
    saida_em date not null,
    parecer_em timestamptz,
    liberacao_integral_em timestamptz,
    liberacao_motivo text check (liberacao_motivo is null or liberacao_motivo in ('silencio', 'parecer_sem_desconto')),
    avisou_liberacao_em timestamptz,
    devolvida_em timestamptz,
    pendencia_em timestamptz,
    criado_em timestamptz not null default now(),
    atualizado_em timestamptz not null default now(),
    constraint caucao_prazos_liberacao_coerente check ((liberacao_integral_em is null) = (liberacao_motivo is null))
  );
  create table public.caucao_desconto_itens (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos (id) on delete cascade,
    categoria text not null check (categoria in ('dano', 'sujeira_excessiva', 'item_faltando')),
    comodo text not null check (char_length(comodo) between 1 and 80),
    descricao text check (descricao is null or char_length(descricao) <= 600),
    valor numeric(12, 2) not null,
    foto_entrada_path text,
    foto_saida_path text,
    comprovante_path text,
    status text not null default 'proposto' check (status in ('proposto', 'aceito', 'contestado')),
    contestacao_texto text check (contestacao_texto is null or char_length(contestacao_texto) <= 600),
    contestado_em timestamptz,
    criado_em timestamptz not null default now(),
    constraint caucao_desconto_itens_prova check (
      valor > 0 and foto_entrada_path is not null and foto_saida_path is not null and comprovante_path is not null
    )
  );
  alter table public.caucao_prazos enable row level security;
  alter table public.caucao_desconto_itens enable row level security;
  create policy "caucao_prazos: as partes leem" on public.caucao_prazos for select to authenticated using (public.pode_ver_contrato(contrato_id));
  create policy "caucao_desconto_itens: as partes leem" on public.caucao_desconto_itens for select to authenticated using (public.pode_ver_contrato(contrato_id));
`;

const VERSAO = "20261128000372";
export const COLUNAS_NOVAS: [string, string][] = [
  ["conferencias", "aviso_foto_em"],
  ["caucao_desconto_itens", "item_saida_id"],
  ["caucao_desconto_itens", "item_entrada_id"],
  ["caucao_prazos", "aviso_saida_em"],
  ["caucao_prazos", "lembrete_parecer_em"],
  ["caucao_prazos", "aviso_parecer_em"],
];
const TABELAS = ["conferencias", "conferencia_itens", "caucao_prazos", "caucao_desconto_itens"];

export type ProvaDa0372 = {
  aplica: { erroMigracao: string | null; erro: string | null; iguais: boolean; vazias: boolean; tipos: Record<string, string | null>; politicasIguais: boolean; rls: boolean };
  reaplica: { erroMigracao: string | null; erro: string | null; mesmoRetrato: boolean; registos: number; nome: string | null };
  regras: { aceites: Record<string, string | null>; recusadas: Record<string, string | null> };
  rollbackComDados: { erro: string | null; colunas: number; registo: number; dadoFica: boolean };
  /** G5 (ORDEM-DUET 1396): só UMA hora dos prazos gravada (o lembrete do parecer), e nada mais nas colunas novas. */
  rollbackSoUmaHora: { erro: string | null; colunas: number; registo: number; dadoFica: boolean };
  rollback: { erro: string | null; colunasIguais: boolean; regrasIguais: boolean; politicasIguais: boolean; registo: number; funcaoSai: boolean };
  /** Lote 29, ponto 1: a função transacional do parecer (erro: a prova não chegou ao fim, e porquê). */
  funcao: {
    erro?: string;
    acesso: { securityDefiner: boolean; searchPath: boolean; anon: boolean; authenticated: boolean; servico: boolean };
    semDesconto: { resposta: unknown; parecer: boolean; motivo: string | null };
    jaDado: { resposta: unknown; itens: number };
    comDescontos: { resposta: unknown; parecer: boolean; itens: number; liberacao: boolean };
    falhaNosItens: { erro: string | null; parecer: boolean; itens: number };
    /** F4 (ORDEM-DUET 1406): a guarda da coerência é da FUNÇÃO — o código do erro, e nada gravado. */
    incoerentes: { comDescontoSemItens: { codigo: string | null; parecer: boolean; itens: number }; semDescontoComItem: { codigo: string | null; parecer: boolean; itens: number } };
    simultaneos: { esperou: boolean; oks: number; jaDados: number; erros: string[]; itens: number; parecer: boolean };
  };
  aplicaDeNovo: { erro: string | null; colunas: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** Corre a 0372, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0372(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0372> {
  const banco = `prova_0372_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, migracao, aplicar, rollback, noBanco(urlDoServidor, banco));
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

const ids = {
  contrato: "11111111-1111-4111-8111-111111111111",
  outro: "11111111-1111-4111-8111-111111111112",
  dono: "22222222-2222-4222-8222-222222222222",
  entrada: "33333333-3333-4333-8333-333333333333",
  saida: "33333333-3333-4333-8333-333333333334",
  itemEntrada: "44444444-4444-4444-8444-444444444444",
  itemSaida: "44444444-4444-4444-8444-444444444445",
};
const FOTO = `${ids.dono}/1764000000000-sala.jpg`;
const COMPROVANTE = `${ids.dono}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;

async function semear(db: postgres.Sql) {
  await db.unsafe(FORMA_DE_ANTES);
  await db.unsafe(`insert into auth.users (id) values ('${ids.dono}');
    insert into public.contratos (id) values ('${ids.contrato}'), ('${ids.outro}');
    insert into public.conferencias (id, contrato_id, tipo) values ('${ids.entrada}', '${ids.contrato}', 'entrada'), ('${ids.saida}', '${ids.contrato}', 'saida');
    insert into public.conferencia_itens (id, conferencia_id, parte, comodo, descricao, foto_path) values
      ('${ids.itemEntrada}', '${ids.entrada}', 'proprietario', 'Sala', 'Sofá inteiro', '${FOTO}'),
      ('${ids.itemSaida}', '${ids.saida}', 'proprietario', 'Sala', 'Sofá rasgado', '${FOTO}');
    insert into public.caucao_prazos (contrato_id, saida_em) values ('${ids.contrato}', '2026-11-15');`);
}
const retratoLinhas = async (db: postgres.Sql) =>
  JSON.stringify([
    await db`select id, contrato_id, tipo, aberta_por, criada_em from public.conferencias order by id`,
    await db`select id, conferencia_id, parte, comodo, descricao, foto_path from public.conferencia_itens order by id`,
    await db`select contrato_id, saida_em, parecer_em, liberacao_integral_em, devolvida_em, pendencia_em from public.caucao_prazos order by contrato_id`,
    await db`select count(*)::int as n from public.caucao_desconto_itens`,
  ]);
const colunas = async (db: postgres.Sql) =>
  JSON.stringify(await db`select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = any(${TABELAS}) order by table_name, column_name`);
const regras = async (db: postgres.Sql) =>
  JSON.stringify(await db`select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = any(array['public.conferencias'::regclass, 'public.conferencia_itens'::regclass, 'public.caucao_prazos'::regclass, 'public.caucao_desconto_itens'::regclass]) order by 1, 2`);
const politicas = async (db: postgres.Sql) =>
  JSON.stringify(await db`select tablename, policyname, permissive, roles, cmd, qual, with_check from pg_policies where schemaname = 'public' and tablename = any(${TABELAS}) order by tablename, policyname`);
const quantasNovas = async (db: postgres.Sql) => {
  let n = 0;
  for (const [t, c] of COLUNAS_NOVAS) n += Number((await db`select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = ${t} and column_name = ${c}`)[0].n);
  return n;
};
const registos = async (db: postgres.Sql) => db<{ name: string }[]>`select name from supabase_migrations.schema_migrations where version = ${VERSAO}`;

const ASSINATURA = "public.gravar_parecer_caucao(uuid, timestamptz, boolean, jsonb)";
const itemDoParecer = (extra: Record<string, unknown> = {}) => ({
  categoria: "dano", comodo: "Sala", descricao: "Sofá rasgado", valor: 300, foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMPROVANTE,
  item_saida_id: ids.itemSaida, item_entrada_id: ids.itemEntrada, ...extra,
});

/** Os casos da função do parecer (lote 29, ponto 1). Deixa a linha dos prazos e os itens como os encontrou. */
async function casosDaFuncao(db: postgres.Sql, url: string): Promise<ProvaDa0372["funcao"]> {
  const limpar = async () => {
    await db.unsafe("delete from public.caucao_desconto_itens");
    await db.unsafe(`update public.caucao_prazos set parecer_em = null, liberacao_integral_em = null, liberacao_motivo = null where contrato_id = '${ids.contrato}'`);
  };
  const linha = async () => (await db`select parecer_em, liberacao_integral_em, liberacao_motivo from public.caucao_prazos where contrato_id = ${ids.contrato}`)[0];
  const itens = async () => Number((await db`select count(*)::int as n from public.caucao_desconto_itens where contrato_id = ${ids.contrato}`)[0].n);
  const chamar = (sql: postgres.Sql, semDesconto: boolean, lista: unknown[]) =>
    sql`select public.gravar_parecer_caucao(${ids.contrato}::uuid, now(), ${semDesconto}, ${sql.json(lista as postgres.JSONValue)}) as r`.then((r) => r[0].r as { ok: boolean; motivo?: string });
  const [def] = await db`select prosecdef as d, coalesce(array_to_string(proconfig, ','), '') as c from pg_proc where oid = to_regprocedure(${ASSINATURA})`;
  const pode = async (papel: string) => (def ? Boolean((await db`select has_function_privilege(${papel}, ${ASSINATURA}, 'execute') as p`)[0].p) : false);
  const acesso = { securityDefiner: !!def?.d, searchPath: String(def?.c ?? "").includes("search_path=public"), anon: await pode("anon"), authenticated: await pode("authenticated"), servico: await pode("service_role") };

  await limpar();
  const r1 = await chamar(db, true, []);
  const l1 = await linha();
  const semDesconto = { resposta: r1, parecer: !!l1.parecer_em, motivo: (l1.liberacao_motivo as string | null) ?? null };
  const r2 = await chamar(db, false, [itemDoParecer()]);
  const jaDado = { resposta: r2, itens: await itens() };

  await limpar();
  const r3 = await chamar(db, false, [itemDoParecer(), itemDoParecer({ categoria: "sujeira_excessiva", valor: 150 })]);
  const l3 = await linha();
  const comDescontos = { resposta: r3, parecer: !!l3.parecer_em, itens: await itens(), liberacao: !!l3.liberacao_integral_em };

  // O segundo item fura a regra da categoria: a inserção falha, e a hora gravada antes dela desfaz-se com ela.
  await limpar();
  let erroItens: string | null = null;
  try {
    await chamar(db, false, [itemDoParecer(), itemDoParecer({ categoria: "pintura" })]);
  } catch (e) {
    erroItens = e instanceof Error ? e.message : String(e);
  }
  const falhaNosItens = { erro: erroItens, parecer: !!(await linha()).parecer_em, itens: await itens() };

  // F4: as duas chamadas incoerentes recusam-se na própria função (22023), sem gravar nada.
  const incoerente = async (semDesconto: boolean, lista: unknown[]) => {
    await limpar();
    let codigo: string | null = null;
    try {
      await chamar(db, semDesconto, lista);
    } catch (e) {
      codigo = (e as { code?: string }).code ?? "sem código";
    }
    return { codigo, parecer: !!(await linha()).parecer_em, itens: await itens() };
  };
  const incoerentes = { comDescontoSemItens: await incoerente(false, []), semDescontoComItem: await incoerente(true, [itemDoParecer()]) };

  // Dois pareceres ao mesmo tempo, por duas ligações: o primeiro segura a linha numa transação aberta; o segundo espera e
  // responde "já dado" quando o primeiro confirma.
  await limpar();
  const a = postgres(url, { max: 1, onnotice: () => undefined });
  const b = postgres(url, { max: 1, onnotice: () => undefined });
  const respostas: { ok: boolean; motivo?: string }[] = [];
  const erros: string[] = [];
  let esperouMs = 0;
  try {
    const primeiro = a.begin(async (sql) => {
      respostas.push(await chamar(sql as unknown as postgres.Sql, false, [itemDoParecer()]));
      await sql`select pg_sleep(0.4)`;
    });
    await new Promise((r) => setTimeout(r, 100));
    const t0 = Date.now();
    const segundo = chamar(b, false, [itemDoParecer(), itemDoParecer({ valor: 50 })]).then((r) => void (respostas.push(r), (esperouMs = Date.now() - t0)));
    for (const x of await Promise.allSettled([primeiro, segundo])) if (x.status === "rejected") erros.push(String(x.reason));
  } finally {
    await a.end();
    await b.end();
  }
  const simultaneos = { esperou: esperouMs >= 200, oks: respostas.filter((r) => r.ok).length, jaDados: respostas.filter((r) => !r.ok && r.motivo === "ja_dado").length, erros, itens: await itens(), parecer: !!(await linha()).parecer_em };
  await limpar();
  return { acesso, semDesconto, jaDado, comDescontos, falhaNosItens, incoerentes, simultaneos };
}

async function osCasos(db: postgres.Sql, mig: string, apl: string, rb: string, url: string): Promise<ProvaDa0372> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };

  // A migração crua, duas vezes (sobre a forma de antes).
  await semear(db);
  const erroMig1 = await tentar(mig);
  const erroMig2 = await tentar(mig);

  // O aplicar de produção, do zero.
  await semear(db);
  const linhasAntes = await retratoLinhas(db);
  const colunasAntes = await colunas(db);
  const regrasAntes = await regras(db);
  const politicasAntes = await politicas(db);
  const erro1 = await tentar(apl);
  const tipos: Record<string, string | null> = {};
  for (const [t, c] of COLUNAS_NOVAS) tipos[`${t}.${c}`] = (await db`select data_type as d from information_schema.columns where table_schema = 'public' and table_name = ${t} and column_name = ${c}`)[0]?.d ?? null;
  let vazias = false;
  try {
    const [a] = await db.unsafe("select count(*)::int as n from public.conferencias where aviso_foto_em is not null");
    const [b] = await db.unsafe("select count(*)::int as n from public.caucao_desconto_itens where item_saida_id is not null or item_entrada_id is not null");
    const [c] = await db.unsafe("select count(*)::int as n from public.caucao_prazos where aviso_saida_em is not null or lembrete_parecer_em is not null or aviso_parecer_em is not null");
    vazias = Number(a.n) + Number(b.n) + Number(c.n) === 0;
  } catch {
    vazias = false;
  }
  const rlsR = await db`select bool_and(relrowsecurity) as r from pg_class where oid = any(array['public.conferencias'::regclass, 'public.caucao_prazos'::regclass, 'public.caucao_desconto_itens'::regclass])`;
  const aplica = { erroMigracao: erroMig1, erro: erro1, iguais: (await retratoLinhas(db)) === linhasAntes, vazias, tipos, politicasIguais: (await politicas(db)) === politicasAntes, rls: !!rlsR[0]?.r };
  const retratoDepois = JSON.stringify([await colunas(db), await regras(db), await politicas(db)]);
  const erro2 = await tentar(apl);
  const reg = await registos(db);
  const reaplica = { erroMigracao: erroMig2, erro: erro2, mesmoRetrato: JSON.stringify([await colunas(db), await regras(db), await politicas(db)]) === retratoDepois, registos: reg.length, nome: reg[0]?.name ?? null };

  // A função do parecer (lote 29, ponto 1), entre o aplicar e as regras. Sem ela, a prova cai aqui.
  const funcao = await casosDaFuncao(db, url).catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0372["funcao"]);
  await tentar("delete from public.caucao_desconto_itens");
  await tentar(`update public.caucao_prazos set parecer_em = null, liberacao_integral_em = null, liberacao_motivo = null where contrato_id = '${ids.contrato}'`);

  // As regras (cada uma num item novo; o erro de cada uma, ou null).
  const item = async (extra: Record<string, string> = {}): Promise<string | null> => {
    const base: Record<string, string> = {
      id: `'${randomUUID()}'`, contrato_id: `'${ids.contrato}'`, categoria: "'dano'", comodo: "'Sala'", valor: "300",
      foto_entrada_path: `'${FOTO}'`, foto_saida_path: `'${FOTO}'`, comprovante_path: `'${COMPROVANTE}'`,
      item_saida_id: `'${ids.itemSaida}'`, item_entrada_id: `'${ids.itemEntrada}'`, ...extra,
    };
    return tentar(`insert into public.caucao_desconto_itens (${Object.keys(base).join(", ")}) values (${Object.values(base).join(", ")})`);
  };
  const regrasR = {
    aceites: {
      "o item com as duas ligações e os três caminhos": await item(),
      "o comprovante em imagem": await item({ comprovante_path: `'${ids.dono}/7c9e6679-7425-40de-944b-e07fc1f90ae7.jpg'` }),
      "a marca da conferência de entrada": await tentar(`update public.conferencias set aviso_foto_em = now() where id = '${ids.entrada}'`),
      "as três horas dos prazos": await tentar(`update public.caucao_prazos set aviso_saida_em = now(), lembrete_parecer_em = now(), aviso_parecer_em = now() where contrato_id = '${ids.contrato}'`),
    },
    recusadas: {
      "a foto de entrada fora do formato": await item({ foto_entrada_path: "'https://fora.example/x.jpg'" }),
      "a foto de saída a subir de pasta": await item({ foto_saida_path: "'../x.jpg'" }),
      "a foto sem pasta": await item({ foto_entrada_path: "'x.jpg'" }),
      "o comprovante fora do formato": await item({ comprovante_path: "'../segredo.txt'" }),
      "o comprovante a subir de pasta, com extensão certa": await item({ comprovante_path: "'../x.pdf'" }),
      "o comprovante com duas pastas": await item({ comprovante_path: "'a/b/x.pdf'" }),
      "o comprovante sem extensão de documento": await item({ comprovante_path: `'${ids.dono}/x.exe'` }),
      "o item de saída inexistente": await item({ item_saida_id: "'99999999-9999-4999-8999-999999999999'" }),
      "o item de entrada inexistente": await item({ item_entrada_id: "'99999999-9999-4999-8999-999999999998'" }),
    },
  };

  // Rollback com dados nas colunas novas: falha, nada muda.
  const antesRb = JSON.stringify([await colunas(db), await regras(db), await politicas(db)]);
  const erroRbDados = await tentar(rb);
  const dado = await db`select aviso_foto_em from public.conferencias where id = ${ids.entrada}`.then((r) => r[0], () => null);
  const rollbackComDados = {
    erro: erroRbDados,
    colunas: await quantasNovas(db),
    registo: (await registos(db)).length,
    dadoFica: !!dado?.aviso_foto_em && JSON.stringify([await colunas(db), await regras(db), await politicas(db)]) === antesRb,
  };

  // G5: só uma hora dos prazos gravada (o resto das colunas novas vazio): o rollback falha na mesma, e nada muda.
  await tentar("delete from public.caucao_desconto_itens");
  await tentar("update public.conferencias set aviso_foto_em = null");
  await tentar(`update public.caucao_prazos set aviso_saida_em = null, aviso_parecer_em = null, lembrete_parecer_em = now() where contrato_id = '${ids.contrato}'`);
  const antesUma = JSON.stringify([await colunas(db), await regras(db), await politicas(db)]);
  const erroUma = await tentar(rb);
  const umaHora = await db`select lembrete_parecer_em from public.caucao_prazos where contrato_id = ${ids.contrato}`.then((r) => r[0], () => null);
  const rollbackSoUmaHora = {
    erro: erroUma,
    colunas: await quantasNovas(db),
    registo: (await registos(db)).length,
    dadoFica: !!umaHora?.lembrete_parecer_em && JSON.stringify([await colunas(db), await regras(db), await politicas(db)]) === antesUma,
  };

  // Rollback limpo: tira os dados das colunas novas e repõe a forma de antes.
  await tentar("delete from public.caucao_desconto_itens");
  await tentar("update public.conferencias set aviso_foto_em = null");
  await tentar("update public.caucao_prazos set aviso_saida_em = null, lembrete_parecer_em = null, aviso_parecer_em = null");
  const erroRb = await tentar(rb);
  const rollback = {
    erro: erroRb,
    colunasIguais: (await colunas(db)) === colunasAntes,
    regrasIguais: (await regras(db)) === regrasAntes,
    politicasIguais: (await politicas(db)) === politicasAntes,
    registo: (await registos(db)).length,
    funcaoSai: Number((await db`select count(*)::int as n from pg_proc where proname = 'gravar_parecer_caucao'`)[0].n) === 0,
  };

  const erroDeNovo = await tentar(apl);
  const aplicaDeNovo = { erro: erroDeNovo, colunas: await quantasNovas(db) };

  return { aplica, reaplica, regras: regrasR, rollbackComDados, rollbackSoUmaHora, rollback, aplicaDeNovo, funcao };
}
