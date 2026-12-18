import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { CASOS_PRAZO, CASOS_TOTAL } from "../../../src/lib/pedidos/casos-e1415.ts";
import { totalMesDaLinha } from "../../../src/lib/precos.ts";
import { cabeNoPrazo } from "../../../src/lib/pedidos/prazo.ts";
import { lerOcupacao } from "../../../src/lib/data/ocupacao.ts";

/*
  E1415 / 0388 (ORDEM-DUET-2370, 2374, 2376; ordem formal 2378; regra da casa: a trava que afirma comportamento é
  EXECUTADA num banco descartável) — a prova executada da 0388, no desenho das provas 0368/0376/0377. Cria um BANCO
  descartável com as tabelas que compatibilidade_pedidos lê, na forma de hoje, e corre lá a 0388, o aplicar e o rollback
  TAL COMO ESTÃO. No fim, o banco é apagado. Um caso por condição da tabela da decisão:
   - cidade: o imóvel de outra cidade não aparece;
   - período (ocupação única): bloqueio do dono, bloqueio importado e contrato ATIVO no período tiram o 'compativel';
     contrato cancelado e bloqueio fora do período não tiram;
   - orçamento (o total do CARTÃO): 100% compatível; 105% 'quase' (no mural, sem aviso); a limpeza durante a estadia
     conta (3.400 + 200 de limpeza para 3.500 → 'quase'); caução e limpezas avulsas não contam;
   - opcional preenchido: 3 quartos pedidos tiram o de 2 quartos; sem o opcional, entra;
   - publicado: o pausado não aparece;
   - apagado: dono com a conta apagada e morador com a conta apagada não aparecem;
   - teste/real: pedido de teste nunca vê imóvel real, nem o contrário; teste com teste, sim;
   - a adenda 2374: o dono com dois imóveis compatíveis tem as DUAS linhas 'compativel' (o site junta-as num aviso);
   - as tabelas que correm dos dois lados: CASOS_TOTAL (total_mes_do_cartao = totalMesDaLinha), CASOS_PRAZO
     (r5 = cabeNoPrazo, nos prazos que um pedido pode ter: múltiplos de 30) e a ocupação (imovel_ocupado_entre =
     lerOcupacao do E1298, com os mesmos bloqueios e contratos lidos de volta do banco);
   - reaplicar (o aplicar) não muda nada e regista-se uma vez; o rollback repõe a 0285 (105% volta a 'compativel') e
     apaga as duas funções novas.
*/

const BASE = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $$;
  create extension if not exists unaccent;
  create or replace function public.chave_cidade(t text) returns text language sql immutable as $f$
    select lower(regexp_replace(unaccent(coalesce(t, '')), '[^a-zA-Z0-9]+', '', 'g'))
  $f$;
  create or replace function public.chave_destino(d jsonb) returns text language sql immutable as $f$ select d ->> 'chave' $f$;
  create table public.profiles (id uuid primary key, is_teste boolean not null default false, apagada_em timestamptz);
  create table public.properties (
    id uuid primary key, owner_id uuid not null references public.profiles(id), title text, status text not null,
    city text, state text, address text, monthly_price numeric, condo_fee numeric, utilities_mode text,
    utilities_estimate numeric, limpeza_estadia jsonb, deposit_amount numeric, prep_fee numeric,
    checkout_cleaning_fee numeric, min_period_days int, max_period_days int, max_guests int, pets_allowed boolean,
    children_allowed boolean, pets_regras jsonb, faixas_aceitas text[], available_from date, available_until date,
    bedrooms int, property_type text, tag_home_office boolean, parking_spots int, furnished boolean,
    google_places jsonb, ready_to_live_badge boolean
  );
  create table public.documento_teste (property_id uuid primary key, status text);
  create or replace function public.documento_vigente_status(p_property uuid, p_owner uuid) returns text language sql stable as $f$
    select coalesce((select status from public.documento_teste where property_id = p_property), 'approved')
  $f$;
  create table public.property_proximities (property_id uuid, category text);
  create table public.property_amenities (property_id uuid, label text);
  create table public.tempos_deslocamento (property_id uuid, destino_chave text, modo text, minutos numeric);
  create or replace function public.internet_medida_publica_lista() returns table (property_id uuid, download_mbps numeric)
    language sql stable as $f$ select null::uuid, null::numeric where false $f$;
  create table public.property_blocks (id uuid primary key default gen_random_uuid(), property_id uuid, inicio date, fim date, origem text);
  create table public.contratos (id uuid primary key default gen_random_uuid(), property_id uuid, status text, periodo daterange);
  create table public.contrato_blocos (id uuid primary key default gen_random_uuid(), contrato_id uuid, status text, inicio date, fim date);
  create table public.pedidos_moradia (
    id uuid primary key, inquilino_id uuid not null references public.profiles(id), status text, expira_em timestamptz,
    cidade text, uf text, data_inicio date, prazo_meses int, qtd_ocupantes int, orcamento_mensal numeric, motivo text,
    pets boolean default false, criancas boolean default false, porte_pet text, quartos_min int,
    bairros text[] default '{}', necessidades text[] default '{}', destino jsonb, internet_min_mbps numeric
  );
`;

export interface ProvaDa0388 {
  migracao: { erro: string | null };
  /** imóvel (rótulo) → situação para o pedido principal; ausente = não aparece. */
  principal: Record<string, string | null>;
  teste: Record<string, string | null>;
  apagados: { donoApagado: string | null; moradorApagado: number };
  totais: { nome: string; banco: number; site: number }[];
  prazos: { nome: string; banco: boolean; site: boolean }[];
  ocupacao: { nome: string; banco: boolean; site: boolean }[];
  reaplicar: { erro: string | null; registos: number; principalIgual: boolean };
  rollback: { erro: string | null; cento_e_cinco: string | null; funcoesNovas: number };
}

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const P = {
  morador: uid(1), dono: uid(2), outroDono: uid(3), donoApagado: uid(4), moradorTeste: uid(5), donoTeste: uid(6),
  moradorApagado: uid(7),
};
const PED = { principal: uid(101), teste: uid(102), apagado: uid(103), prazo: uid(104) };
// Pedido principal: Uberlândia, entrada 01/02/2027, 2 meses (60 dias), 2 pessoas, até R$ 3.500, 2 quartos.
const ENTRADA = "2027-02-01";
const SAIDA = "2027-04-01"; // entrada + 60 − 1

/** Os imóveis do pedido principal: rótulo → colunas que mudam do imóvel de base. */
const IMOVEIS: Record<string, Record<string, unknown>> = {
  base_100: { monthly_price: 3000, condo_fee: 300, utilities_mode: "fixed", utilities_estimate: 200 }, // 3.500 = 100%
  orc_105: { monthly_price: 3675 }, // 105%
  orc_115: { monthly_price: 4025 }, // 115%: fora
  // Pista 3 (mordida do #4549): 109% ainda é 'quase' — sem ele, encolher o quase para 107% sobrevivia.
  orc_109: { monthly_price: 3815 }, // 109%: quase
  limpeza_conta: { monthly_price: 3400, limpeza_estadia: { porMes: 2, inclui: "", valorMes: 200 } }, // 3.600 → quase
  caucao_nao_conta: { monthly_price: 3500, deposit_amount: 7000, prep_fee: 400, checkout_cleaning_fee: 300 },
  outra_cidade: { city: "Uberaba" },
  pausado: { status: "paused" },
  bloqueio_dono: {},
  bloqueio_importado: {},
  contrato_ativo: {},
  contrato_cancelado: {},
  // Pista 3: contrato que começa NO DIA DA SAÍDA ocupa (fins inclusivos, '[]') — sem ele, '[)' sobrevivia.
  contrato_na_saida: {},
  bloqueio_fora: {},
  dois_quartos: { bedrooms: 2 },
  documento_nao: {},
  dono_apagado: { owner_id: P.donoApagado },
  segundo_do_dono: { owner_id: P.dono, monthly_price: 2800, condo_fee: 0, utilities_estimate: 0 },
  imovel_de_teste: { owner_id: P.donoTeste },
};

function linhaDoImovel(rotulo: string, i: number): Record<string, unknown> {
  return {
    id: uid(1000 + i), owner_id: P.outroDono, title: rotulo, status: "active", city: "Uberlândia", state: "MG",
    address: "Rua A, Centro", monthly_price: 3500, condo_fee: 0, utilities_mode: "measured", utilities_estimate: 0,
    limpeza_estadia: null, min_period_days: 30, max_period_days: 180, max_guests: 4, pets_allowed: false,
    children_allowed: false, faixas_aceitas: [], bedrooms: 3, property_type: "apartamento", ...IMOVEIS[rotulo],
  };
}

const URL_DO_BANCO = (url: string, nome: string) => url.replace(/\/[^/]*$/, `/${nome}`);

export async function provarA0388(urlDoServidor: string, mig: string, apl: string, rb: string): Promise<ProvaDa0388> {
  const nome = `prova_0388_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  await adm.unsafe(`create database ${nome}`);
  try {
    const db = postgres(URL_DO_BANCO(urlDoServidor, nome), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, mig, apl, rb);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${nome} with (force)`);
    await adm.end();
  }
}

async function erroDe(f: () => Promise<unknown>): Promise<string | null> {
  try {
    await f();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

async function osCasos(db: postgres.Sql, mig: string, apl: string, rb: string): Promise<ProvaDa0388> {
  await db.unsafe(BASE);
  // As pessoas.
  for (const [id, teste, apagada] of [
    [P.morador, false, null], [P.dono, false, null], [P.outroDono, false, null], [P.donoApagado, false, "2026-12-01"],
    [P.moradorTeste, true, null], [P.donoTeste, true, null], [P.moradorApagado, false, "2026-12-01"],
  ] as const)
    await db`insert into public.profiles (id, is_teste, apagada_em) values (${id}, ${teste}, ${apagada})`;
  // Os imóveis.
  const ids: Record<string, string> = {};
  let i = 0;
  for (const rotulo of Object.keys(IMOVEIS)) {
    const l = linhaDoImovel(rotulo, i++);
    ids[rotulo] = l.id as string;
    await db`insert into public.properties ${db(l as Record<string, postgres.ParameterOrJSON<never>>)}`;
  }
  await db`update public.properties set owner_id = ${P.dono} where id = ${ids.base_100}`;
  await db`insert into public.documento_teste values (${ids.documento_nao}, 'none')`;
  // A ocupação: dentro do período (tira) e fora (não tira).
  await db`insert into public.property_blocks (property_id, inicio, fim, origem) values (${ids.bloqueio_dono}, '2027-03-10', '2027-03-12', null)`;
  await db`insert into public.property_blocks (property_id, inicio, fim, origem) values (${ids.bloqueio_importado}, '2027-04-01', '2027-04-05', 'importado')`;
  await db`insert into public.property_blocks (property_id, inicio, fim, origem) values (${ids.bloqueio_fora}, '2027-04-02', '2027-04-30', null)`;
  await db`insert into public.contratos (property_id, status, periodo) values (${ids.contrato_ativo}, 'ativo', daterange('2027-01-15', '2027-02-02', '[)'))`;
  await db`insert into public.contratos (property_id, status, periodo) values (${ids.contrato_cancelado}, 'cancelado', daterange('2027-02-01', '2027-03-01', '[)'))`;
  await db`insert into public.contratos (property_id, status, periodo) values (${ids.contrato_na_saida}, 'ativo', daterange(${SAIDA}, '2027-05-01', '[)'))`;
  // Os pedidos.
  const ped = (id: string, inquilino: string, extra: Record<string, unknown> = {}) => ({
    id, inquilino_id: inquilino, status: "ativo", expira_em: "2099-01-01", cidade: "Uberlândia", uf: "MG",
    data_inicio: ENTRADA, prazo_meses: 2, qtd_ocupantes: 2, orcamento_mensal: 3500, motivo: "outro", motivos: ["outro"], motivos_partilhados: true, quartos_min: 3, ...extra,
  });
  for (const p of [ped(PED.principal, P.morador), ped(PED.teste, P.moradorTeste), ped(PED.apagado, P.moradorApagado)])
    await db`insert into public.pedidos_moradia ${db(p as Record<string, postgres.ParameterOrJSON<never>>)}`;

  const migracao = { erro: await erroDe(() => db.unsafe(mig)) };

  const situacoes = async (pedido: string) => {
    const rows = await db`select titulo, situacao from public.compatibilidade_pedidos(${pedido}, null, null)`;
    const out: Record<string, string | null> = {};
    for (const r of Object.keys(IMOVEIS)) out[r] = (rows.find((x) => x.titulo === r)?.situacao as string | undefined) ?? null;
    return out;
  };
  const principal = migracao.erro ? {} : await situacoes(PED.principal);
  const teste = migracao.erro ? {} : await situacoes(PED.teste);
  // O pedido com 2 quartos pedidos (opcional menor): o de 2 quartos entra.
  const apagados = {
    donoApagado: principal.dono_apagado ?? null,
    moradorApagado: migracao.erro ? -1 : Number((await db`select count(*)::int as n from public.compatibilidade_pedidos(${PED.apagado}, null, null)`)[0].n),
  };

  // Os dois lados: o total do cartão.
  const totais: ProvaDa0388["totais"] = [];
  for (const c of CASOS_TOTAL) {
    const l = c.linha as Record<string, unknown>;
    const r = migracao.erro
      ? [{ t: NaN }]
      : await db`select public.total_mes_do_cartao(${(l.monthly_price as number) ?? null}, ${(l.condo_fee as number) ?? null}, ${(l.utilities_mode as string) ?? null}, ${(l.utilities_estimate as number) ?? null}, ${l.limpeza_estadia == null ? null : db.json(l.limpeza_estadia as never)}) as t`;
    totais.push({ nome: c.nome, banco: Number(r[0].t), site: totalMesDaLinha(l) });
  }

  // Os dois lados: a duração (r5) — um imóvel por caso e um pedido de X dias (X múltiplo de 30).
  const prazos: ProvaDa0388["prazos"] = [];
  let k = 0;
  for (const c of CASOS_PRAZO.filter((x) => x.dias % 30 === 0)) {
    k++;
    const pid = uid(5000 + k);
    const iid = uid(6000 + k);
    await db`insert into public.properties ${db({ ...linhaDoImovel("base_100", 0), id: iid, title: `prazo-${k}`, city: `Prazolandia${k}`, min_period_days: c.min, max_period_days: c.max } as Record<string, postgres.ParameterOrJSON<never>>)}`;
    await db`insert into public.pedidos_moradia ${db(ped(pid, P.morador, { cidade: `Prazolandia${k}`, prazo_meses: c.dias / 30, quartos_min: null }) as Record<string, postgres.ParameterOrJSON<never>>)}`;
    const r = migracao.erro ? [] : await db`select situacao from public.compatibilidade_pedidos(${pid}, ${iid}, null)`;
    prazos.push({ nome: c.nome, banco: r[0]?.situacao === "compativel", site: cabeNoPrazo({ minDias: c.min, maxDias: c.max }, c.dias) });
  }

  // Os dois lados: a ocupação (imovel_ocupado_entre × lerOcupacao do E1298, com as linhas lidas de volta do banco).
  const casosOcup = ["bloqueio_dono", "bloqueio_importado", "contrato_ativo", "contrato_cancelado", "bloqueio_fora", "base_100", "contrato_na_saida"];
  const blocos = await db`select property_id::text, inicio::text, fim::text, origem from public.property_blocks`;
  const contratos = await db`select property_id::text, periodo::text, status from public.contratos`;
  const falso = (linhas: Record<string, unknown>[]) => ({
    from: () => {
      let rows = linhas;
      const q = {
        select: () => q,
        in: (c: string, v: string[]) => ((rows = rows.filter((r) => v.includes(String(r[c])))), q),
        eq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q),
        not: (c: string) => ((rows = rows.filter((r) => r[c] != null)), q),
        gte: (c: string, v: string) => ((rows = rows.filter((r) => String(r[c]) >= v)), q),
        order: () => q,
        then: (ok: (x: unknown) => unknown) => ok({ data: rows, error: null }),
      };
      return q;
    },
  });
  const porId = await lerOcupacao(casosOcup.map((r) => ids[r]), { blocos: falso(blocos as never), contratos: falso(contratos as never) });
  const ocupacao: ProvaDa0388["ocupacao"] = [];
  for (const r of casosOcup) {
    const banco = migracao.erro ? null : (await db`select public.imovel_ocupado_entre(${ids[r]}, ${ENTRADA}, ${SAIDA}) as o`)[0].o;
    const site = (porId.get(ids[r]) ?? []).some((f) => f.inicio <= SAIDA && f.fim >= ENTRADA);
    ocupacao.push({ nome: r, banco: banco === true, site });
  }

  // Reaplicar (o aplicar de produção) não muda nada e regista-se uma vez.
  const reaplicarErro = await erroDe(() => db.unsafe(apl));
  const reaplicarErro2 = reaplicarErro ?? (await erroDe(() => db.unsafe(apl)));
  const registos = Number((await db`select count(*)::int as n from supabase_migrations.schema_migrations where name = '0388_avisos_do_pedido_e1415'`)[0].n);
  const depois = reaplicarErro2 ? {} : await situacoes(PED.principal);
  const reaplicar = { erro: reaplicarErro2, registos, principalIgual: JSON.stringify(depois) === JSON.stringify(principal) };

  // Rollback: a 0285 volta (105% volta a 'compativel') e as duas funções novas saem.
  const rbErro = await erroDe(() => db.unsafe(rb));
  const voltou = rbErro ? {} : await situacoes(PED.principal);
  const funcoesNovas = Number((await db`select count(*)::int as n from pg_proc where proname in ('total_mes_do_cartao', 'imovel_ocupado_entre')`)[0].n);
  return {
    migracao, principal, teste, apagados, totais, prazos, ocupacao, reaplicar,
    rollback: { erro: rbErro, cento_e_cinco: voltou.orc_105 ?? null, funcoesNovas },
  };
}

/** O que a prova espera (a mesma lista que a spec T2380 e o script dos mutantes conferem). */
export function falhasDa0388(p: ProvaDa0388): string[] {
  const f: string[] = [];
  const espera = (cond: boolean, msg: string) => cond || f.push(msg);
  espera(p.migracao.erro === null, `a 0388 aplica-se sem erro (${p.migracao.erro})`);
  const s = p.principal;
  espera(s.base_100 === "compativel", `orçamento: 100% é compatível (${s.base_100})`);
  espera(s.orc_105 === "quase", `orçamento: 105% é 'quase' — no mural, sem aviso (${s.orc_105})`);
  espera(s.orc_109 === "quase", `orçamento: 109% ainda é 'quase' (o quase vai até 110%) (${s.orc_109})`);
  espera(s.orc_115 !== "compativel" && s.orc_115 !== "quase", `orçamento: 115% não avisa nem é quase (${s.orc_115})`);
  espera(s.limpeza_conta === "quase", `total do cartão: a limpeza durante a estadia conta (${s.limpeza_conta})`);
  espera(s.caucao_nao_conta === "compativel", `total do cartão: caução e limpezas avulsas não contam (${s.caucao_nao_conta})`);
  espera(s.outra_cidade === null, `cidade: outra cidade não aparece (${s.outra_cidade})`);
  espera(s.pausado === null, `publicado: o pausado não aparece (${s.pausado})`);
  for (const r of ["bloqueio_dono", "bloqueio_importado", "contrato_ativo", "contrato_na_saida"]) espera(s[r] !== "compativel", `período: ${r} tira o compatível (${s[r]})`);
  for (const r of ["contrato_cancelado", "bloqueio_fora"]) espera(s[r] === "compativel", `período: ${r} não tira (${s[r]})`);
  espera(s.dois_quartos !== "compativel" && s.dois_quartos !== null, `opcional: 3 quartos pedidos tiram o de 2 (${s.dois_quartos})`);
  espera(s.documento_nao === null, `documento: sem documento aprovado não aparece (${s.documento_nao})`);
  espera(p.apagados.donoApagado === null, `apagado: o dono com a conta apagada não aparece (${p.apagados.donoApagado})`);
  espera(p.apagados.moradorApagado === 0, `apagado: o pedido do morador apagado não vê nada (${p.apagados.moradorApagado})`);
  espera(s.imovel_de_teste === null, `teste/real: o pedido real não vê o imóvel de teste (${s.imovel_de_teste})`);
  const t = p.teste;
  espera(t.imovel_de_teste === "compativel", `teste/real: teste com teste, sim (${t.imovel_de_teste})`);
  espera(Object.entries(t).every(([r, v]) => r === "imovel_de_teste" || v === null), `teste/real: o pedido de teste não vê imóvel real (${JSON.stringify(t)})`);
  espera(s.segundo_do_dono === "compativel" && s.base_100 === "compativel", "2374: os dois imóveis do mesmo dono são compatíveis");
  for (const x of p.totais) espera(x.banco === x.site, `total do cartão, banco = site: ${x.nome} (${x.banco} × ${x.site})`);
  for (const x of p.prazos) espera(x.banco === x.site, `duração, banco = site: ${x.nome} (${x.banco} × ${x.site})`);
  espera(p.prazos.length >= 6, "duração: os casos correram");
  for (const x of p.ocupacao) espera(x.banco === x.site, `ocupação, banco = E1298: ${x.nome} (${x.banco} × ${x.site})`);
  espera(p.ocupacao.filter((x) => x.site).length === 4, "ocupação: quatro dos sete estão ocupados");
  espera(p.reaplicar.erro === null && p.reaplicar.registos === 1 && p.reaplicar.principalIgual, `reaplicar: sem erro, um registo, nada muda (${JSON.stringify(p.reaplicar)})`);
  espera(p.rollback.erro === null && p.rollback.cento_e_cinco === "compativel" && p.rollback.funcoesNovas === 0, `rollback: a 0285 volta e as funções novas saem (${JSON.stringify(p.rollback)})`);
  return f;
}
